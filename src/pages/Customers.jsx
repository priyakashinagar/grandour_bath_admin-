import { useState } from 'react'
import { Alert, App, Button, Input, Popconfirm, Space, Table, Tag } from 'antd'
import { Users, UserCheck, UserX, ShieldCheck, RefreshCw, Download, Search } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import useLoad from '../useLoad'
import { api } from '../api'
import { useAuth } from '../auth'
import { downloadCsv, fmtDate, matches } from '../utils'

export default function Customers() {
  const { message } = App.useApp()
  const { user: me } = useAuth()
  const { data, loading, error, reload, setData } = useLoad(() => api.users(), [], 'users')
  const [q, setQ] = useState('')
  const [view, setView] = useState('all')
  const all = data?.users || []
  const views = { all: () => true, active: (u) => u.active, blocked: (u) => !u.active, admin: (u) => u.role === 'admin' }
  const list = all.filter((u) => views[view](u) && matches(q, u.name, u.mobile, u.email))

  const change = async (u, body, text) => {
    const res = await api.updateUser(u.id, body)
    if (!res.ok) return message.error(res.message)
    setData((d) => ({ ...d, users: d.users.map((x) => (x.id === u.id ? res.user : x)) }))
    message.success(text)
  }

  return (
    <Page
      title="Customers"
      text="Customer accounts; block an account or give someone admin access"
      actions={
        <>
          <Button icon={<RefreshCw size={15} />} onClick={reload} loading={loading}>Refresh</Button>
          <Button icon={<Download size={15} />} onClick={() => downloadCsv('customers', list.map((u) => ({ Name: u.name, Mobile: u.mobile, Email: u.email, Role: u.role, Status: u.active ? 'Active' : 'Blocked', Joined: fmtDate(u.createdAt) })))}>Export</Button>
        </>
      }
      stats={
        <>
          <Stat icon={Users} label="All accounts" value={all.length} active={view === 'all'} onClick={() => setView('all')} />
          <Stat icon={UserCheck} label="Active" value={all.filter(views.active).length} tone="green" active={view === 'active'} onClick={() => setView('active')} />
          <Stat icon={UserX} label="Blocked" value={all.filter(views.blocked).length} tone="red" active={view === 'blocked'} onClick={() => setView('blocked')} />
          <Stat icon={ShieldCheck} label="Admins" value={all.filter(views.admin).length} tone="dark" active={view === 'admin'} onClick={() => setView('admin')} />
        </>
      }
      toolbar={<Input allowClear prefix={<Search size={15} />} placeholder="Name, mobile, email" value={q} onChange={(e) => setQ(e.target.value)} className="!w-72" />}
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="card overflow-hidden">
        <Table
          rowKey="id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 50 }}
          scroll={{ x: 820 }}
          columns={[
            { title: 'Name', dataIndex: 'name', render: (v, u) => <Space><span className="grid h-8 w-8 place-items-center rounded-full bg-primary-50 font-semibold text-primary-dark">{v[0]?.toUpperCase()}</span><span className="font-medium text-heading">{v}</span>{u.id === me?.id && <Tag color="gold">You</Tag>}</Space> },
            { title: 'Mobile', dataIndex: 'mobile', render: (v) => <a href={`tel:+91${v}`}>{v}</a> },
            { title: 'Email', dataIndex: 'email', render: (v) => (v ? <a href={`mailto:${v}`}>{v}</a> : '-') },
            { title: 'Joined', dataIndex: 'createdAt', render: fmtDate, sorter: (a, b) => new Date(a.createdAt) - new Date(b.createdAt) },
            { title: 'Role', dataIndex: 'role', render: (v) => <Tag color={v === 'admin' ? 'gold' : 'default'}>{v}</Tag> },
            { title: 'Status', dataIndex: 'active', render: (v) => <Tag color={v ? 'green' : 'red'}>{v ? 'Active' : 'Blocked'}</Tag> },
            {
              title: '',
              render: (_, u) =>
                u.id === me?.id ? null : (
                  <Space wrap>
                    <Popconfirm title={u.active ? 'Block this account? They cannot log in or order.' : 'Unblock this account?'} okText={u.active ? 'Block' : 'Unblock'} okButtonProps={{ danger: u.active }} onConfirm={() => change(u, { active: !u.active }, u.active ? 'Account blocked' : 'Account unblocked')}>
                      <Button size="small" danger={u.active}>{u.active ? 'Block' : 'Unblock'}</Button>
                    </Popconfirm>
                    <Popconfirm title={u.role === 'admin' ? 'Remove admin access?' : 'Give this person full admin access?'} onConfirm={() => change(u, { role: u.role === 'admin' ? 'customer' : 'admin' }, 'Role updated')}>
                      <Button size="small">{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</Button>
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
