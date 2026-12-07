// Formatting helpers shared by every screen

export const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-')

export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'

// Product and banner images are Unsplash photo ids or full URLs (uploads); same rule as the website
export const photo = (img, w = 300) =>
  !img ? '' : /^(https?:)?\/\//.test(img) || img.startsWith('/') ? img : `https://images.unsplash.com/${img}?auto=format&fit=crop&w=${w}&q=70`

export const ORDER_STATUS = {
  payment_pending: { label: 'Payment pending', color: 'default' },
  placed: { label: 'Placed', color: 'blue' },
  confirmed: { label: 'Confirmed', color: 'cyan' },
  shipped: { label: 'Shipped', color: 'geekblue' },
  out_for_delivery: { label: 'Out for delivery', color: 'orange' },
  delivered: { label: 'Delivered', color: 'green' },
  cancelled: { label: 'Cancelled', color: 'red' },
}

export const RETURN_STATUS = {
  requested: { label: 'Requested', color: 'orange' },
  approved: { label: 'Approved', color: 'blue' },
  rejected: { label: 'Rejected', color: 'red' },
  received: { label: 'Received', color: 'cyan' },
  refunded: { label: 'Refunded', color: 'green' },
}

// Case-insensitive match of a search box against several fields
export const matches = (term, ...fields) => {
  const t = term.trim().toLowerCase()
  return !t || fields.some((f) => String(f ?? '').toLowerCase().includes(t))
}

// Downloads rows as a CSV file (opens in Excel)
export function downloadCsv(name, rows) {
  if (!rows.length) return
  const cols = Object.keys(rows[0])
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [cols.map(cell).join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n')
  const url = URL.createObjectURL(new Blob([String.fromCharCode(0xfeff), csv], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}-${new Date().toISOString().slice(0, 10)}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}

// Return reasons the website offers the customer
export const RETURN_REASON = { damaged: 'Damaged', defective: 'Defective', wrong_item: 'Wrong item', missing_parts: 'Missing parts', other: 'Other' }
