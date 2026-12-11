// Calls to the backend admin API (separate repo eshop.Grandeurbath_backend). Every call resolves to
// { ok: true, ...data } or { ok: false, status, message } and never throws, so screens can show the message.

// VITE_API_URL overrides the address. Development uses the Vite proxy (/api -> localhost:5000), production
// builds call the deployed backend.
const LIVE_API = 'https://eshop-grandeurbath-backend-6sg3.vercel.app'
export const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.PROD ? LIVE_API : '')).replace(/\/$/, '')
const BASE = `${API_URL}/api`
const TOKEN_KEY = 'gb-admin-token'

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}
export const setToken = (t) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // storage unavailable
  }
}

// Called when the server says the session is no longer valid (set by the auth provider)
let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn)

const clean = (query) => Object.fromEntries(Object.entries(query || {}).filter(([, v]) => v !== undefined && v !== null && v !== ''))

export async function call(path, { method = 'GET', body, query, form } = {}) {
  const q = clean(query)
  const qs = Object.keys(q).length ? `?${new URLSearchParams(q)}` : ''
  const headers = { Accept: 'application/json' }
  if (body) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    const res = await fetch(`${BASE}${path}${qs}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) })
    const data = await res.json().catch(() => ({}))
    if ((res.status === 401 || res.status === 403) && token && !path.startsWith('/auth/')) onUnauthorized()
    if (!res.ok) return { ok: false, status: res.status, message: data.message || 'Something went wrong. Please try again.' }
    return { ok: true, ...data }
  } catch {
    return { ok: false, status: 0, message: 'Cannot reach the server. Please check your internet and try again.' }
  }
}

const get = (path, query) => call(path, { query })
const post = (path, body) => call(path, { method: 'POST', body })
const put = (path, body) => call(path, { method: 'PUT', body })
const patch = (path, body) => call(path, { method: 'PATCH', body })
const del = (path) => call(path, { method: 'DELETE' })
const id = encodeURIComponent

export const api = {
  login: (loginId, password) => post('/auth/login', { id: loginId, password }),
  me: () => get('/me'),

  dashboard: () => get('/admin/dashboard'),

  orders: (status) => get('/admin/orders', { status }),
  orderStatus: (orderId, body) => patch(`/admin/orders/${id(orderId)}/status`, body),
  dispatch: (orderId, body) => post(`/admin/orders/${id(orderId)}/dispatch`, body),
  refund: (orderId, body) => post(`/admin/orders/${id(orderId)}/refund`, body),
  returns: () => get('/admin/returns'),
  returnStatus: (orderId, body) => patch(`/admin/returns/${id(orderId)}`, body),

  products: (query) => get('/admin/products', query),
  product: (pid) => get(`/admin/products/${id(pid)}`), // everything about one product (the list is slimmed down)
  productNames: () => get('/admin/products', { fields: 'names' }),
  createProduct: (body) => post('/admin/products', body),
  updateProduct: (pid, body) => patch(`/admin/products/${id(pid)}`, body),
  deleteProduct: (pid) => del(`/admin/products/${id(pid)}`),
  productsVisibility: (ids, showOnWebsite) => patch('/admin/products-visibility', { ids, showOnWebsite }),
  importProducts: (products) => post('/admin/products/import', { products }),
  productsDiscount: (ids, discount) => patch('/admin/products-discount', { ids, discount }),
  syncStatus: () => get('/admin/products/sync'),
  syncNow: () => post('/admin/products/sync'),

  // categories, brands, banners
  list: (base) => get(`/admin/${base}`),
  create: (base, body) => post(`/admin/${base}`, body),
  update: (base, itemId, body) => patch(`/admin/${base}/${id(itemId)}`, body),
  remove: (base, itemId) => del(`/admin/${base}/${id(itemId)}`),

  coupons: () => get('/admin/coupons'),
  createCoupon: (body) => post('/admin/coupons', body),
  updateCoupon: (cid, body) => patch(`/admin/coupons/${id(cid)}`, body),
  deleteCoupon: (cid) => del(`/admin/coupons/${id(cid)}`),

  users: (q) => get('/admin/users', { q }),
  updateUser: (uid, body) => patch(`/admin/users/${id(uid)}`, body),

  reviews: () => get('/admin/reviews'),
  moderateReview: (rid, approved) => patch(`/admin/reviews/${id(rid)}`, { approved }),
  deleteReview: (rid) => del(`/admin/reviews/${id(rid)}`),
  questions: () => get('/admin/questions'),
  answerQuestion: (qid, a) => patch(`/admin/questions/${id(qid)}`, { a }),
  deleteQuestion: (qid) => del(`/admin/questions/${id(qid)}`),

  enquiries: () => get('/admin/enquiries'),
  enquiryStatus: (eid, status) => patch(`/admin/enquiries/${id(eid)}`, { status }),
  subscribers: () => get('/admin/subscribers'),

  settings: () => get('/admin/settings'),
  saveSettings: (body) => put('/admin/settings', body),
  content: () => get('/admin/content'),
  saveContent: (key, value) => put(`/admin/content/${id(key)}`, { value }),

  apiLogs: (query) => get('/admin/logs/api', query),
  eventLogs: (query) => get('/admin/logs/events', query),
  logSummary: (query) => get('/admin/logs/summary', query),
  timeline: (type, entityId) => get(`/admin/logs/timeline/${id(type)}/${id(entityId)}`),

  upload: (files) => {
    const form = new FormData()
    files.forEach((f) => form.append('files', f))
    return call('/admin/uploads', { method: 'POST', form })
  },
}

// Printable GST invoice; the customer's mobile proves access (a new tab cannot send the login header)
export const invoiceUrl = (order) => `${BASE}/orders/${id(order.id)}/invoice?mobile=${id(order.customer.mobile)}`
