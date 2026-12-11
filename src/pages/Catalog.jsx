import { useState } from 'react'
import dayjs from 'dayjs'
import { Alert, App, Button, ColorPicker, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag } from 'antd'
import { FolderTree, Layers, BadgeCheck, Image, Eye, EyeOff, Plus, Pencil, Trash2, RefreshCw, Search, CalendarClock } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import ImageList from '../components/ImageList'
import useLoad from '../useLoad'
import { api } from '../api'
import { fmtDate, matches, photo } from '../utils'

const hex = (v) => (typeof v === 'string' ? v : v?.toHexString?.())
const Thumb = ({ src }) => (src ? <img src={photo(src, 120)} alt="" className="h-11 w-11 rounded-lg object-cover ring-1 ring-line" /> : <span className="block h-11 w-11 rounded-lg bg-primary-50 ring-1 ring-line" />)

// Shared list + add/edit modal for categories, brands and banners
function ContentList({ base, title, text, stats, columns, fields, toForm = (x) => x, toBody = (x) => x, searchFields, extraFilter, toolbar }) {
  const { message } = App.useApp()
  const { data, loading, error, reload, setData } = useLoad(() => api.list(base), [base], `list:${base}`)
  const [form] = Form.useForm()
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [q, setQ] = useState('')
  const all = data?.items || []
  const list = all.filter((x) => (!extraFilter || extraFilter(x)) && matches(q, ...searchFields(x)))

  const openForm = (item) => {
    setEditing(item)
    form.resetFields()
    form.setFieldsValue(item?._id ? toForm(item) : { active: true, order: 0 })
  }

  const save = async () => {
    const v = await form.validateFields()
    setSaving(true)
    const body = toBody(v)
    const res = editing?._id ? await api.update(base, editing._id, body) : await api.create(base, body)
    setSaving(false)
    if (!res.ok) return message.error(res.message)
    message.success('Saved. The website shows it on the next visit.')
    setData((d) => ({ ...d, items: editing?._id ? d.items.map((x) => (x._id === res.item._id ? res.item : x)) : [...d.items, res.item] }))
    setEditing(null)
  }

  const toggle = async (item, active) => {
    const res = await api.update(base, item._id, { active })
    if (!res.ok) return message.error(res.message)
    setData((d) => ({ ...d, items: d.items.map((x) => (x._id === item._id ? res.item : x)) }))
  }

  return (
    <Page
      title={title}
      text={text}
      actions={
        <>
          <Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>
          <Button type="primary" icon={<Plus size={15} />} onClick={() => openForm({})}>Add</Button>
        </>
      }
      stats={stats(all)}
      toolbar={
        <>
          <Input allowClear prefix={<Search size={15} />} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className="!w-72" />
          {toolbar}
          <span className="ml-auto text-[12.5px]">{list.length} items</span>
        </>
      }
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 50, hideOnSinglePage: true }}
          scroll={{ x: 760 }}
          columns={[
            ...columns(all),
            { title: 'Order', dataIndex: 'order', width: 70 },
            { title: 'Active', width: 80, render: (_, x) => <Switch size="small" checked={x.active !== false} onChange={(v) => toggle(x, v)} /> },
            {
              title: '',
              width: 96,
              render: (_, x) => (
                <Space>
                  <Button size="small" icon={<Pencil size={14} />} onClick={() => openForm(x)} aria-label="Edit" />
                  <Popconfirm
                    title="Delete permanently?"
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    onConfirm={async () => {
                      const res = await api.remove(base, x._id)
                      if (!res.ok) return message.error(res.message)
                      setData((d) => ({ ...d, items: d.items.filter((i) => i._id !== x._id) }))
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
      <Modal open={Boolean(editing)} title={editing?._id ? `Edit ${title.toLowerCase().replace(/s$/, '')}` : `Add ${title.toLowerCase().replace(/ies$/, 'y').replace(/s$/, '')}`} okText="Save" onOk={save} confirmLoading={saving} onCancel={() => setEditing(null)} width={640} destroyOnHidden>
        <Form form={form} layout="vertical" requiredMark={false} className="!mt-4">
          {fields(all, editing)}
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="order" label="Display order (lower first)"><InputNumber className="!w-full" /></Form.Item>
            <Form.Item name="active" label="Active" valuePropName="checked"><Switch /></Form.Item>
          </div>
        </Form>
      </Modal>
    </Page>
  )
}

export function Categories() {
  const [parent, setParent] = useState('')
  return (
    <ContentList
      base="categories"
      title="Categories"
      text="Category groups and their sub-categories shown in the website menu"
      searchFields={(c) => [c.key, c.label, c.text]}
      extraFilter={(c) => (parent === '' ? true : parent === 'groups' ? !c.parent : c.parent === parent)}
      stats={(all) => (
        <>
          <Stat icon={FolderTree} label="Groups" value={all.filter((c) => !c.parent).length} active={parent === 'groups'} onClick={() => setParent(parent === 'groups' ? '' : 'groups')} />
          <Stat icon={Layers} label="Sub-categories" value={all.filter((c) => c.parent).length} tone="dark" />
          <Stat icon={Eye} label="Active" value={all.filter((c) => c.active !== false).length} tone="green" />
          <Stat icon={EyeOff} label="Hidden" value={all.filter((c) => c.active === false).length} tone="red" />
        </>
      )}
      columns={(all) => [
        { title: 'Category', render: (_, c) => <div className="flex items-center gap-3"><Thumb src={c.image} /><div><span className="font-medium text-heading">{c.label}</span><p className="m-0 text-xs">{c.key}</p></div></div> },
        { title: 'Type', render: (_, c) => (c.parent ? <Tag>Sub of {all.find((g) => g.key === c.parent)?.label || c.parent}</Tag> : <Tag color="gold">Group</Tag>) },
        { title: 'Text', dataIndex: 'text', ellipsis: true },
      ]}
      fields={(all, editing) => (
        <>
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="label" label="Name" rules={[{ required: true, min: 2 }]}><Input /></Form.Item>
            <Form.Item name="key" label="Key (used in links)" rules={[{ required: true, pattern: /^[a-z0-9-]{2,40}$/, message: 'Lowercase letters, numbers and dashes' }]}>
              <Input disabled={Boolean(editing?._id)} placeholder="rain-showers" />
            </Form.Item>
          </div>
          <Form.Item name="parent" label="Belongs to group (empty = this is a group)">
            <Select allowClear options={all.filter((c) => !c.parent && c.key !== editing?.key).map((g) => ({ value: g.key, label: g.label }))} />
          </Form.Item>
          <Form.Item name="text" label="Short text"><Input maxLength={200} /></Form.Item>
          <Form.Item name="image" label="Image"><ImageList max={1} /></Form.Item>
        </>
      )}
      toBody={(v) => ({ ...v, parent: v.parent || null, image: v.image || undefined, text: v.text || undefined })}
      toolbar={<Select value={parent} onChange={setParent} className="w-52" options={[{ value: '', label: 'Everything' }, { value: 'groups', label: 'Only groups' }]} />}
    />
  )
}

export function Brands() {
  return (
    <ContentList
      base="brands"
      title="Brands"
      text="Brands shown on the home page and in the product filters"
      searchFields={(b) => [b.name, b.note]}
      stats={(all) => (
        <>
          <Stat icon={BadgeCheck} label="Brands" value={all.length} />
          <Stat icon={Eye} label="Active" value={all.filter((b) => b.active !== false).length} tone="green" />
          <Stat icon={EyeOff} label="Hidden" value={all.filter((b) => b.active === false).length} tone="red" />
        </>
      )}
      columns={() => [
        { title: 'Brand', render: (_, b) => <div className="flex items-center gap-3">{b.logo ? <Thumb src={b.logo} /> : <span className="grid h-11 w-11 place-items-center rounded-lg text-lg font-semibold ring-1 ring-line" style={{ color: b.color }}>{b.name[0]}</span>}<b className="text-heading" style={{ color: b.color }}>{b.name}</b></div> },
        { title: 'Note', dataIndex: 'note' },
      ]}
      fields={() => (
        <>
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="name" label="Brand name" rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item name="color" label="Brand colour" getValueFromEvent={(c) => hex(c)}><ColorPicker showText /></Form.Item>
          </div>
          <Form.Item name="note" label="Short note"><Input maxLength={120} placeholder="Premium faucets since 1990" /></Form.Item>
          <Form.Item name="logo" label="Logo"><ImageList max={1} /></Form.Item>
        </>
      )}
      toBody={(v) => ({ ...v, color: hex(v.color) || undefined, logo: v.logo || undefined, note: v.note || undefined })}
    />
  )
}

const live = (b) => b.active !== false && (!b.startsAt || new Date(b.startsAt) <= new Date()) && (!b.endsAt || new Date(b.endsAt) >= new Date())

export function Banners() {
  const [placement, setPlacement] = useState('')
  return (
    <ContentList
      base="banners"
      title="Banners"
      text="Home page slider (hero) and side banners, with optional start and end dates"
      searchFields={(b) => [b.title, b.tag, b.text]}
      extraFilter={(b) => !placement || b.placement === placement}
      stats={(all) => (
        <>
          <Stat icon={Image} label="All banners" value={all.length} active={!placement} onClick={() => setPlacement('')} />
          <Stat icon={Image} label="Hero slider" value={all.filter((b) => b.placement === 'hero').length} tone="dark" active={placement === 'hero'} onClick={() => setPlacement('hero')} />
          <Stat icon={Image} label="Side" value={all.filter((b) => b.placement === 'side').length} tone="blue" active={placement === 'side'} onClick={() => setPlacement('side')} />
          <Stat icon={Eye} label="Live now" value={all.filter(live).length} tone="green" />
          <Stat icon={CalendarClock} label="Scheduled / ended" value={all.filter((b) => b.active !== false && !live(b)).length} tone="red" />
        </>
      )}
      columns={() => [
        { title: 'Banner', render: (_, b) => <div className="flex items-center gap-3"><Thumb src={b.image} /><div className="min-w-0"><span className="font-medium line-clamp-1 text-heading">{b.title}</span><p className="m-0 line-clamp-1 text-xs">{b.tag}{b.ctaLabel ? ` · ${b.ctaLabel} → ${b.ctaLink}` : ''}</p></div></div> },
        { title: 'Place', dataIndex: 'placement', render: (v) => <Tag color={v === 'hero' ? 'gold' : 'blue'}>{v}</Tag> },
        { title: 'Dates', render: (_, b) => (b.startsAt || b.endsAt ? `${fmtDate(b.startsAt)} → ${fmtDate(b.endsAt)}` : 'Always') },
        { title: 'Status', render: (_, b) => (live(b) ? <Tag color="green">Live</Tag> : <Tag>Not live</Tag>) },
      ]}
      fields={() => (
        <>
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="placement" label="Where" initialValue="hero"><Select options={[{ value: 'hero', label: 'Hero slider' }, { value: 'side', label: 'Side banner' }]} /></Form.Item>
            <Form.Item name="tag" label="Small tag"><Input placeholder="Festive sale" /></Form.Item>
          </div>
          <Form.Item name="title" label="Title" rules={[{ required: true, min: 2 }]}><Input maxLength={120} /></Form.Item>
          <Form.Item name="text" label="Text"><Input.TextArea rows={2} maxLength={300} /></Form.Item>
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="ctaLabel" label="Button text"><Input placeholder="Shop now" /></Form.Item>
            <Form.Item name="ctaLink" label="Button link"><Input placeholder="/offers" /></Form.Item>
            <Form.Item name="startsAt" label="Show from"><DatePicker className="w-full" format="DD MMM YYYY" /></Form.Item>
            <Form.Item name="endsAt" label="Show until"><DatePicker className="w-full" format="DD MMM YYYY" /></Form.Item>
          </div>
          <Form.Item name="image" label="Image"><ImageList max={1} /></Form.Item>
        </>
      )}
      toForm={(b) => ({ ...b, startsAt: b.startsAt ? dayjs(b.startsAt) : undefined, endsAt: b.endsAt ? dayjs(b.endsAt) : undefined })}
      toBody={(v) => ({
        ...v,
        startsAt: v.startsAt ? v.startsAt.startOf('day').toISOString() : null,
        endsAt: v.endsAt ? v.endsAt.endOf('day').toISOString() : null,
        image: v.image || undefined, tag: v.tag || undefined, text: v.text || undefined, ctaLabel: v.ctaLabel || undefined, ctaLink: v.ctaLink || undefined,
      })}
      toolbar={<Select value={placement} onChange={setPlacement} className="w-44" options={[{ value: '', label: 'All places' }, { value: 'hero', label: 'Hero slider' }, { value: 'side', label: 'Side' }]} />}
    />
  )
}
