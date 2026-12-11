import { useEffect } from 'react'

// Every screen uses this frame. From tablet width up, the title, actions and stat cards stay fixed at the top and
// only the content below them scrolls; on phones the whole page scrolls (the fixed part would fill the screen).
export default function Page({ title, text, actions, stats, toolbar, children }) {
  useEffect(() => {
    document.title = `${title} | Grandeur Bath Admin`
  }, [title])

  return (
    <div className="gold-scroll h-full overflow-y-auto md:flex md:min-h-0 md:flex-col md:overflow-hidden">
      <div className="border-b border-line bg-canvas px-4 pb-3 pt-4 md:shrink-0 md:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[17px] font-semibold leading-tight">{title}</h1>
            {text && <p className="mt-0.5 text-[12px] text-muted">{text}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {stats && <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">{stats}</div>}
        {toolbar && <div className="mt-3 flex flex-wrap items-center gap-2">{toolbar}</div>}
      </div>
      <div className="gold-scroll px-4 py-4 md:min-h-0 md:flex-1 md:overflow-y-auto md:px-6">{children}</div>
    </div>
  )
}

// Small KPI tile for the fixed top area: label, value, optional hint; a quiet coloured dot marks its meaning.
// `tone` only changes that dot, so the row stays calm.
const DOT = { gold: '#a8741a', green: '#1f8a4c', red: '#c8372d', blue: '#2a78d6', dark: '#4b4a47' }

export function Stat({ icon: Icon, label, value, hint, active, onClick, tone = 'gold' }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`relative overflow-hidden rounded-[10px] border bg-white px-3.5 py-2.5 text-left transition-colors ${
        active ? 'border-primary' : 'border-line'
      } ${onClick ? 'cursor-pointer hover:border-[#d8c9a8]' : ''}`}
    >
      {active && <span className="absolute inset-x-0 top-0 h-[2px] bg-primary" />}
      <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: DOT[tone] }} />
        <span className="truncate">{label}</span>
        {Icon && <Icon size={14} className="ml-auto shrink-0 text-[#b9b5ac]" />}
      </span>
      <span className="num mt-1 block truncate text-[19px] font-semibold leading-tight text-heading">{value}</span>
      {hint && <span className="mt-0.5 block truncate text-[11px] text-muted">{hint}</span>}
    </Tag>
  )
}
