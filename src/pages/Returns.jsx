import { useState } from 'react'
import { Alert, App, Button, Input, Modal, Select, Space, Table, Tag } from 'antd'
import { Undo2, Clock, CheckCircle2, PackageOpen, IndianRupee, RefreshCw, Search } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import useLoad from '../useLoad'
import { api } from '../api'
import { fmtDate, inr, matches, RETURN_REASON, RETURN_STATUS } from '../utils'

// What the admin can do next with a return (same rules as the backend)
const NEXT = { requested: ['approved', 'rejected'], approved: ['received', 'rejected'], received: ['refunded'] }
const ACTION = { approved: 'Approve', rejected: 'Reject', received: 'Mark received', refunded: 'Refund' }
const HELP = {
  approved: 'The customer is told the return is approved and the product will be picked up.',
  rejected: 'The customer is told the return was rejected. Please add the reason.',
  received: 'The product is back in the warehouse; its stock is added back.',
  refunded: 'Online payments are refunded through Razorpay. For COD orders, pay the customer by bank transfer first, then mark refunded.',
}

export default function Returns() {
  const { message } = App.useApp()
  const { data, loading, error, reload, setData } = useLoad(() => api.returns(), [], 'returns')
  const [filter, setFilter] = useState('')
  const [q, setQ] = useState('')
  const [action, setAction] = useState(null) // { order, status }
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const all = data?.orders || []
  const count = (s) => all.filter((o) => o.returnRequest?.status === s).length
  const list = all.filter((o) => (!filter || o.returnRequest.status === filter) && matches(q, o.id, o.customer.name, o.customer.mobile, RETURN_REASON[o.returnRequest.reason], o.returnRequest.details))

  const save = async () => {
    setSaving(true)
    const res = await api.returnStatus(action.order.id, { status: action.status, note: note || undefined })
    setSaving(false)
    if (!res.ok) return message.error(res.message)
    message.success(`Return ${RETURN_STATUS[action.status].label.toLowerCase()}. The customer has been emailed.`)
    setData((d) => ({ ...d, orders: d.orders.map((o) => (o.id === res.order.id ? res.order : o)) }))
    setAction(null)
  }

  return (
    <Page
      title="Returns & Refunds"
      text="Approve returns, receive products back and refund customers"
      actions={<Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>}
      stats={
        <>
          <Stat icon={Undo2} label="All returns" value={all.length} active={!filter} onClick={() => setFilter('')} />
          <Stat icon={Clock} label="Requested" value={count('requested')} tone="red" active={filter === 'requested'} onClick={() => setFilter('requested')} />
          <Stat icon={CheckCircle2} label="Approved" value={count('approved')} tone="blue" active={filter === 'approved'} onClick={() => setFilter('approved')} />
          <Stat icon={PackageOpen} label="Received" value={count('received')} tone="dark" active={filter === 'received'} onClick={() => setFilter('received')} />
          <Stat icon={IndianRupee} label="Refunded" value={count('refunded')} tone="green" active={filter === 'refunded'} onClick={() => setFilter('refunded')} />
        </>
      }
      toolbar={
        <>
          <Input allowClear prefix={<Search size={15} />} placeholder="Order ID, name, mobile, reason" value={q} onChange={(e) => setQ(e.target.value)} className="!w-72" />
          <Select value={filter} onChange={setFilter} className="w-44" options={[{ value: '', label: 'All' }, ...Object.entries(RETURN_STATUS).map(([value, s]) => ({ value, label: s.label }))]} />
        </>
      }
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 25 }}
          scroll={{ x: 960 }}
          columns={[
            { title: 'Order', dataIndex: 'id', render: (v, o) => <div><span className="font-medium text-heading">{v}</span><p className="m-0 text-xs">Delivered {fmtDate(o.deliveredAt)}</p></div> },
            { title: 'Customer', render: (_, o) => <div><span className="font-medium text-heading">{o.customer.name}</span><p className="m-0 text-xs">{o.customer.mobile}</p></div> },
            { title: 'Reason', render: (_, o) => <div className="max-w-xs"><span className="font-medium text-heading">{RETURN_REASON[o.returnRequest.reason] || o.returnRequest.reason}</span>{o.returnRequest.details && <p className="m-0 text-xs">{o.returnRequest.details}</p>}</div> },
            { title: 'Amount', render: (_, o) => <div>{inr(o.summary.total)}<p className="m-0 text-xs">{o.payment === 'cod' ? 'COD' : 'Online'}</p></div> },
            { title: 'Requested', render: (_, o) => fmtDate(o.returnRequest.requestedAt) },
            { title: 'Status', render: (_, o) => <Tag color={RETURN_STATUS[o.returnRequest.status]?.color}>{RETURN_STATUS[o.returnRequest.status]?.label}</Tag> },
            {
              title: 'Action',
              render: (_, o) => (
                <Space wrap>
                  {(NEXT[o.returnRequest.status] || []).map((s) => (
                    <Button key={s} size="small" type={s === 'rejected' ? 'default' : 'primary'} danger={s === 'rejected'} onClick={() => { setNote(''); setAction({ order: o, status: s }) }}>
                      {ACTION[s]}
                    </Button>
                  ))}
                </Space>
              ),
            },
          ]}
        />
      </div>
      <Modal open={Boolean(action)} title={action && `${ACTION[action.status]} return for ${action.order.id}?`} okText={action && ACTION[action.status]} onOk={save} confirmLoading={saving} onCancel={() => setAction(null)} okButtonProps={{ danger: action?.status === 'rejected' }}>
        {action && (
          <>
            <p>{HELP[action.status]}</p>
            <Input.TextArea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the customer (optional)" />
          </>
        )}
      </Modal>
    </Page>
  )
}
