import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, Navigate } from 'react-router-dom'
import { Home, DoorOpen, CalendarClock, Wrench, CalendarDays, Map as MapIcon, Settings, ShieldCheck, Search, Bell, ChevronDown, Menu, WifiOff, Check, Clock, Sun, Moon, ClipboardCheck, PackageSearch } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useOnline } from '@/lib/hooks'
import { ROLE_LABEL, type Role } from '@/types'
import { cn } from '@/lib/util'
import { rel } from '@/lib/time'
import { CampusMark, Chip, Label, Sheet, Mono } from './ui'
import { DemoClockButton, DemoClockSheet } from './DemoClock'
import { Palette } from './Palette'
import { HoldWatcher } from '@/features/rooms/parts'

interface NavDef { to: string; label: string; icon: typeof Home; roles?: Role[]; end?: boolean }
const NAV: NavDef[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/rooms', label: 'Rooms', icon: DoorOpen },
  { to: '/timetable', label: 'Timetable', icon: CalendarClock, roles: ['student', 'faculty', 'club_lead', 'admin'] },
  { to: '/attendance', label: 'Attendance', icon: ClipboardCheck, roles: ['student'] },
  { to: '/facilities', label: 'Facilities', icon: Wrench },
  { to: '/events', label: 'Events', icon: CalendarDays },
  { to: '/dashboard/lofo', label: 'LOFO', icon: PackageSearch },
  { to: '/map', label: 'Map', icon: MapIcon },
  { to: '/admin', label: 'Admin', icon: ShieldCheck, roles: ['admin'] },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function RoleSwitcher({ compact }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const { users, setUser } = useCampus()
  const me = useMe()
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-2 rounded-md border border-ink bg-ink px-2 py-1 text-left text-paper dark-surface" aria-label={`Signed in as ${me.fullName}, ${ROLE_LABEL[me.role]}. Switch demo persona`}>
        <span className="grid size-8 place-items-center rounded-sm bg-lime font-display text-sm font-bold text-ink">{me.fullName.replace('Prof. ', '')[0]}</span>
        {!compact && <span className="hidden min-w-0 sm:block"><span className="block max-w-32 truncate text-xs font-medium leading-tight">{me.fullName}</span><span className="block font-mono text-[10px] uppercase tracking-wider text-lime">{ROLE_LABEL[me.role]}</span></span>}
        <ChevronDown size={14} className="text-paper/60" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Demo role switcher">
        <p className="mb-3 text-sm text-ink-3">No passwords. Switching persona instantly changes navigation, dashboard and permitted actions. Roles are a UX demo, not a security boundary.</p>
        <ul className="flex flex-col gap-2">
          {users.map((u) => (
            <li key={u.id}>
              <button onClick={() => { setUser(u.id); setOpen(false) }} aria-pressed={u.id === me.id}
                className={cn('flex min-h-14 w-full items-center gap-3 rounded-md border px-3 text-left', u.id === me.id ? 'border-ink bg-lime' : 'border-line bg-white/60 hover:border-ink')}>
                <span className="grid size-9 place-items-center rounded-sm bg-ink font-display font-bold text-lime">{u.fullName.replace('Prof. ', '')[0]}</span>
                <span className="flex-1"><span className="block text-sm font-semibold">{u.fullName}</span><span className="block text-xs text-ink-3">{ROLE_LABEL[u.role]} · <Mono>{u.rollOrStaffId}</Mono>{u.synthetic ? ' · synthetic demo' : ''}</span></span>
                {u.id === me.id && <Check size={18} />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}

function Notifications() {
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const me = useMe()
  const now = useNow(30000)
  const { notifications, readNotifs, markRead, markAllRead } = useCampus()
  const mine = useMemo(() => notifications.filter((n) => n.audience === 'all' || n.audience === me.role || n.audience === me.id).sort((a, b) => b.at - a.at), [notifications, me])
  const unread = mine.filter((n) => !readNotifs.includes(n.id)).length
  return (
    <>
      <button onClick={() => setOpen(true)} className="relative grid size-11 place-items-center rounded-md border border-line bg-white/60 hover:border-ink" aria-label={`Notifications, ${unread} unread`}>
        <Bell size={18} />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-bad px-1 font-mono text-[10px] font-semibold text-white">{unread}</span>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Notifications">
        <div className="mb-3 flex justify-end"><button onClick={markAllRead} className="min-h-9 text-sm font-medium underline underline-offset-4">Mark all read</button></div>
        {mine.length === 0 ? <p className="py-8 text-center text-sm text-mute">You're all caught up.</p> : (
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {mine.map((n) => (
              <li key={n.id}>
                <button onClick={() => { markRead(n.id); setOpen(false); nav(n.link) }} className="flex min-h-14 w-full items-start gap-3 py-3 text-left hover:bg-paper-2">
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', readNotifs.includes(n.id) ? 'bg-line' : 'bg-bad')} />
                  <span className="flex-1"><span className="block text-sm font-medium">{n.title}</span><span className="block text-xs text-mute">{n.body}</span></span>
                  <Mono className="text-[11px] text-mute">{rel(n.at, now)}</Mono>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  )
}

function ThemeToggle() {
  const theme = useCampus((s) => s.prefs.theme)
  const setTheme = useCampus((s) => s.setTheme)
  const isDark = theme === 'dark' || (theme === 'system' && typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className="grid size-11 place-items-center rounded-md border border-line bg-white/60 hover:border-ink"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}

export default function Shell(): ReactNode {
  const me = useMe()
  const currentUserId = useCampus((s) => s.currentUserId)
  const loc = useLocation()
  const online = useOnline()
  const [pal, setPal] = useState(false)
  const [more, setMore] = useState(false)
  const [clock, setClock] = useState(false)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal((v) => !v) } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  useEffect(() => { window.scrollTo(0, 0); setMore(false) }, [loc.pathname])
  if (!currentUserId) return <Navigate to="/welcome" replace state={{ from: loc.pathname + loc.search }} />

  const items = NAV.filter((n) => !n.roles || n.roles.includes(me.role))
  const primary = items.filter((n) => n.to !== '/settings' && n.to !== '/map' && n.to !== '/admin').slice(0, 5)
  const rest = items.filter((n) => !primary.includes(n))

  return (
    <div className="min-h-dvh lg:pl-[76px]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded focus:bg-lime focus:px-3 focus:py-2">Skip to content</a>
      {/* Desktop rail */}
      <aside className="dark-surface fixed inset-y-0 left-0 z-40 hidden w-[76px] flex-col items-center border-r border-ink bg-ink py-4 lg:flex">
        <NavLink to="/" aria-label="CampusOS home" className="mb-6"><CampusMark dark size={36} /></NavLink>
        <nav aria-label="Primary" className="flex flex-1 flex-col gap-1">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('group flex w-14 flex-col items-center gap-1 rounded-md py-2.5 text-[10px] font-medium uppercase tracking-wider transition-colors', isActive ? 'bg-lime text-ink' : 'text-paper/65 hover:bg-ink-3 hover:text-paper')}>
              <n.icon size={19} strokeWidth={1.8} />{n.label}
            </NavLink>
          ))}
        </nav>
        <Mono className="[writing-mode:vertical-rl] rotate-180 text-[10px] uppercase tracking-[0.2em] text-paper/35">Field Guide v1</Mono>
      </aside>

      {/* Top command bar */}
      <div className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-1.5 px-2.5 sm:gap-2 sm:px-6">
          <NavLink to="/" className="flex shrink-0 items-center gap-2 lg:hidden" aria-label="CampusOS home"><CampusMark size={30} /></NavLink>
          <div className="hidden lg:block"><p className="font-display text-lg font-bold leading-none">CampusOS</p><Label className="mt-1 text-[10px]">Demo campus · schematic</Label></div>
          <button onClick={() => setPal(true)} className="mx-1 flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-white/60 px-2.5 text-left text-sm text-mute hover:border-ink sm:mx-2 sm:max-w-md sm:px-3" aria-label="Open search (Ctrl K)">
            <Search size={16} className="shrink-0" /><span className="flex-1 truncate">Search rooms, tickets, events</span><kbd className="hidden rounded border border-line px-1.5 font-mono text-[10px] sm:block">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <DemoClockButton />
            <ThemeToggle />
            <Notifications />
            <RoleSwitcher />
          </div>
        </div>
        {!online && <div className="flex items-center justify-center gap-2 bg-warn-bg py-1.5 text-xs font-medium text-[#8a5a00]"><WifiOff size={14} />You are offline. CampusOS runs from local storage, so everything still works.</div>}
      </div>

      <main id="main" className="mx-auto max-w-[1320px] px-3 pb-28 pt-6 sm:px-6 lg:pb-12">
        <Outlet />
      </main>

      {/* Mobile bottom navigation */}
      <nav aria-label="Primary mobile" className="dark-surface fixed inset-x-0 bottom-0 z-40 border-t border-ink bg-ink pb-safe lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {primary.map((n) => (
            <li key={n.to} className="flex-1">
              <NavLink to={n.to} end={n.end} className={({ isActive }) => cn('flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium', isActive ? 'text-lime' : 'text-paper/65')}>
                {({ isActive }) => (<><n.icon size={20} strokeWidth={isActive ? 2.2 : 1.7} />{n.label}<span className={cn('h-0.5 w-5 rounded-full', isActive ? 'bg-lime' : 'bg-transparent')} /></>)}
              </NavLink>
            </li>
          ))}
          <li className="flex-1"><button onClick={() => setMore(true)} className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-paper/65"><Menu size={20} />More<span className="h-0.5" /></button></li>
        </ul>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="More">
        <ul className="grid grid-cols-2 gap-2">
          {rest.map((n) => (
            <li key={n.to}><NavLink to={n.to} className="flex min-h-14 items-center gap-3 rounded-md border border-line bg-white/60 px-3 text-sm font-medium"><n.icon size={18} />{n.label}</NavLink></li>
          ))}
          <li><button onClick={() => { setMore(false); setClock(true) }} className="flex min-h-14 w-full items-center gap-3 rounded-md border border-line bg-white/60 px-3 text-sm font-medium"><Clock size={18} />Demo clock</button></li>
        </ul>
        <div className="mt-4"><Chip tone="info">Signed in as {ROLE_LABEL[me.role]}</Chip></div>
      </Sheet>
      <DemoClockSheet open={clock} onClose={() => setClock(false)} />
      <Palette open={pal} onClose={() => setPal(false)} />
      <HoldWatcher />
    </div>
  )
}
