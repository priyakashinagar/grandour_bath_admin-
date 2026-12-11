import { useMemo, useState } from 'react'
import { Alert, App, Button, Descriptions, Drawer, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Tooltip, Upload } from 'antd'
import { Package, Eye, EyeOff, AlertTriangle, XCircle, Plus, Upload as UploadIcon, Download, RefreshCw, Search, Pencil, Trash2, CloudDownload, Percent } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import ImageList from '../components/ImageList'
import useLoad from '../useLoad'
import { api } from '../api'
import { downloadCsv, fmtDateTime, inr, matches, photo } from '../utils'
import { IMPORT_COLUMNS, parseCsv, rowToProduct } from '../csv'

const TAGS = ['Bestseller', 'New', 'Premium', 'Sale']
const lines = (v) => (v || '').split('\n').map((x) => x.trim()).filter(Boolean)
const priceFor = (mrp, d) => Math.round(mrp * (1 - (d || 0) / 100))
const SOURCE = { erp: { label: 'ERP', color: 'gold' }, manual: { label: 'Manual', color: 'blue' }, demo: { label: 'Demo', color: 'default' } }

const ago = (d) => {
  if (!d) return 'never'
  const m = Math.round((Date.now() - new Date(d)) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`
  return `${Math.round(m / 1440)} days ago`
}

// Last ERP sync and the "Sync now" button
function SyncBar({ onSynced }) {
  const { message } = App.useApp()
  const { data, reload } = useLoad(() => api.syncStatus(), [], 'syncStatus')
  const [running, setRunning] = useState(false)
  const s = data?.sync
  const run = async () => {
    setRunning(true)
    const res = await api.syncNow()
    setRunning(false)
    reload()
    if (!res.ok) return message.error(res.message)
    const r = res.result
    message.success(`Synced ${r.total.toLocaleString('en-IN')} products from the ERP (${r.created} new) in ${(r.durationMs / 1000).toFixed(1)} s`)
    onSynced()
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line bg-white px-3 py-1.5 text-[12px]">
      <span className="flex items-center gap-1.5 font-medium text-heading">
        <span className={`h-1.5 w-1.5 rounded-full ${!s?.at ? 'bg-[#b9b5ac]' : s.lastError && new Date(s.lastError.at) > new Date(s.at) ? 'bg-[#c8372d]' : 'bg-[#1f8a4c]'}`} />
        ERP sync
      </span>
      <span className="text-muted">
        {s?.at ? `${(s.total || 0).toLocaleString('en-IN')} products · ${ago(s.at)}` : 'Not synced yet'}
        {s?.lastError && new Date(s.lastError.at) > new Date(s.at || 0) && <span className="text-[#c8372d]"> · last try failed: {s.lastError.error}</span>}
      </span>
      <Tooltip title={s?.apiUrl ? `Copies products from ${s.apiUrl}. Automatic: once a day on Vercel, every ${s.everyHours} h on a normal server.` : ''}>
        <Button size="small" type="primary" icon={<CloudDownload size={13} />} loading={running || s?.running} onClick={run}>
          {running || s?.running ? 'Syncing…' : 'Sync now'}
        </Button>
      </Tooltip>
    </div>
  )
}

// ERP products: name, MRP, stock and category come from the ERP; the admin controls price, visibility and content
function ProductForm({ product, categories, onClose, onSaved }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const erp = product?.source === 'erp'
  const editing = Boolean(product?._id)
  const groups = categories.filter((c) => !c.parent)
  const group = Form.useWatch('group', form)
  const discount = Form.useWatch('websiteDiscount', form)
  const subs = categories.filter((c) => c.parent === group)
  const label = (key) => categories.find((c) => c.key === key)?.label || key

  const initial = product
    ? { ...product, images: product.ownImages || [], L: product.dims?.[0] || undefined, W: product.dims?.[1] || undefined, H: product.dims?.[2] || undefined, highlights: (product.highlights || []).join('\n'), description: product.description || '' }
    : { stock: 0, showOnWebsite: false, images: [], websiteOrder: 0 }

  const save = async (v) => {
    const site = {
      showOnWebsite: v.showOnWebsite,
      websiteOrder: v.websiteOrder ?? 0,
      description: v.description || undefined,
      highlights: lines(v.highlights),
      images: v.images || [],
      video: v.video || undefined,
      tag: v.tag || undefined,
    }
    const body = erp
      ? { ...site, websiteDiscount: v.websiteDiscount ?? null }
      : {
          ...site,
          code: v.code, name: v.name, brand: v.brand, group: v.group, cat: v.cat, type: v.type,
          mrp: v.mrp, price: v.price, stock: v.stock ?? 0,
          material: v.material || undefined, color: v.color || undefined, size: v.size || undefined, capacity: v.capacity || undefined,
          dims: v.L != null && v.W != null && v.H != null ? [v.L, v.W, v.H] : undefined,
          weight: v.weight ?? undefined, warranty: v.warranty || undefined,
        }
    if (!erp && body.price > body.mrp) return message.error('Selling price cannot be more than MRP')
    setSaving(true)
    const res = editing ? await api.updateProduct(product._id, body) : await api.createProduct(body)
    setSaving(false)
    if (!res.ok) return message.error(res.message)
    message.success(editing ? 'Product saved' : 'Product added')
    onSaved(res.product)
  }

  const section = (t) => <h3 className="mb-3 mt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{t}</h3>
  const e = product?.erp || {}

  return (
    <Drawer
      open
      onClose={onClose}
      size={760}
      title={editing ? product.name : 'Add product'}
      extra={<Button type="primary" loading={saving} onClick={() => form.submit()}>{editing ? 'Save changes' : 'Add product'}</Button>}
    >
      <Form form={form} layout="vertical" requiredMark={false} initialValues={initial} onFinish={save}>
        {erp ? (
          <>
            <Alert type="info" showIcon className="!mb-4" title="This product comes from the ERP" description="Name, MRP, stock and category are updated by every sync. Here you control the website discount, visibility, photos and text." />
            {section('From the ERP')}
            <Descriptions
              size="small"
              bordered
              column={{ xs: 1, sm: 2 }}
              className="!mb-5"
              items={[
                { label: 'SKU', children: product.code },
                { label: 'ERP ID', children: e.prodId || '-' },
                { label: 'Brand', children: product.brand },
                { label: 'Type', children: product.type },
                { label: 'Category', children: `${e.category || label(product.group)} › ${e.subCategory || label(product.cat)}` },
                { label: 'Colour', children: product.color || '-' },
                { label: 'MRP', children: <span className="num font-medium text-heading">{inr(product.mrp)}</span> },
                { label: 'GST', children: product.gst ? `${product.gst}%` : '-' },
                { label: 'Available online', children: <span className="num font-medium text-heading">{product.stock}</span> },
                { label: 'Fresh / on hold', children: <span className="num">{e.freshStock ?? 0} / {e.onHold ?? 0}</span> },
                { label: 'Showroom / damaged', children: <span className="num">{e.showroomStock ?? 0} / {e.damageStock ?? 0}</span> },
                { label: 'Ordered / in transit', children: <span className="num">{e.orderedQty ?? 0} / {e.inTransitQty ?? 0}</span> },
                { label: 'Sale discount (B2B)', children: `${e.saleDiscountLow ?? 0}% – ${e.saleDiscountHigh ?? 0}%` },
                { label: 'Flag', children: e.flag || '-' },
                ...(e.notes ? [{ label: 'Notes', span: 'filled', children: e.notes }] : []),
                ...(e.mustOrder ? [{ label: 'Must order with', span: 'filled', children: e.mustOrder }] : []),
                { label: 'Last synced', span: 'filled', children: fmtDateTime(product.syncedAt) },
              ]}
            />
            {section('Website price')}
            <div className="grid items-end gap-x-3 sm:grid-cols-[180px_1fr]">
              <Form.Item name="websiteDiscount" label="Discount on MRP (%)" extra="Empty = sell at MRP">
                <InputNumber min={0} max={100} className="!w-full" placeholder="0" />
              </Form.Item>
              <p className="mb-6 text-[12.5px]">
                Website price: <span className="num text-[15px] font-semibold text-heading">{inr(priceFor(product.mrp, discount))}</span>
                {discount > 0 && <span className="ml-2 text-muted line-through">{inr(product.mrp)}</span>}
              </p>
            </div>
          </>
        ) : (
          <>
            {section('Basic details')}
            <div className="grid gap-x-3 sm:grid-cols-2">
              <Form.Item name="name" label="Product name" rules={[{ required: true, min: 2, message: 'Enter the product name' }]} className="sm:col-span-2"><Input /></Form.Item>
              <Form.Item name="code" label="SKU / product code" rules={[{ required: true, message: 'Enter the SKU' }]}><Input disabled={editing} /></Form.Item>
              <Form.Item name="brand" label="Brand" rules={[{ required: true, message: 'Enter the brand' }]}><Input /></Form.Item>
              <Form.Item name="group" label="Category group" rules={[{ required: true, message: 'Choose a group' }]}>
                <Select showSearch optionFilterProp="label" options={groups.map((g) => ({ value: g.key, label: g.label }))} onChange={() => form.setFieldValue('cat', undefined)} />
              </Form.Item>
              <Form.Item name="cat" label="Sub-category" rules={[{ required: true, message: 'Choose a sub-category' }]}>
                <Select showSearch optionFilterProp="label" options={subs.map((s) => ({ value: s.key, label: s.label }))} disabled={!group} />
              </Form.Item>
              <Form.Item name="type" label="Product type" rules={[{ required: true, message: 'Enter the type' }]}><Input placeholder="Rain shower, Basin mixer..." /></Form.Item>
            </div>
            {section('Price and stock')}
            <div className="grid gap-x-3 sm:grid-cols-3">
              <Form.Item name="mrp" label="MRP (₹)" rules={[{ required: true, message: 'Enter MRP' }]}><InputNumber min={0} className="!w-full" /></Form.Item>
              <Form.Item name="price" label="Selling price (₹)" rules={[{ required: true, message: 'Enter price' }]}><InputNumber min={0} className="!w-full" /></Form.Item>
              <Form.Item name="stock" label="Stock"><InputNumber min={0} precision={0} className="!w-full" /></Form.Item>
            </div>
            {section('Specifications')}
            <div className="grid gap-x-3 sm:grid-cols-3">
              <Form.Item name="material" label="Material"><Input /></Form.Item>
              <Form.Item name="color" label="Colour / finish"><Input /></Form.Item>
              <Form.Item name="size" label="Size"><Input /></Form.Item>
              <Form.Item name="capacity" label="Capacity"><Input /></Form.Item>
              <Form.Item name="weight" label="Weight (kg)"><InputNumber min={0} className="!w-full" /></Form.Item>
              <Form.Item name="warranty" label="Warranty"><Input placeholder="5 years" /></Form.Item>
              <Form.Item name="L" label="Length (mm)"><InputNumber min={0} className="!w-full" /></Form.Item>
              <Form.Item name="W" label="Width (mm)"><InputNumber min={0} className="!w-full" /></Form.Item>
              <Form.Item name="H" label="Height (mm)"><InputNumber min={0} className="!w-full" /></Form.Item>
            </div>
          </>
        )}

        {section('Photos and video')}
        {erp && product.erpImage && (
          <p className="mb-2 flex items-center gap-2 text-[12px] text-muted">
            <img src={photo(product.erpImage, 80)} alt="" className="h-9 w-9 rounded border border-line bg-white object-contain" />
            The ERP photo is shown until you add your own photos below.
          </p>
        )}
        <Form.Item name="images" label="Photos (first one is the main photo)"><ImageList max={20} /></Form.Item>
        <Form.Item name="video" label="Product video (MP4)"><ImageList max={1} accept="video/mp4" /></Form.Item>

        {section('Website text')}
        <Form.Item name="description" label="Description" extra={erp ? 'Empty = a short description is made from the brand, type and finish' : undefined}><Input.TextArea rows={4} maxLength={5000} showCount /></Form.Item>
        <Form.Item name="highlights" label="Key highlights (one per line)"><Input.TextArea rows={3} /></Form.Item>

        {section('Website')}
        <div className="grid gap-x-3 sm:grid-cols-3">
          <Form.Item name="showOnWebsite" label="Show on website" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="websiteOrder" label="Display order (lower first)"><InputNumber className="!w-full" /></Form.Item>
          <Form.Item name="tag" label="Badge"><Select allowClear options={TAGS.map((t) => ({ value: t, label: t }))} /></Form.Item>
        </div>
      </Form>
    </Drawer>
  )
}

function ImportModal({ open, onClose, onDone }) {
  const { message } = App.useApp()
  const [rows, setRows] = useState([])
  const [result, setResult] = useState(null)
  const [saving, setSaving] = useState(false)
  const close = () => {
    setRows([])
    setResult(null)
    onClose()
  }
  return (
    <Modal
      open={open}
      onCancel={close}
      title="Import products from CSV"
      okText={result ? 'Done' : `Import ${rows.length} products`}
      okButtonProps={{ disabled: !rows.length && !result }}
      confirmLoading={saving}
      onOk={async () => {
        if (result) return close()
        setSaving(true)
        const res = await api.importProducts(rows.map(rowToProduct))
        setSaving(false)
        if (!res.ok) return message.error(res.message)
        setResult(res)
        onDone()
      }}
    >
      {result ? (
        <div className="space-y-2">
          <Alert type="success" showIcon title={`${result.created} added, ${result.updated} updated`} />
          {result.errors.length > 0 && (
            <Alert type="warning" showIcon title={`${result.errors.length} rows skipped`} description={<ul className="m-0 pl-4">{result.errors.slice(0, 10).map((e) => <li key={e.index}>Row {e.index + 2} {e.code ? `(${e.code})` : ''}: {e.message}</li>)}</ul>} />
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[12.5px]">For products that are not in the ERP. Products are matched by SKU (code): existing ones are updated, new ones are added and stay hidden until showOnWebsite is yes. Separate images and highlights with |, and write dims as L|W|H in mm.</p>
          <Button icon={<Download size={14} />} onClick={() => downloadCsv('product-import-template', [Object.fromEntries(IMPORT_COLUMNS.map((c) => [c, '']))])}>Download template</Button>
          <Upload
            accept=".csv,text/csv"
            showUploadList={false}
            beforeUpload={(file) => {
              file.text().then((t) => {
                const parsed = parseCsv(t)
                if (!parsed.length) message.error('No rows found in this file')
                setRows(parsed)
              })
              return false
            }}
          >
            <Button type="primary" ghost icon={<UploadIcon size={14} />}>Choose CSV file</Button>
          </Upload>
          {rows.length > 0 && <p className="text-[12.5px] font-medium text-heading">{rows.length} rows ready. First: {rows[0].name || rows[0].code}</p>}
        </div>
      )}
    </Modal>
  )
}

// Store setting: sold-out products are left off the website (they come back when the ERP sync brings stock)
function HideSoldOut({ settings }) {
  const { message } = App.useApp()
  const { data, setData } = settings
  const [saving, setSaving] = useState(false)
  const on = Boolean(data?.settings?.hideOutOfStock)
  return (
    <Tooltip title="On: out-of-stock products do not show on the website. They come back by themselves when stock returns.">
      <label className="flex cursor-pointer items-center gap-2 rounded-md border border-line bg-white px-2.5 py-1 text-[12px] text-heading">
        <Switch
          size="small"
          checked={on}
          loading={saving || !data}
          onChange={async (v) => {
            setSaving(true)
            const res = await api.saveSettings({ hideOutOfStock: v })
            setSaving(false)
            if (!res.ok) return message.error(res.message)
            setData((d) => ({ ...d, settings: res.settings }))
            message.success(v ? 'Out-of-stock products are now hidden on the website' : 'Out-of-stock products are shown again (as sold out)')
          }}
        />
        Hide out-of-stock on website
      </label>
    </Tooltip>
  )
}

// Apply one website discount to every selected product
function DiscountModal({ ids, onClose, onDone }) {
  const { message } = App.useApp()
  const [value, setValue] = useState(null)
  const [saving, setSaving] = useState(false)
  const apply = async (discount) => {
    setSaving(true)
    const res = await api.productsDiscount(ids, discount)
    setSaving(false)
    if (!res.ok) return message.error(res.message)
    message.success(discount == null ? `Discount removed from ${res.updated} products` : `${discount}% discount set on ${res.updated} products`)
    onDone()
  }
  return (
    <Modal open title={`Website discount for ${ids.length} products`} onCancel={onClose} footer={null} destroyOnHidden>
      <p className="mb-3 text-[12.5px]">The website price becomes MRP minus this discount. Sync keeps it; only the MRP comes from the ERP.</p>
      <Space>
        <InputNumber min={0} max={100} value={value} onChange={setValue} addonAfter="%" placeholder="10" />
        <Button type="primary" disabled={value == null} loading={saving} onClick={() => apply(value)}>Apply</Button>
        <Button onClick={() => apply(null)} disabled={saving}>Remove discount</Button>
      </Space>
    </Modal>
  )
}

const VIEWS = {
  all: () => true,
  visible: (p) => p.showOnWebsite,
  hidden: (p) => !p.showOnWebsite,
  low: (p) => p.stock > 0 && p.stock <= 5,
  out: (p) => p.stock <= 0,
}

export default function Products() {
  const { message } = App.useApp()
  const { data, loading, error, reload, setData } = useLoad(() => api.products(), [], 'products')
  const cats = useLoad(() => api.list('categories'), ['categories'], 'list:categories')
  const categories = useMemo(() => cats.data?.items || [], [cats.data])
  const catLabel = useMemo(() => Object.fromEntries(categories.map((c) => [c.key, c.label])), [categories])
  const all = useMemo(() => (data?.products || []).filter((p) => p.active !== false), [data])
  const brands = useMemo(() => [...new Set(all.map((p) => p.brand))].sort(), [all])
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('')
  const [brand, setBrand] = useState('')
  const [source, setSource] = useState('')
  const [view, setView] = useState('all')
  const [selected, setSelected] = useState([])
  const [editing, setEditing] = useState(null)
  const [opening, setOpening] = useState(null) // id of the product whose full details are loading
  const [importing, setImporting] = useState(false)
  const [discounting, setDiscounting] = useState(false)
  const settings = useLoad(() => api.settings(), [], 'settings')
  const hideOos = Boolean(settings.data?.settings?.hideOutOfStock)

  // ~2,000 products: work out the counts and the filtered list only when something they depend on changes
  const counts = useMemo(() => Object.fromEntries(Object.entries(VIEWS).map(([k, fn]) => [k, all.filter(fn).length.toLocaleString('en-IN')])), [all])
  // What shoppers really see: allowed products, minus sold-out ones while they are hidden
  const live = useMemo(() => all.filter((p) => p.showOnWebsite && (!hideOos || p.stock > 0)).length.toLocaleString('en-IN'), [all, hideOos])
  const erpCount = useMemo(() => all.filter((p) => p.source === 'erp').length.toLocaleString('en-IN'), [all])
  const list = useMemo(
    () => all.filter((p) => VIEWS[view](p) && (!group || p.group === group) && (!brand || p.brand === brand) && (!source || p.source === source) && matches(q, p.name, p.code, p.brand, p.type)),
    [all, view, group, brand, source, q],
  )

  // The list only has table fields; load everything about the product before editing it
  const openEdit = async (p) => {
    setOpening(p._id)
    const res = await api.product(p._id)
    setOpening(null)
    if (!res.ok) return message.error(res.message)
    setEditing(res.product)
  }

  const upsert = (p) => setData((d) => ({ ...d, products: d.products.some((x) => x._id === p._id) ? d.products.map((x) => (x._id === p._id ? p : x)) : [p, ...d.products] }))

  const toggle = async (p, showOnWebsite) => {
    const res = await api.updateProduct(p._id, { showOnWebsite })
    if (!res.ok) return message.error(res.message)
    upsert(res.product)
  }

  const bulk = async (showOnWebsite) => {
    const res = await api.productsVisibility(selected, showOnWebsite)
    if (!res.ok) return message.error(res.message)
    message.success(`${res.updated} products ${showOnWebsite ? 'shown on' : 'hidden from'} the website`)
    setSelected([])
    reload()
  }

  return (
    <Page
      title="Products"
      text="Real products come from the ERP; set website discounts, photos and what the website shows"
      actions={
        <>
          <SyncBar onSynced={() => { reload(); cats.reload() }} />
          <Button icon={<RefreshCw size={14} />} onClick={reload} loading={loading} aria-label="Refresh" />
          <Button icon={<UploadIcon size={14} />} onClick={() => setImporting(true)}>Import CSV</Button>
          <Button icon={<Download size={14} />} onClick={() => downloadCsv('products', list.map((p) => ({ code: p.code, name: p.name, brand: p.brand, category: catLabel[p.group] || p.group, subCategory: catLabel[p.cat] || p.cat, type: p.type, mrp: p.mrp, discount: p.websiteDiscount ?? '', price: p.price, stock: p.stock, source: p.source, showOnWebsite: p.showOnWebsite ? 'yes' : 'no' })))}>Export</Button>
          <Button type="primary" icon={<Plus size={14} />} onClick={() => setEditing({})}>Add product</Button>
        </>
      }
      stats={
        <>
          <Stat icon={Package} label="All products" value={all.length.toLocaleString('en-IN')} hint={`${erpCount} from ERP`} active={view === 'all'} onClick={() => setView('all')} />
          <Stat icon={Eye} label="On website" value={live} hint={hideOos ? `In stock only · ${counts.visible} allowed` : undefined} tone="green" active={view === 'visible'} onClick={() => setView('visible')} />
          <Stat icon={EyeOff} label="Hidden" value={counts.hidden} tone="dark" active={view === 'hidden'} onClick={() => setView('hidden')} />
          <Stat icon={AlertTriangle} label="Low stock (1–5)" value={counts.low} tone="blue" active={view === 'low'} onClick={() => setView('low')} />
          <Stat icon={XCircle} label="Out of stock" value={counts.out} hint={hideOos ? 'Hidden on the website' : 'Shown as sold out'} tone="red" active={view === 'out'} onClick={() => setView('out')} />
        </>
      }
      toolbar={
        <>
          <Input allowClear prefix={<Search size={14} />} placeholder="Name, SKU, brand, type" value={q} onChange={(e) => setQ(e.target.value)} className="!w-64" />
          <Select value={group} onChange={setGroup} className="w-48" showSearch optionFilterProp="label" options={[{ value: '', label: 'All categories' }, ...categories.filter((c) => !c.parent && c.active !== false).map((g) => ({ value: g.key, label: g.label }))]} />
          <Select value={brand} onChange={setBrand} className="w-40" showSearch optionFilterProp="label" options={[{ value: '', label: 'All brands' }, ...brands.map((b) => ({ value: b, label: b }))]} />
          <Select value={source} onChange={setSource} className="w-36" options={[{ value: '', label: 'All sources' }, { value: 'erp', label: 'ERP' }, { value: 'manual', label: 'Manual' }, { value: 'demo', label: 'Demo' }]} />
          <HideSoldOut settings={settings} />
          {selected.length > 0 && (
            <Space size={6}>
              <span className="text-[12px] font-medium text-heading">{selected.length} selected</span>
              <Button size="small" onClick={() => bulk(true)}>Show</Button>
              <Button size="small" onClick={() => bulk(false)}>Hide</Button>
              <Button size="small" icon={<Percent size={12} />} onClick={() => setDiscounting(true)}>Discount</Button>
              <Button size="small" type="text" onClick={() => setSelected([])}>Clear</Button>
            </Space>
          )}
          <span className="num ml-auto text-[12px] text-muted">{list.length.toLocaleString('en-IN')} products</span>
        </>
      }
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="_id"
          size="small"
          loading={loading}
          dataSource={list}
          rowSelection={{ selectedRowKeys: selected, onChange: setSelected, preserveSelectedRowKeys: true }}
          pagination={{ pageSize: 50, showSizeChanger: false, showTotal: (t, [a, b]) => `${a}–${b} of ${t.toLocaleString('en-IN')}` }}
          scroll={{ x: 1100 }}
          onRow={(p) => ({ onDoubleClick: () => openEdit(p) })}
          columns={[
            {
              title: 'Product',
              render: (_, p) => (
                <div className="flex items-center gap-2.5">
                  {p.img ? <img src={photo(p.img, 96)} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md border border-line bg-white object-contain" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-canvas text-muted"><Package size={16} /></span>}
                  <div className="min-w-0">
                    <span className="line-clamp-1 font-medium text-heading">{p.name}</span>
                    <p className="m-0 text-[11.5px] text-muted">{p.code} · {p.brand}</p>
                  </div>
                </div>
              ),
            },
            { title: 'Category', render: (_, p) => <div className="max-w-[180px] text-[12px] leading-tight"><span className="line-clamp-1">{catLabel[p.group] || p.group}</span><span className="line-clamp-1 text-muted">{catLabel[p.cat] || p.cat}</span></div> },
            { title: 'Source', dataIndex: 'source', width: 80, render: (v) => <Tag color={SOURCE[v]?.color}>{SOURCE[v]?.label || v}</Tag> },
            { title: 'MRP', dataIndex: 'mrp', align: 'right', sorter: (a, b) => a.mrp - b.mrp, render: (v) => <span className="num">{inr(v)}</span> },
            { title: 'Disc.', dataIndex: 'off', width: 64, align: 'right', render: (v) => (v ? <span className="num text-[#1f8a4c]">{v}%</span> : <span className="text-muted">–</span>) },
            { title: 'Price', dataIndex: 'price', align: 'right', sorter: (a, b) => a.price - b.price, render: (v) => <span className="num font-medium text-heading">{inr(v)}</span> },
            { title: 'Stock', dataIndex: 'stock', align: 'right', width: 90, sorter: (a, b) => a.stock - b.stock, render: (v) => <Tag className="!m-0 num" color={v <= 0 ? 'red' : v <= 5 ? 'orange' : 'green'}>{v <= 0 ? 'Out' : v}</Tag> },
            { title: 'Live', width: 60, render: (_, p) => <Switch size="small" checked={p.showOnWebsite} onChange={(v) => toggle(p, v)} /> },
            {
              title: '',
              width: 84,
              render: (_, p) => (
                <Space size={4}>
                  <Button size="small" type="text" icon={<Pencil size={14} />} loading={opening === p._id} onClick={() => openEdit(p)} aria-label="Edit" />
                  {p.source !== 'erp' && (
                    <Popconfirm
                      title="Delete this product?"
                      description="It is hidden everywhere but kept for old orders."
                      okText="Delete"
                      okButtonProps={{ danger: true }}
                      onConfirm={async () => {
                        const res = await api.deleteProduct(p._id)
                        if (!res.ok) return message.error(res.message)
                        setData((d) => ({ ...d, products: d.products.filter((x) => x._id !== p._id) }))
                      }}
                    >
                      <Button size="small" type="text" danger icon={<Trash2 size={14} />} aria-label="Delete" />
                    </Popconfirm>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </div>
      {editing && (
        <ProductForm
          product={editing._id ? editing : null}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={(p) => {
            upsert(p)
            setEditing(null)
          }}
        />
      )}
      <ImportModal open={importing} onClose={() => setImporting(false)} onDone={reload} />
      {discounting && (
        <DiscountModal
          ids={selected}
          onClose={() => setDiscounting(false)}
          onDone={() => {
            setDiscounting(false)
            setSelected([])
            reload()
          }}
        />
      )}
    </Page>
  )
}
