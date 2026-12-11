import { useState } from 'react'
import { Alert, Button, Input, Select, Table, Tabs, Tag } from 'antd'
import { Activity, AlertTriangle, CheckCircle2, Gauge, RefreshCw, Search } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import useLoad from '../useLoad'
import { api } from '../api'
import { fmtDateTime } from '../utils'

const actorColor = { admin: 'gold', customer: 'blue', guest: 'default', system: 'purple' }
const statusColor = (s) => (s >= 500 ? 'red' : s >= 400 ? 'orange' : 'green')
const Json = ({ value }) => (value && Object.keys(value).length ? <pre className="m-0 max-h-60 overflow-auto whitespace-pre-wrap rounded bg-primary-50 p-2 text-xs">{JSON.stringify(value, null, 2)}</pre> : null)

function Events({ eventNames }) {
  const [filters, setFilters] = useState({ page: 1 })
  const [entity, setEntity] = useState('')
  const { data, loading, error, reload } = useLoad(() => api.eventLogs({ ...filters, limit: 50 }), [JSON.stringify(filters)])
  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v || undefined, page: 1 }))
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <Select allowClear showSearch placeholder="Event name" className="w-64" value={filters.name} onChange={(v) => set('name', v)} options={eventNames.map((n) => ({ value: n, label: n }))} />
        <Select allowClear placeholder="Who" className="w-36" value={filters.actorType} onChange={(v) => set('actorType', v)} options={['admin', 'customer', 'guest', 'system'].map((v) => ({ value: v, label: v }))} />
        <Input allowClear prefix={<Search size={15} />} placeholder="Order / product id (GB12345678)" className="!w-72" value={entity} onChange={(e) => setEntity(e.target.value)} onPressEnter={() => set('entityId', entity.trim())} />
        <Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>
      </div>
      {error && <Alert type="error" showIcon title={error} className="!mb-3" />}
      <Table
        rowKey="_id"
        size="small"
        loading={loading}
        dataSource={data?.items || []}
        scroll={{ x: 900 }}
        pagination={{ current: filters.page, pageSize: 50, total: data?.total || 0, showSizeChanger: false, onChange: (page) => setFilters((f) => ({ ...f, page })) }}
        expandable={{ expandedRowRender: (e) => <div className="grid gap-2 md:grid-cols-2"><Json value={e.data} /><Json value={e.changes} /></div>, rowExpandable: (e) => Boolean(Object.keys(e.data || {}).length || e.changes) }}
        columns={[
          { title: 'When', dataIndex: 'createdAt', render: fmtDateTime, width: 170 },
          { title: 'Event', dataIndex: 'name', render: (v) => <span className="font-medium text-heading">{v}</span> },
          { title: 'About', render: (_, e) => (e.entity ? `${e.entity.type} ${e.entity.id}` : '-') },
          { title: 'Who', render: (_, e) => <span><Tag color={actorColor[e.actor?.type]}>{e.actor?.type}</Tag>{e.actor?.name}</span> },
          { title: 'IP', dataIndex: 'ip', width: 130 },
        ]}
      />
    </>
  )
}

function ApiCalls() {
  const [filters, setFilters] = useState({ page: 1 })
  const [path, setPath] = useState('')
  const { data, loading, error, reload } = useLoad(() => api.apiLogs({ ...filters, limit: 50 }), [JSON.stringify(filters)])
  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v || undefined, page: 1 }))
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <Select allowClear placeholder="Method" className="w-32" value={filters.method} onChange={(v) => set('method', v)} options={['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((v) => ({ value: v, label: v }))} />
        <Select allowClear placeholder="Result" className="w-40" value={filters.errors} onChange={(v) => set('errors', v)} options={[{ value: '1', label: 'Only errors' }]} />
        <Input allowClear prefix={<Search size={15} />} placeholder="Path contains" className="!w-64" value={path} onChange={(e) => setPath(e.target.value)} onPressEnter={() => set('path', path.trim())} />
        <Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>
      </div>
      {error && <Alert type="error" showIcon title={error} className="!mb-3" />}
      <Table
        rowKey="_id"
        size="small"
        loading={loading}
        dataSource={data?.items || []}
        scroll={{ x: 900 }}
        pagination={{ current: filters.page, pageSize: 50, total: data?.total || 0, showSizeChanger: false, onChange: (page) => setFilters((f) => ({ ...f, page })) }}
        expandable={{ expandedRowRender: (l) => <div className="grid gap-2 md:grid-cols-2"><Json value={l.query} /><Json value={l.body} /></div>, rowExpandable: (l) => Boolean(Object.keys(l.query || {}).length || Object.keys(l.body || {}).length) }}
        columns={[
          { title: 'When', dataIndex: 'createdAt', render: fmtDateTime, width: 170 },
          { title: 'Call', render: (_, l) => <span><Tag>{l.method}</Tag><span className="font-mono text-xs">{l.path}</span></span> },
          { title: 'Status', dataIndex: 'status', render: (v) => <Tag color={statusColor(v)}>{v}</Tag>, width: 80 },
          { title: 'Time', dataIndex: 'durationMs', render: (v) => `${Math.round(v || 0)} ms`, width: 90 },
          { title: 'User', render: (_, l) => l.user?.name || '-' },
          { title: 'Error', dataIndex: 'error', ellipsis: true, render: (v) => (typeof v === 'string' ? v : v?.message) || '' },
        ]}
      />
    </>
  )
}

export default function Logs() {
  const { data, loading, error, reload } = useLoad(() => api.logSummary(), [], 'logSummary')
  const a = data?.api || {}
  const total = Object.values(a).reduce((x, y) => x + y, 0)
  const eventNames = Object.values(data?.knownEvents || {}).flat()
  return (
    <Page
      title="Activity Logs"
      text="Everything that happened in the store: orders, payments, logins and admin changes"
      actions={<Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>}
      stats={
        <>
          <Stat icon={Activity} label="API calls (7 days)" value={total} />
          <Stat icon={CheckCircle2} label="Successful" value={(a['2xx'] || 0) + (a['3xx'] || 0)} tone="green" />
          <Stat icon={AlertTriangle} label="Customer errors (4xx)" value={a['4xx'] || 0} tone="blue" />
          <Stat icon={AlertTriangle} label="Server errors (5xx)" value={a['5xx'] || 0} tone="red" />
          <Stat icon={Gauge} label="Events (7 days)" value={(data?.events || []).reduce((n, e) => n + e.count, 0)} tone="dark" />
        </>
      }
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card p-4 md:p-5">
        <Tabs
          items={[
            { key: 'events', label: 'Business events', children: <Events eventNames={eventNames} /> },
            { key: 'api', label: 'API calls', children: <ApiCalls /> },
            {
              key: 'summary',
              label: 'Summary',
              children: (
                <div className="grid gap-5 lg:grid-cols-2">
                  <Table size="small" rowKey="name" pagination={false} dataSource={data?.events || []} columns={[{ title: 'Event (last 7 days)', dataIndex: 'name' }, { title: 'Count', dataIndex: 'count', width: 90 }]} />
                  <Table size="small" rowKey={(r) => `${r.method} ${r.route}`} pagination={false} dataSource={data?.slowestRoutes || []} columns={[{ title: 'Slowest API routes', render: (_, r) => <span><Tag>{r.method}</Tag>{r.route}</span> }, { title: 'Avg', dataIndex: 'avgMs', render: (v) => `${v} ms`, width: 90 }, { title: 'Calls', dataIndex: 'calls', width: 70 }]} />
                </div>
              ),
            },
          ]}
        />
      </div>
    </Page>
  )
}
