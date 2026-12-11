import { useEffect, useState } from 'react'
import useLoad from '../useLoad'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Drawer, Dropdown } from 'antd'
import {
  LayoutDashboard, ShoppingBag, Undo2, Package, FolderTree, BadgeCheck, Image, TicketPercent, Users, Star,
  MessageCircleQuestion, Inbox, Mail, Settings, FileText, ScrollText, Menu, LogOut, ExternalLink, ChevronDown,
} from 'lucide-react'
import { useAuth } from '../auth'
import { api } from '../api'
import logo from '../logo.png'

export const MENU = [
  { title: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    title: 'Sales',
    items: [
      { to: '/orders', label: 'Orders', icon: ShoppingBag },
      { to: '/returns', label: 'Returns & Refunds', icon: Undo2 },
      { to: '/coupons', label: 'Coupons', icon: TicketPercent },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { to: '/products', label: 'Products', icon: Package },
      { to: '/categories', label: 'Categories', icon: FolderTree },
      { to: '/brands', label: 'Brands', icon: BadgeCheck },
      { to: '/banners', label: 'Banners', icon: Image },
    ],
  },
  {
    title: 'Customers',
    items: [
      { to: '/customers', label: 'Customers', icon: Users },
      { to: '/reviews', label: 'Reviews', icon: Star },
      { to: '/questions', label: 'Questions', icon: MessageCircleQuestion },
      { to: '/enquiries', label: 'Enquiries', icon: Inbox },
      { to: '/subscribers', label: 'Subscribers', icon: Mail },
    ],
  },
  {
    title: 'Website',
    items: [
      { to: '/settings', label: 'Store Settings', icon: Settings },
      { to: '/content', label: 'Website Content', icon: FileText },
      { to: '/logs', label: 'Activity Logs', icon: ScrollText },
    ],
  },
]

// The store's address comes from the backend (WEBSITE_URL), so it is never out of date
function useWebsiteUrl() {
  return useLoad(() => api.settings(), [], 'settings').data?.websiteUrl || ''
}

// Download every page's code once the panel is open, so switching pages never waits for it
const PAGES = [
  () => import('../pages/Dashboard'), () => import('../pages/Orders'), () => import('../pages/Returns'), () => import('../pages/Products'),
  () => import('../pages/Catalog'), () => import('../pages/Coupons'), () => import('../pages/Customers'), () => import('../pages/Community'),
  () => import('../pages/Settings'), () => import('../pages/Content'), () => import('../pages/Logs'),
]

function SideMenu({ onNavigate }) {
  const website = useWebsiteUrl()
  return (
    <div className="flex h-full flex-col bg-ink">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <img src={logo} alt="" className="h-8 w-8 object-contain" />
        <div className="leading-tight">
          <p className="gold-text text-[13px] font-bold tracking-[0.12em]">GRANDEUR BATH</p>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/40">Admin</p>
        </div>
      </div>
      <nav className="side-scroll flex-1 overflow-y-auto px-2.5 pb-3">
        {MENU.map((group) => (
          <div key={group.title} className="mt-3 first:mt-1">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">{group.title}</p>
            {group.items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `relative flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[12.5px] font-medium transition-colors ${
                    isActive ? 'bg-white/[0.07] text-gold-light' : 'text-white/60 hover:bg-white/[0.04] hover:text-white/90'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full bg-gold" />}
                    <Icon size={15} strokeWidth={1.8} className="shrink-0" />
                    <span className="truncate">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      {website && <a href={website} target="_blank" rel="noopener noreferrer" className="mx-3 mb-3 flex items-center justify-center gap-1.5 rounded-md border border-white/10 py-2 text-[12px] font-medium text-white/60 hover:border-gold/40 hover:text-gold-light">
        <ExternalLink size={13} /> View website
      </a>}
    </div>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  useEffect(() => {
    const t = setTimeout(() => PAGES.forEach((load) => load().catch(() => {})), 1500)
    return () => clearTimeout(t)
  }, [])
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const groups = MENU.map((g) => ({ ...g, item: g.items.find((i) => pathname.startsWith(i.to)) }))
  const current = groups.find((g) => g.item)

  return (
    <div className="flex h-full">
      <aside className="hidden w-[216px] shrink-0 lg:block">
        <SideMenu />
      </aside>
      <Drawer open={open} onClose={() => setOpen(false)} placement="left" size={232} closable={false} styles={{ body: { padding: 0 } }}>
        <SideMenu onNavigate={() => setOpen(false)} />
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-white px-4 md:px-6">
          <button type="button" className="grid h-8 w-8 cursor-pointer place-items-center rounded-md text-heading hover:bg-canvas lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <p className="truncate text-[12.5px] text-muted">
            {current?.title || 'Overview'} <span className="mx-1 text-line">/</span> <span className="font-medium text-heading">{current?.item.label || 'Dashboard'}</span>
          </p>
          <Dropdown trigger={['click']} menu={{ items: [{ key: 'logout', label: 'Log out', icon: <LogOut size={14} />, danger: true, onClick: logout }] }}>
            <button type="button" className="ml-auto flex cursor-pointer items-center gap-2 rounded-md py-1 pl-1 pr-2 hover:bg-canvas">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-[12px] font-semibold text-gold-light">{user?.name?.[0]?.toUpperCase() || 'A'}</span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block text-[12.5px] font-medium text-heading">{user?.name}</span>
                <span className="block text-[11px] text-muted">{user?.email || user?.mobile}</span>
              </span>
              <ChevronDown size={14} className="text-muted" />
            </button>
          </Dropdown>
        </header>
        <main className="min-h-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
