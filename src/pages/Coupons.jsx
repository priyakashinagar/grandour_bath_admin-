import { useState } from 'react'
import dayjs from 'dayjs'
import { Alert, App, Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Radio, Space, Switch, Table, Tag } from 'antd'
import { TicketPercent, CheckCircle2, CalendarX, PauseCircle, Plus, Pencil, Trash2, RefreshCw, Search } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import useLoad from '../useLoad'
import { api } from '../api'
import { fmtDate, inr, matches } from '../utils'

const expired = (c) => c.expiresAt && new Date(c.expiresAt) < new Date()
const live = (c) => c.active && !expired(c)
const valueText = (c) => (c.type === 'percent' ? `${c.value}% off${c.max ? ` (up to ${inr(c.max)})` : ''}` : `${inr(c.value)} off`)

export default function Coupons() {
  const { message } = App.useApp()
  const { data, loading, error, reload, setData } = useLoad(() => api.coupons(), [], 'coupons')
  const [form] = Form.useForm()
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [q, setQ] = useState('')
  const [view, setView] = useState('all')
  const type = Form.useWatch('type', form)
  const all = data?.coupons || []
  const views = { all: () => true, live, expired, paused: (c) => !c.active }
  const list = all.filter((c) => views[view](c) && matches(q, c.code, c.text))

  const open = (c) => {
    setEditing(c)
    form.resetFields()
    form.setFieldsValue(c._id ? { ...c, expiresAt: c.expiresAt ? dayjs(c.expiresAt) : undefined } : { type: 'percent', min: 0, active: true })
  }

  const save = async () => {
    const v = await form.validateFields()
    const body = { code: v.code, text: v.text || undefined, type: v.type, value: v.value, max: v.type === 'percent' && v.max ? v.max : undefined, min: v.min || 0, active: v.active, expiresAt: v.expiresAt ? v.expiresAt.endOf('day').toISOString() : undefined }
    setSaving(true)
    const res = editing._id ? await api.updateCoupon(editing._id, body) : await api.createCoupon(body)
    setSaving(false)
    if (!res.ok) return message.error(res.message)
    message.success('Coupon saved')
    setData((d) => ({ ...d, coupons: editing._id ? d.coupons.map((c) => (c._id === res.coupon._id ? res.coupon : c)) : [res.coupon, ...d.coupons] }))
    setEditing(null)
  }

  const toggle = async (c, active) => {
    const res = await api.updateCoupon(c._id, { active })
    if (!res.ok) return message.error(res.message)
    setData((d) => ({ ...d, coupons: d.coupons.map((x) => (x._id === c._id ? res.coupon : x)) }))
  }

  return (
    <Page
      title="Coupons"
      text="Discount codes customers can apply in the cart"
      actions={
        <>
          <Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>
          <Button type="primary" icon={<Plus size={15} />} onClick={() => open({})}>Add coupon</Button>
        </>
      }
      stats={
        <>
          <Stat icon={TicketPercent} label="All coupons" value={all.length} active={view === 'all'} onClick={() => setView('all')} />
          <Stat icon={CheckCircle2} label="Live" value={all.filter(live).length} tone="green" active={view === 'live'} onClick={() => setView('live')} />
          <Stat icon={PauseCircle} label="Paused" value={all.filter(views.paused).length} tone="dark" active={view === 'paused'} onClick={() => setView('paused')} />
          <Stat icon={CalendarX} label="Expired" value={all.filter(expired).length} tone="red" active={view === 'expired'} onClick={() => setView('expired')} />
        </>
      }
      toolbar={<Input allowClear prefix={<Search size={15} />} placeholder="Code or text" value={q} onChange={(e) => setQ(e.target.value)} className="!w-72" />}
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 50, hideOnSinglePage: true }}
          scroll={{ x: 820 }}
          columns={[
            { title: 'Code', dataIndex: 'code', render: (v, c) => <div><span className="font-medium rounded bg-primary-50 px-2 py-0.5 font-mono text-primary-dark ring-1 ring-gold/40">{v}</span>{c.text && <p className="m-0 mt-1 text-xs">{c.text}</p>}</div> },
            { title: 'Discount', render: (_, c) => valueText(c) },
            { title: 'Min order', dataIndex: 'min', render: (v) => (v ? inr(v) : '-') },
            { title: 'Expires', dataIndex: 'expiresAt', render: (v, c) => (v ? <span className={expired(c) ? 'text-red-600' : ''}>{fmtDate(v)}</span> : 'Never') },
            { title: 'Status', render: (_, c) => (live(c) ? <Tag color="green">Live</Tag> : expired(c) ? <Tag color="red">Expired</Tag> : <Tag>Paused</Tag>) },
            { title: 'Active', render: (_, c) => <Switch size="small" checked={c.active} onChange={(v) => toggle(c, v)} /> },
            {
              title: '',
              width: 96,
              render: (_, c) => (
                <Space>
                  <Button size="small" icon={<Pencil size={14} />} onClick={() => open(c)} aria-label="Edit" />
                  <Popconfirm
                    title="Delete this coupon?"
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    onConfirm={async () => {
                      const res = await api.deleteCoupon(c._id)
                      if (!res.ok) return message.error(res.message)
                      setData((d) => ({ ...d, coupons: d.coupons.filter((x) => x._id !== c._id) }))
                    }}
                  >
                    <Button size="small" danger icon={<Trash2 size={14} />} aria-label="Delete" />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </div>
      <Modal open={Boolean(editing)} title={editing?._id ? `Edit ${editing.code}` : 'Add coupon'} okText="Save" onOk={save} confirmLoading={saving} onCancel={() => setEditing(null)} destroyOnHidden>
        <Form form={form} layout="vertical" requiredMark={false} className="!mt-4">
          <Form.Item name="code" label="Code" normalize={(v) => v?.toUpperCase()} rules={[{ required: true, pattern: /^[A-Z0-9]{3,30}$/, message: '3 to 30 letters or numbers' }]}><Input placeholder="WELCOME10" /></Form.Item>
          <Form.Item name="text" label="Text shown to customers"><Input maxLength={200} placeholder="10% off on your first order" /></Form.Item>
          <Form.Item name="type" label="Type"><Radio.Group optionType="button" buttonStyle="solid" options={[{ value: 'percent', label: 'Percent off' }, { value: 'flat', label: 'Flat ₹ off' }]} /></Form.Item>
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="value" label={type === 'flat' ? 'Amount off (₹)' : 'Percent off'} rules={[{ required: true }]}><InputNumber min={0} max={type === 'percent' ? 100 : undefined} className="!w-full" /></Form.Item>
            {type === 'percent' && <Form.Item name="max" label="Maximum discount (₹)"><InputNumber min={0} className="!w-full" placeholder="No limit" /></Form.Item>}
            <Form.Item name="min" label="Minimum order (₹)"><InputNumber min={0} className="!w-full" /></Form.Item>
            <Form.Item name="expiresAt" label="Expires on"><DatePicker className="w-full" format="DD MMM YYYY" /></Form.Item>
          </div>
          <Form.Item name="active" label="Active" valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>
    </Page>
  )
}
