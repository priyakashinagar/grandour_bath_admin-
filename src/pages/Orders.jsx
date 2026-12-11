import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alert, App, Button, DatePicker, Descriptions, Divider, Drawer, Form, Input, InputNumber, Radio, Select, Space, Table, Tabs, Tag, Timeline } from 'antd'
import { ShoppingBag, Clock, Truck, PackageCheck, XCircle, RefreshCw, Download, FileText, MessageCircle, Copy, Search } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import useLoad from '../useLoad'
import { api, invoiceUrl } from '../api'
import { downloadCsv, fmtDate, fmtDateTime, inr, matches, ORDER_STATUS, RETURN_REASON, RETURN_STATUS } from '../utils'

const NEXT = {
  placed: ['confirmed', 'shipped', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
}

const StatusTag = ({ status }) => <Tag color={ORDER_STATUS[status]?.color}>{ORDER_STATUS[status]?.label || status}</Tag>
const payLabel = (o) => (o.payment === 'cod' ? 'COD' : 'Online')
const payColor = { paid: 'green', pending: 'gold', failed: 'red', refunded: 'purple' }

// Change the order status; courier details can be added when it ships
function StatusForm({ order, onSaved }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const next = NEXT[order.status] || []
  const status = Form.useWatch('status', form)
  if (!next.length) return <p className="text-[12.5px]">This order is {ORDER_STATUS[order.status]?.label.toLowerCase()}; its status cannot be changed.</p>

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{ status: next[0], courier: order.shipment?.courier, awb: order.shipment?.awb, trackingUrl: order.shipment?.trackingUrl }}
      onFinish={async (v) => {
        setSaving(true)
        const res = await api.orderStatus(order.id, {
          status: v.status,
          note: v.note || undefined,
          courier: v.courier || undefined,
          awb: v.awb || undefined,
          trackingUrl: v.trackingUrl || undefined,
          expectedBy: v.expectedBy ? v.expectedBy.toISOString() : undefined,
        })
        setSaving(false)
        if (!res.ok) return message.error(res.message)
        message.success(`Order marked ${ORDER_STATUS[res.order.status].label.toLowerCase()}. The customer has been emailed.`)
        form.resetFields(['note'])
        onSaved(res.order)
      }}
    >
      <Form.Item name="status" label="New status">
        <Radio.Group optionType="button" buttonStyle="solid" options={next.map((s) => ({ value: s, label: ORDER_STATUS[s].label }))} />
      </Form.Item>
      {status === 'cancelled' && <Alert type="warning" showIcon className="!mb-3" title="Stock goes back and any online payment is refunded automatically." />}
      {['shipped', 'out_for_delivery'].includes(status) && (
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Form.Item name="courier" label="Courier"><Input placeholder="Delhivery, Blue Dart..." /></Form.Item>
          <Form.Item name="awb" label="Tracking / AWB number"><Input /></Form.Item>
          <Form.Item name="trackingUrl" label="Tracking link" rules={[{ type: 'url', message: 'Enter a full link starting with https://' }]}><Input placeholder="https://" /></Form.Item>
          <Form.Item name="expectedBy" label="Expected delivery"><DatePicker className="w-full" format="DD MMM YYYY" /></Form.Item>
        </div>
      )}
      <Form.Item name="note" label="Note for the customer (optional)"><Input.TextArea rows={2} maxLength={300} /></Form.Item>
      <Button type="primary" htmlType="submit" loading={saving}>Update status</Button>
    </Form>
  )
}

// Dispatch: the party arranges transport, or we send it and the party pays freight. Sends the matching message.
function DispatchForm({ order, onSaved }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [sent, setSent] = useState(null)
  const mode = Form.useWatch('mode', form)
  const allowed = ['placed', 'confirmed', 'shipped'].includes(order.status)

  if (sent) {
    return (
      <div className="space-y-3">
        <Alert type="success" showIcon title="Message emailed to the party. You can also send it on WhatsApp." />
        <pre className="m-0 whitespace-pre-wrap rounded-lg bg-primary-50 p-3 font-sans text-[12.5px] text-heading ring-1 ring-line">{sent.message}</pre>
        <Space wrap>
          <Button type="primary" icon={<MessageCircle size={15} />} href={sent.whatsappUrl} target="_blank" className="!bg-[#1f8a3a]">Send on WhatsApp</Button>
          <Button icon={<Copy size={15} />} onClick={() => navigator.clipboard.writeText(sent.message).then(() => message.success('Message copied'))}>Copy message</Button>
          <Button onClick={() => setSent(null)}>Dispatch again</Button>
        </Space>
      </div>
    )
  }
  if (!allowed) return <p className="text-[12.5px]">Only placed, confirmed or shipped orders can be dispatched.</p>

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{ mode: order.dispatch?.mode || 'party_transport', ...order.dispatch }}
      onFinish={async (v) => {
        setSaving(true)
        const body = v.mode === 'party_transport' ? { mode: v.mode } : { mode: v.mode, vehicleNo: v.vehicleNo, driverName: v.driverName, driverPhone: v.driverPhone, freightAmount: v.freightAmount }
        const res = await api.dispatch(order.id, body)
        setSaving(false)
        if (!res.ok) return message.error(res.message)
        setSent(res)
        onSaved(res.order)
      }}
    >
      <Form.Item name="mode" label="Transport">
        <Radio.Group
          className="!flex !flex-col gap-2"
          options={[
            { value: 'party_transport', label: 'Party will book / arrange transport' },
            { value: 'freight_to_pay', label: 'Party will pay freight charges' },
          ]}
        />
      </Form.Item>
      {mode === 'freight_to_pay' && (
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Form.Item name="vehicleNo" label="Vehicle no." rules={[{ required: true, message: 'Enter the vehicle number' }]}><Input placeholder="UP14AB1234" className="uppercase" /></Form.Item>
          <Form.Item name="driverName" label="Driver name" rules={[{ required: true, message: 'Enter the driver name' }]}><Input /></Form.Item>
          <Form.Item name="driverPhone" label="Driver phone" rules={[{ required: true, pattern: /^[6-9][0-9]{9}$/, message: 'Enter a valid 10 digit mobile' }]}><Input maxLength={10} prefix="+91" /></Form.Item>
          <Form.Item name="freightAmount" label="Freight amount (₹)" rules={[{ required: true, message: 'Enter the freight amount' }]}><InputNumber min={0} className="!w-full" /></Form.Item>
        </div>
      )}
      <p className="mb-3 text-xs">{mode === 'freight_to_pay' ? 'The order becomes Shipped and the party gets the vehicle, driver and freight details.' : 'The order becomes Confirmed and the party is asked to send a vehicle for pickup.'}</p>
      <Button type="primary" htmlType="submit" icon={<Truck size={15} />} loading={saving}>Dispatch and send message</Button>
    </Form>
  )
}

function RefundForm({ order, onSaved }) {
  const { message, modal } = App.useApp()
  const done = order.paymentStatus === 'refunded'
  if (done) return <p className="text-[12.5px]">Refunded {inr(order.refund?.amount)} on {fmtDate(order.refund?.at)}.</p>
  const online = order.payment === 'razorpay' && order.paymentStatus === 'paid'
  return (
    <Form
      layout="vertical"
      initialValues={{ amount: order.summary.total }}
      onFinish={(v) =>
        modal.confirm({
          title: `Refund ${inr(v.amount)}?`,
          content: online ? 'The money goes back to the customer through Razorpay.' : 'This records a refund you paid outside the website (bank transfer, cash).',
          okText: 'Refund',
          onOk: async () => {
            const res = await api.refund(order.id, { amount: v.amount, manual: !online || undefined })
            if (!res.ok) return message.error(res.message)
            message.success(res.order.refund?.status === 'failed' ? 'Razorpay refund failed; please check the Razorpay dashboard' : 'Refund recorded')
            onSaved(res.order)
          },
        })
      }
    >
      {order.refund?.status === 'failed' && <Alert type="error" showIcon className="!mb-3" title="The last Razorpay refund failed. You can try again." />}
      <Form.Item name="amount" label="Amount (₹)" rules={[{ required: true }]}><InputNumber min={1} max={order.summary.total} className="!w-48" /></Form.Item>
      <Button danger htmlType="submit">{online ? 'Refund through Razorpay' : 'Record manual refund'}</Button>
    </Form>
  )
}

function History({ order }) {
  const { data, loading } = useLoad(() => api.timeline('order', order.id), [order.id])
  return (
    <>
      <h3 className="mb-3 text-[12.5px] font-semibold">Status history</h3>
      <Timeline
        items={(order.statusHistory || []).map((h) => ({
          color: ORDER_STATUS[h.status]?.color === 'red' ? 'red' : 'gold',
          content: (
            <div>
              <span className="font-medium text-heading">{ORDER_STATUS[h.status]?.label || h.status}</span> <span className="text-xs">{fmtDateTime(h.at)}</span>
              {h.note && <p className="m-0 text-[12.5px]">{h.note}</p>}
            </div>
          ),
        }))}
      />
      <h3 className="mb-3 mt-2 text-[12.5px] font-semibold">Activity log</h3>
      {loading ? (
        <p className="text-[12.5px]">Loading...</p>
      ) : (
        <Timeline
          items={(data?.items || []).map((e) => ({
            color: 'gray',
            content: (
              <div className="text-[12.5px]">
                <span className="font-medium text-heading">{e.name}</span> <span className="text-xs">{fmtDateTime(e.createdAt)} · {e.actor?.name || e.actor?.type}</span>
              </div>
            ),
          }))}
        />
      )}
    </>
  )
}

function OrderDrawer({ order, onClose, onSaved }) {
  if (!order) return null
  const s = order.summary
  return (
    <Drawer
      open
      onClose={onClose}
      size={720}
      title={
        <div className="flex flex-wrap items-center gap-2">
          <span>Order {order.id}</span>
          <StatusTag status={order.status} />
        </div>
      }
      extra={order.status !== 'payment_pending' && <Button icon={<FileText size={15} />} href={invoiceUrl(order)} target="_blank">Invoice</Button>}
    >
      <Descriptions
        size="small"
        column={{ xs: 1, sm: 2 }}
        bordered
        items={[
          { label: 'Customer', children: order.customer.name },
          { label: 'Mobile', children: <a href={`tel:+91${order.customer.mobile}`}>{order.customer.mobile}</a> },
          { label: 'Email', children: order.customer.email },
          { label: 'Placed on', children: fmtDateTime(order.createdAt) },
          { label: 'Payment', children: <Space>{payLabel(order)}<Tag color={payColor[order.paymentStatus]}>{order.paymentStatus}</Tag></Space> },
          { label: 'Expected delivery', children: fmtDate(order.expectedBy) },
          { label: 'Address', span: 'filled', children: [order.address.line1, order.address.landmark, `${order.address.city}, ${order.address.state} ${order.address.pincode}`].filter(Boolean).join(', ') },
          ...(order.address.gstin ? [{ label: 'GSTIN', span: 'filled', children: order.address.gstin }] : []),
          ...(order.shipment ? [{ label: 'Courier', span: 'filled', children: [order.shipment.courier, order.shipment.awb].filter(Boolean).join(' · ') }] : []),
          ...(order.dispatch
            ? [{ label: 'Dispatch', span: 'filled', children: order.dispatch.mode === 'party_transport' ? 'Party arranges transport' : `${order.dispatch.vehicleNo} · ${order.dispatch.driverName} (${order.dispatch.driverPhone}) · freight ${inr(order.dispatch.freightAmount)}` }]
            : []),
          ...(order.returnRequest ? [{ label: 'Return', span: 'filled', children: <Space wrap><Tag color={RETURN_STATUS[order.returnRequest.status]?.color}>{RETURN_STATUS[order.returnRequest.status]?.label}</Tag>{RETURN_REASON[order.returnRequest.reason] || order.returnRequest.reason}{order.returnRequest.details ? `: ${order.returnRequest.details}` : ''}</Space> }] : []),
        ]}
      />

      <Table
        className="!mt-4"
        size="small"
        rowKey={(r) => r.id}
        pagination={false}
        dataSource={order.items}
        columns={[
          { title: 'Item', dataIndex: 'name', render: (v, r) => <div><span className="font-medium text-heading">{v}</span><p className="m-0 text-xs">{r.code} · {r.brand}</p></div> },
          { title: 'Qty', dataIndex: 'qty', width: 60 },
          { title: 'Price', dataIndex: 'price', render: inr, width: 100 },
          { title: 'Total', render: (_, r) => inr(r.price * r.qty), width: 110 },
        ]}
      />
      <div className="ml-auto mt-3 max-w-xs space-y-1 text-[12.5px]">
        <p className="m-0 flex justify-between"><span>Subtotal</span><b>{inr(s.subtotal)}</b></p>
        {s.couponOff > 0 && <p className="m-0 flex justify-between"><span>Coupon {order.coupon}</span><b>-{inr(s.couponOff)}</b></p>}
        <p className="m-0 flex justify-between"><span>Delivery</span><b>{s.shipping ? inr(s.shipping) : 'Free'}</b></p>
        <p className="m-0 flex justify-between"><span>GST (included)</span><b>{inr(s.gst)}</b></p>
        <p className="m-0 flex justify-between border-t border-line pt-1 text-base text-heading"><span>Total</span><b>{inr(s.total)}</b></p>
      </div>

      <Divider />
      <Tabs
        items={[
          { key: 'status', label: 'Update status', children: <StatusForm order={order} onSaved={onSaved} /> },
          { key: 'dispatch', label: 'Dispatch', children: <DispatchForm order={order} onSaved={onSaved} /> },
          ...(order.payment === 'cod' || order.paymentStatus !== 'pending' ? [{ key: 'refund', label: 'Refund', children: <RefundForm order={order} onSaved={onSaved} /> }] : []),
          { key: 'history', label: 'History', children: <History order={order} /> },
        ]}
      />
    </Drawer>
  )
}

export default function Orders() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const [q, setQ] = useState('')
  const [payment, setPayment] = useState('')
  const { data, loading, error, reload, setData } = useLoad(() => api.orders(), [], 'orders')
  const all = useMemo(() => data?.orders || [], [data])
  const [openId, setOpenId] = useState(params.get('open'))
  const open = all.find((o) => o.id === openId)

  useEffect(() => {
    const id = params.get('open')
    if (id) setOpenId(id)
  }, [params])

  const count = (s) => all.filter((o) => o.status === s).length
  const list = all.filter((o) => (!status || o.status === status || (status === 'shipped' && o.status === 'out_for_delivery')) && (!payment || o.payment === payment) && matches(q, o.id, o.customer.name, o.customer.mobile, o.customer.email, o.address.city))
  const setStatus = (s) => setParams(s ? { status: s } : {})
  const saved = (order) => setData((d) => ({ ...d, orders: d.orders.map((o) => (o.id === order.id ? { ...o, ...order } : o)) }))

  return (
    <Page
      title="Orders"
      text="Confirm, dispatch, ship and refund orders"
      actions={
        <>
          <Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>
          <Button
            icon={<Download size={15} />}
            onClick={() =>
              downloadCsv(
                'orders',
                list.map((o) => ({ Order: o.id, Date: fmtDateTime(o.createdAt), Customer: o.customer.name, Mobile: o.customer.mobile, Email: o.customer.email, City: o.address.city, State: o.address.state, Pincode: o.address.pincode, Items: o.items.reduce((n, i) => n + i.qty, 0), Total: o.summary.total, Payment: payLabel(o), PaymentStatus: o.paymentStatus, Status: ORDER_STATUS[o.status]?.label })),
              )
            }
          >
            Export
          </Button>
        </>
      }
      stats={
        <>
          <Stat icon={ShoppingBag} label="All orders" value={all.length} active={!status} onClick={() => setStatus('')} />
          <Stat icon={Clock} label="New (placed)" value={count('placed')} tone="blue" active={status === 'placed'} onClick={() => setStatus('placed')} />
          <Stat icon={Truck} label="Shipped" value={count('shipped') + count('out_for_delivery')} tone="dark" active={status === 'shipped'} onClick={() => setStatus('shipped')} />
          <Stat icon={PackageCheck} label="Delivered" value={count('delivered')} tone="green" active={status === 'delivered'} onClick={() => setStatus('delivered')} />
          <Stat icon={XCircle} label="Cancelled" value={count('cancelled')} tone="red" active={status === 'cancelled'} onClick={() => setStatus('cancelled')} />
        </>
      }
      toolbar={
        <>
          <Input allowClear prefix={<Search size={15} />} placeholder="Order ID, name, mobile, city" value={q} onChange={(e) => setQ(e.target.value)} className="!w-72" />
          <Select value={status} onChange={setStatus} className="w-48" options={[{ value: '', label: 'All statuses' }, ...Object.entries(ORDER_STATUS).map(([value, s]) => ({ value, label: s.label }))]} />
          <Select value={payment} onChange={setPayment} className="w-40" options={[{ value: '', label: 'All payments' }, { value: 'razorpay', label: 'Online' }, { value: 'cod', label: 'COD' }]} />
          <span className="ml-auto text-[12.5px]">{list.length} orders</span>
        </>
      }
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 25, showSizeChanger: false }}
          scroll={{ x: 980 }}
          onRow={(o) => ({ onClick: () => setOpenId(o.id), className: 'cursor-pointer' })}
          columns={[
            { title: 'Order', dataIndex: 'id', render: (v, o) => <div><span className="font-medium text-heading">{v}</span><p className="m-0 text-xs">{fmtDateTime(o.createdAt)}</p></div> },
            { title: 'Customer', render: (_, o) => <div><span className="font-medium text-heading">{o.customer.name}</span><p className="m-0 text-xs">{o.customer.mobile}</p></div> },
            { title: 'Ship to', render: (_, o) => `${o.address.city}, ${o.address.pincode}` },
            { title: 'Items', render: (_, o) => o.items.reduce((n, i) => n + i.qty, 0), width: 70 },
            { title: 'Total', dataIndex: ['summary', 'total'], render: inr, sorter: (a, b) => a.summary.total - b.summary.total },
            { title: 'Payment', render: (_, o) => <Space size={4}>{payLabel(o)}<Tag color={payColor[o.paymentStatus]}>{o.paymentStatus}</Tag></Space> },
            { title: 'Status', dataIndex: 'status', render: (v, o) => <Space size={4} wrap><StatusTag status={v} />{o.returnRequest && <Tag color="orange">Return</Tag>}</Space> },
          ]}
        />
      </div>
      <OrderDrawer
        order={open}
        onClose={() => {
          setOpenId(null)
          if (params.get('open')) setParams(status ? { status } : {})
        }}
        onSaved={saved}
      />
    </Page>
  )
}
