import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { inr } from '../utils'

// Chart colours (validated for colour-blind separation and contrast on white):
// single series = gold; two series = gold + blue. Text always uses text colours, never the series colour.
export const SERIES = ['#a8741a', '#2a78d6']
const GRID = '#efede8'
const AXIS = '#8a8780'

export const compactInr = (n) => {
  const v = Math.abs(n)
  if (v >= 1e7) return `₹${(n / 1e7).toFixed(v >= 1e8 ? 0 : 1)}Cr`
  if (v >= 1e5) return `₹${(n / 1e5).toFixed(v >= 1e6 ? 0 : 1)}L`
  if (v >= 1e3) return `₹${(n / 1e3).toFixed(v >= 1e4 ? 0 : 1)}K`
  return `₹${Math.round(n)}`
}

const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

function TipBox({ active, payload, label, money }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-md border border-line bg-white px-3 py-2 text-[12px] shadow-[0_4px_16px_rgba(20,19,18,.08)]">
      <p className="mb-1 font-medium text-heading">{new Date(label).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
      <p className="num flex items-center gap-2 text-body">
        <span className="h-2 w-2 rounded-full" style={{ background: SERIES[0] }} />
        {money ? inr(row.revenue) : `${row.orders} orders`}
      </p>
      <p className="num mt-0.5 text-muted">{money ? `${row.orders} orders` : inr(row.revenue)}</p>
    </div>
  )
}

// Marks only the days that had sales, so sparse data still reads clearly
function SaleDot({ cx, cy, payload }) {
  if (!payload?.revenue) return null
  return <circle cx={cx} cy={cy} r={4} fill={SERIES[0]} stroke="#fff" strokeWidth={2} />
}

// Daily trend: revenue as an area (2px line, 10% wash) or orders as columns; one series, one axis
export function TrendChart({ days, metric }) {
  const money = metric === 'revenue'
  const common = { data: days, margin: { top: 8, right: 8, left: 0, bottom: 0 } }
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke={GRID} />
      <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={24} />
      <YAxis tickFormatter={money ? compactInr : (v) => v} tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={false} width={money ? 52 : 28} allowDecimals={false} />
      <Tooltip content={<TipBox money={money} />} cursor={money ? { stroke: '#cfcac0', strokeWidth: 1 } : { fill: 'rgba(168,116,26,.06)' }} />
    </>
  )
  return (
    <ResponsiveContainer width="100%" height={230}>
      {money ? (
        <AreaChart {...common}>
          <defs>
            <linearGradient id="goldWash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SERIES[0]} stopOpacity={0.14} />
              <stop offset="100%" stopColor={SERIES[0]} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {axes}
          <Area type="linear" dataKey="revenue" stroke={SERIES[0]} strokeWidth={2} strokeLinejoin="round" fill="url(#goldWash)" activeDot={{ r: 4.5, fill: SERIES[0], stroke: '#fff', strokeWidth: 2 }} dot={<SaleDot />} />
        </AreaChart>
      ) : (
        <BarChart {...common} barCategoryGap={2}>
          {axes}
          <Bar dataKey="orders" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={18} />
        </BarChart>
      )}
    </ResponsiveContainer>
  )
}

// Ranked horizontal bars in plain HTML: label left, value at the bar tip, one hue. Hover shows the exact figures.
export function BarList({ rows, format = (v) => v, empty = 'No data yet', color = SERIES[0] }) {
  if (!rows.length) return <p className="py-8 text-center text-[12px] text-muted">{empty}</p>
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="m-0 list-none space-y-2.5 p-0">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${format(r.value)}${r.note ? ` · ${r.note}` : ''}`} className="group">
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[12px]">
            <span className="truncate text-body group-hover:text-heading">{r.label}</span>
            <span className="num shrink-0 font-medium text-heading">{format(r.value)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-[#f1efea]">
            <div className="h-full rounded-full transition-opacity group-hover:opacity-80" style={{ width: r.value ? `${Math.max(2, (r.value / max) * 100)}%` : 0, background: r.color || color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

// Two-part share bar (e.g. COD vs online) with a 2px gap between parts and a legend that carries the values
export function SplitBar({ parts, format = (v) => v }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  if (!total) return <p className="py-6 text-center text-[12px] text-muted">No orders yet</p>
  return (
    <div>
      <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full">
        {parts.map((p, i) =>
          p.value ? <div key={p.label} title={`${p.label}: ${format(p.value)}`} style={{ width: `${(p.value / total) * 100}%`, background: SERIES[i] }} className="h-full first:rounded-l-full last:rounded-r-full" /> : null,
        )}
      </div>
      <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-3 p-0">
        {parts.map((p, i) => (
          <li key={p.label}>
            <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
              <span className="h-2 w-2 rounded-sm" style={{ background: SERIES[i] }} />
              {p.label}
            </p>
            <p className="num mt-0.5 text-[15px] font-semibold text-heading">
              {Math.round((p.value / total) * 100)}%<span className="ml-1.5 text-[12px] font-normal text-muted">{format(p.value)}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
