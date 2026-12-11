import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert, Button, Segmented, Table, Tag } from 'antd'
import { IndianRupee, ShoppingBag, Receipt, Users, BellRing, RefreshCw } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import { BarList, SplitBar, TrendChart, compactInr } from '../components/Charts'
import useLoad from '../useLoad'
import { api } from '../api'
import { fmtDate, inr, ORDER_STATUS } from '../utils'

const DAY = 864e5
const counted = (o) => !['payment_pending', 'cancelled'].includes(o.status) // same rule as the backend's revenue
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) // YYYY-MM-DD in India

// Change vs the previous 30 days, as a short signed hint
function delta(now, before) {
  if (!before) return now ? 'New this month' : 'No sales yet'
  const pct = Math.round(((now - before) / before) * 100)
  return `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs previous 30 days`
}

function Card({ title, sub, extra, children, className = '' }) {
  return (
    <section className={`card min-w-0 p-4 ${className}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="card-title">{title}</h2>
          {sub && <p className="card-sub mt-0.5">{sub}</p>}
        </div>
        {extra}
      </div>
      {children}
    </section>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const dash = useLoad(() => api.dashboard(), [], 'dashboard')
  const ord = useLoad(() => api.orders(), [], 'orders')
  const [metric, setMetric] = useState('revenue')
  const loading = dash.loading || ord.loading
  const reload = () => {
    dash.reload()
    ord.reload()
  }
  const t = dash.data?.totals
  const byStatus = dash.data?.ordersByStatus || {}

  // Everything the charts need, worked out from the order list
  const s = useMemo(() => {
    const orders = (ord.data?.orders || []).filter(counted)
    const now = Date.now()
    const recent = orders.filter((o) => now - new Date(o.createdAt) < 30 * DAY)
    const prev = orders.filter((o) => now - new Date(o.createdAt) >= 30 * DAY && now - new Date(o.createdAt) < 60 * DAY)
    const sum = (list) => list.reduce((n, o) => n + o.summary.total, 0)

    // One point per day for the last 30 days, zero on days without orders
    const byDay = new Map()
    recent.forEach((o) => {
      const k = dayKey(o.createdAt)
      const d = byDay.get(k) || { revenue: 0, orders: 0 }
      byDay.set(k, { revenue: d.revenue + o.summary.total, orders: d.orders + 1 })
    })
    const days = Array.from({ length: 30 }, (_, i) => {
      const date = dayKey(now - (29 - i) * DAY)
      return { date, ...(byDay.get(date) || { revenue: 0, orders: 0 }) }
    })

    const products = new Map()
    recent.forEach((o) => o.items.forEach((i) => {
      const p = products.get(i.code) || { label: i.name, value: 0, qty: 0 }
      products.set(i.code, { ...p, value: p.value + i.price * i.qty, qty: p.qty + i.qty })
    }))
    const states = new Map()
    recent.forEach((o) => states.set(o.address.state, (states.get(o.address.state) || 0) + o.summary.total))

    return {
      revenue: sum(recent),
      revenuePrev: sum(prev),
      orders: recent.length,
      ordersPrev: prev.length,
      aov: recent.length ? sum(recent) / recent.length : 0,
      days,
      topProducts: [...products.values()].sort((a, b) => b.value - a.value).slice(0, 6).map((p) => ({ ...p, note: `${p.qty} sold` })),
      topStates: [...states].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 6),
      cod: sum(recent.filter((o) => o.payment === 'cod')),
      online: sum(recent.filter((o) => o.payment !== 'cod')),
    }
  }, [ord.data])

  const pending = (byStatus.placed || 0) + (t?.pendingReturns || 0) + (t?.newEnquiries || 0)
  const pipeline = ['placed', 'confirmed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'].map((k) => ({
    label: ORDER_STATUS[k].label,
    value: byStatus[k] || 0,
    color: k === 'cancelled' ? '#b9b5ac' : undefined,
  }))

  return (
    <Page
      title="Dashboard"
      text="Last 30 days at a glance"
      actions={<Button icon={<RefreshCw size={14} />} onClick={reload} loading={loading}>Refresh</Button>}
      stats={
        <>
          <Stat icon={IndianRupee} label="Revenue, 30 days" value={inr(s.revenue)} hint={delta(s.revenue, s.revenuePrev)} />
          <Stat icon={ShoppingBag} label="Orders, 30 days" value={s.orders} hint={delta(s.orders, s.ordersPrev)} tone="blue" onClick={() => navigate('/orders')} />
          <Stat icon={Receipt} label="Average order" value={inr(s.aov)} hint={t ? `${inr(t.revenue)} all time` : ' '} tone="dark" />
          <Stat icon={Users} label="Customers" value={t?.customers ?? '–'} hint="Registered accounts" tone="green" onClick={() => navigate('/customers')} />
          <Stat icon={BellRing} label="Needs attention" value={pending} hint={`${byStatus.placed || 0} new · ${t?.pendingReturns || 0} returns · ${t?.newEnquiries || 0} enquiries`} tone="red" onClick={() => navigate('/orders?status=placed')} />
        </>
      }
    >
      {(dash.error || ord.error) && <Alert type="error" showIcon title={dash.error || ord.error} className="!mb-4" />}

      <div className="grid gap-4 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title={metric === 'revenue' ? 'Revenue' : 'Orders'}
          sub={`Per day, last 30 days · ${metric === 'revenue' ? inr(s.revenue) : `${s.orders} orders`} in total`}
          extra={<Segmented size="small" value={metric} onChange={setMetric} options={[{ value: 'revenue', label: 'Revenue' }, { value: 'orders', label: 'Orders' }]} />}
        >
          <TrendChart days={s.days} metric={metric} />
        </Card>

        <Card title="Order pipeline" sub="All orders by current status">
          <BarList rows={pipeline} />
        </Card>

        <Card title="Top products" sub="By revenue, last 30 days">
          <BarList rows={s.topProducts} format={compactInr} empty="No sales in the last 30 days" />
        </Card>

        <Card title="Sales by state" sub="Revenue, last 30 days">
          <BarList rows={s.topStates} format={compactInr} empty="No sales in the last 30 days" />
        </Card>

        <Card title="Payment mix" sub="Share of revenue, last 30 days">
          <SplitBar parts={[{ label: 'Cash on delivery', value: s.cod }, { label: 'Paid online', value: s.online }]} format={compactInr} />
          <div className="mt-5 border-t border-line-soft pt-4">
            <h3 className="card-title mb-2">Low stock</h3>
            {(dash.data?.lowStock || []).length === 0 ? (
              <p className="text-[12px] text-muted">All products have enough stock.</p>
            ) : (
              <ul className="m-0 list-none space-y-1.5 p-0">
                {dash.data.lowStock.slice(0, 5).map((p) => (
                  <li key={p._id} className="flex items-center justify-between gap-3 text-[12px]">
                    <span className="truncate">{p.name}</span>
                    <Tag color={p.stock ? 'orange' : 'red'} className="!m-0 num">{p.stock ? `${p.stock} left` : 'Out'}</Tag>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="xl:col-span-3" title="Recent orders" extra={<Link to="/orders" className="text-[12px] font-medium">View all</Link>}>
          <Table
            size="small"
            rowKey="id"
            loading={dash.loading}
            pagination={false}
            dataSource={dash.data?.recentOrders || []}
            scroll={{ x: 620 }}
            onRow={(o) => ({ onClick: () => navigate(`/orders?open=${o.id}`), className: 'cursor-pointer' })}
            columns={[
              { title: 'Order', dataIndex: 'id', render: (v) => <span className="font-medium text-heading">{v}</span> },
              { title: 'Customer', dataIndex: 'customer' },
              { title: 'Date', dataIndex: 'createdAt', render: fmtDate },
              { title: 'Status', dataIndex: 'status', render: (v) => <Tag color={ORDER_STATUS[v]?.color}>{ORDER_STATUS[v]?.label || v}</Tag> },
              { title: 'Total', dataIndex: 'total', align: 'right', render: (v) => <span className="num font-medium text-heading">{inr(v)}</span> },
            ]}
          />
        </Card>
      </div>
    </Page>
  )
}
