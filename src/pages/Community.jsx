import { useMemo, useState } from 'react'
import { Alert, App, Button, Input, Modal, Popconfirm, Rate, Select, Space, Table, Tag } from 'antd'
import { Star, CheckCircle2, EyeOff, BadgeCheck, MessageCircleQuestion, HelpCircle, CheckCheck, Inbox, PhoneCall, Archive, FileText, Mail, RefreshCw, Download, Search, Trash2 } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import useLoad from '../useLoad'
import { api } from '../api'
import { downloadCsv, fmtDate, fmtDateTime, matches } from '../utils'

// Product slug -> name, for showing which product a review or question is about
function useProductNames() {
  const { data } = useLoad(() => api.productNames(), [], 'productNames')
  return useMemo(() => Object.fromEntries((data?.products || []).map((p) => [p.id, p.name])), [data])
}

const Refresh = ({ reload, loading }) => <Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>
const SearchBox = ({ q, setQ, placeholder }) => <Input allowClear prefix={<Search size={15} />} placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} className="!w-72" />

export function Reviews() {
  const { message } = App.useApp()
  const names = useProductNames()
  const { data, loading, error, reload, setData } = useLoad(() => api.reviews(), [], 'reviews')
  const [q, setQ] = useState('')
  const [view, setView] = useState('all')
  const all = data?.reviews || []
  const views = { all: () => true, shown: (r) => r.approved, hidden: (r) => !r.approved, verified: (r) => r.verified, low: (r) => r.rating <= 2 }
  const list = all.filter((r) => views[view](r) && matches(q, r.name, r.text, names[r.product], r.product))

  const moderate = async (r, approved) => {
    const res = await api.moderateReview(r._id, approved)
    if (!res.ok) return message.error(res.message)
    setData((d) => ({ ...d, reviews: d.reviews.map((x) => (x._id === r._id ? res.review : x)) }))
    message.success(approved ? 'Review shown on the website' : 'Review hidden from the website')
  }

  return (
    <Page
      title="Reviews"
      text="Hide or delete reviews that break the rules"
      actions={<Refresh reload={reload} loading={loading} />}
      stats={
        <>
          <Stat icon={Star} label="All reviews" value={all.length} active={view === 'all'} onClick={() => setView('all')} />
          <Stat icon={CheckCircle2} label="Shown" value={all.filter(views.shown).length} tone="green" active={view === 'shown'} onClick={() => setView('shown')} />
          <Stat icon={EyeOff} label="Hidden" value={all.filter(views.hidden).length} tone="dark" active={view === 'hidden'} onClick={() => setView('hidden')} />
          <Stat icon={BadgeCheck} label="Verified buyers" value={all.filter(views.verified).length} tone="blue" active={view === 'verified'} onClick={() => setView('verified')} />
          <Stat icon={Star} label="1-2 stars" value={all.filter(views.low).length} tone="red" active={view === 'low'} onClick={() => setView('low')} />
        </>
      }
      toolbar={<SearchBox q={q} setQ={setQ} placeholder="Name, text, product" />}
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 25 }}
          scroll={{ x: 900 }}
          columns={[
            { title: 'Review', render: (_, r) => <div className="max-w-md"><Space size={6}><Rate disabled value={r.rating} className="!text-xs" /><span className="font-medium text-heading">{r.name}</span>{r.verified && <Tag color="green">Verified buyer</Tag>}</Space><p className="m-0 mt-1 text-[12.5px]">{r.text}</p></div> },
            { title: 'Product', render: (_, r) => <span className="text-[12.5px]">{names[r.product] || r.product}</span> },
            { title: 'Helpful', dataIndex: 'helpful', render: (v) => v || 0, width: 80 },
            { title: 'Date', dataIndex: 'createdAt', render: fmtDate, width: 110 },
            { title: 'Status', render: (_, r) => <Tag color={r.approved ? 'green' : 'default'}>{r.approved ? 'Shown' : 'Hidden'}</Tag>, width: 90 },
            {
              title: '',
              width: 150,
              render: (_, r) => (
                <Space>
                  <Button size="small" onClick={() => moderate(r, !r.approved)}>{r.approved ? 'Hide' : 'Show'}</Button>
                  <Popconfirm
                    title="Delete this review?"
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    onConfirm={async () => {
                      const res = await api.deleteReview(r._id)
                      if (!res.ok) return message.error(res.message)
                      setData((d) => ({ ...d, reviews: d.reviews.filter((x) => x._id !== r._id) }))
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
    </Page>
  )
}

export function Questions() {
  const { message } = App.useApp()
  const names = useProductNames()
  const { data, loading, error, reload, setData } = useLoad(() => api.questions(), [], 'questions')
  const [q, setQ] = useState('')
  const [view, setView] = useState('open')
  const [answering, setAnswering] = useState(null)
  const [answer, setAnswer] = useState('')
  const all = data?.questions || []
  const views = { all: () => true, open: (x) => !x.a, answered: (x) => Boolean(x.a) }
  const list = all.filter((x) => views[view](x) && matches(q, x.q, x.a, names[x.product]))

  const save = async () => {
    if (!answer.trim()) return
    const res = await api.answerQuestion(answering._id, answer.trim())
    if (!res.ok) return message.error(res.message)
    setData((d) => ({ ...d, questions: d.questions.map((x) => (x._id === res.question._id ? res.question : x)) }))
    message.success('Answer published on the product page')
    setAnswering(null)
  }

  return (
    <Page
      title="Questions"
      text="Answer customer questions; answers appear on the product page"
      actions={<Refresh reload={reload} loading={loading} />}
      stats={
        <>
          <Stat icon={MessageCircleQuestion} label="All questions" value={all.length} active={view === 'all'} onClick={() => setView('all')} />
          <Stat icon={HelpCircle} label="Waiting for answer" value={all.filter(views.open).length} tone="red" active={view === 'open'} onClick={() => setView('open')} />
          <Stat icon={CheckCheck} label="Answered" value={all.filter(views.answered).length} tone="green" active={view === 'answered'} onClick={() => setView('answered')} />
        </>
      }
      toolbar={<SearchBox q={q} setQ={setQ} placeholder="Question, answer, product" />}
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 25 }}
          scroll={{ x: 820 }}
          columns={[
            { title: 'Question', render: (_, x) => <div className="max-w-lg"><span className="font-medium text-heading">Q: {x.q}</span><p className="m-0 mt-1 text-[12.5px]">{x.a ? `A: ${x.a}` : <i>Not answered yet</i>}</p></div> },
            { title: 'Product', render: (_, x) => <span className="text-[12.5px]">{names[x.product] || x.product}</span> },
            { title: 'Asked', dataIndex: 'createdAt', render: fmtDate, width: 110 },
            {
              title: '',
              width: 160,
              render: (_, x) => (
                <Space>
                  <Button size="small" type={x.a ? 'default' : 'primary'} onClick={() => { setAnswer(x.a || ''); setAnswering(x) }}>{x.a ? 'Edit answer' : 'Answer'}</Button>
                  <Popconfirm
                    title="Delete this question?"
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    onConfirm={async () => {
                      const res = await api.deleteQuestion(x._id)
                      if (!res.ok) return message.error(res.message)
                      setData((d) => ({ ...d, questions: d.questions.filter((y) => y._id !== x._id) }))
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
      <Modal open={Boolean(answering)} title="Answer question" okText="Publish answer" onOk={save} onCancel={() => setAnswering(null)} destroyOnHidden>
        {answering && (
          <>
            <p className="font-semibold text-heading">Q: {answering.q}</p>
            <Input.TextArea rows={4} maxLength={2000} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer" autoFocus />
          </>
        )}
      </Modal>
    </Page>
  )
}

const ENQ = { new: { label: 'New', color: 'red' }, contacted: { label: 'Contacted', color: 'blue' }, closed: { label: 'Closed', color: 'default' } }

export function Enquiries() {
  const { message } = App.useApp()
  const { data, loading, error, reload, setData } = useLoad(() => api.enquiries(), [], 'enquiries')
  const [q, setQ] = useState('')
  const [view, setView] = useState('')
  const [kind, setKind] = useState('')
  const all = data?.enquiries || []
  const list = all.filter((e) => (!view || e.status === view) && (!kind || e.kind === kind) && matches(q, e.name, e.phone, e.email, e.city, e.message))

  const setStatus = async (e, status) => {
    const res = await api.enquiryStatus(e._id, status)
    if (!res.ok) return message.error(res.message)
    setData((d) => ({ ...d, enquiries: d.enquiries.map((x) => (x._id === e._id ? res.enquiry : x)) }))
  }

  return (
    <Page
      title="Enquiries"
      text="Contact form messages and bulk quote requests"
      actions={
        <>
          <Refresh reload={reload} loading={loading} />
          <Button icon={<Download size={15} />} onClick={() => downloadCsv('enquiries', list.map((e) => ({ Date: fmtDateTime(e.createdAt), Kind: e.kind, Name: e.name, Phone: e.phone, Email: e.email, City: e.city, Type: e.type, Message: e.message, Items: (e.items || []).map((i) => `${i.name || i.code} x ${i.qty}`).join('; '), Status: e.status })))}>Export</Button>
        </>
      }
      stats={
        <>
          <Stat icon={Inbox} label="All" value={all.length} active={!view} onClick={() => setView('')} />
          <Stat icon={Inbox} label="New" value={all.filter((e) => e.status === 'new').length} tone="red" active={view === 'new'} onClick={() => setView('new')} />
          <Stat icon={PhoneCall} label="Contacted" value={all.filter((e) => e.status === 'contacted').length} tone="blue" active={view === 'contacted'} onClick={() => setView('contacted')} />
          <Stat icon={Archive} label="Closed" value={all.filter((e) => e.status === 'closed').length} tone="dark" active={view === 'closed'} onClick={() => setView('closed')} />
          <Stat icon={FileText} label="Bulk quotes" value={all.filter((e) => e.kind === 'quote').length} tone="green" active={kind === 'quote'} onClick={() => setKind(kind === 'quote' ? '' : 'quote')} />
        </>
      }
      toolbar={
        <>
          <SearchBox q={q} setQ={setQ} placeholder="Name, phone, city, message" />
          <Select value={kind} onChange={setKind} className="w-40" options={[{ value: '', label: 'All kinds' }, { value: 'contact', label: 'Contact' }, { value: 'quote', label: 'Bulk quote' }]} />
        </>
      }
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 25 }}
          scroll={{ x: 980 }}
          columns={[
            { title: 'From', render: (_, e) => <div><span className="font-medium text-heading">{e.name}</span><p className="m-0 text-xs"><a href={`tel:${e.phone}`}>{e.phone}</a>{e.email ? <> · <a href={`mailto:${e.email}`}>{e.email}</a></> : ''}</p><p className="m-0 text-xs">{[e.city, e.type].filter(Boolean).join(' · ')}</p></div> },
            { title: 'Kind', dataIndex: 'kind', render: (v) => <Tag color={v === 'quote' ? 'gold' : 'default'}>{v === 'quote' ? 'Bulk quote' : 'Contact'}</Tag>, width: 110 },
            { title: 'Message', render: (_, e) => <div className="max-w-md text-[12.5px]">{e.message}{e.items?.length > 0 && <p className="m-0 mt-1 text-xs font-semibold text-heading">{e.items.map((i) => `${i.name || i.code} × ${i.qty}`).join(', ')}</p>}</div> },
            { title: 'Date', dataIndex: 'createdAt', render: fmtDateTime, width: 150 },
            { title: 'Status', width: 140, render: (_, e) => <Select size="small" value={e.status} onChange={(v) => setStatus(e, v)} className="w-32" options={Object.entries(ENQ).map(([value, s]) => ({ value, label: s.label }))} /> },
          ]}
        />
      </div>
    </Page>
  )
}

export function Subscribers() {
  const { data, loading, error, reload } = useLoad(() => api.subscribers(), [], 'subscribers')
  const [q, setQ] = useState('')
  const all = data?.subscribers || []
  const list = all.filter((s) => matches(q, s.email))
  const month = all.filter((s) => new Date(s.createdAt) > new Date(Date.now() - 30 * 864e5)).length
  return (
    <Page
      title="Subscribers"
      text="Newsletter sign-ups from the website footer"
      actions={
        <>
          <Refresh reload={reload} loading={loading} />
          <Button type="primary" icon={<Download size={15} />} onClick={() => downloadCsv('subscribers', list.map((s) => ({ Email: s.email, Joined: fmtDate(s.createdAt) })))}>Export</Button>
        </>
      }
      stats={
        <>
          <Stat icon={Mail} label="Subscribers" value={all.length} />
          <Stat icon={Mail} label="Last 30 days" value={month} tone="green" />
        </>
      }
      toolbar={<SearchBox q={q} setQ={setQ} placeholder="Email" />}
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 50 }}
          columns={[
            { title: 'Email', dataIndex: 'email', render: (v) => <a href={`mailto:${v}`}>{v}</a> },
            { title: 'Joined', dataIndex: 'createdAt', render: fmtDate },
          ]}
        />
      </div>
    </Page>
  )
}
