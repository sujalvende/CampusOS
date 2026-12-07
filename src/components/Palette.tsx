import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Search, DoorOpen, CalendarClock, Wrench, CalendarDays, Navigation, Zap, ClipboardCheck, PackageSearch } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe } from '@/lib/hooks'
import { cn } from '@/lib/util'
import { Mono } from './ui'

interface Item { id: string; group: string; label: string; sub: string; to: string; icon: typeof Search }

export function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const me = useMe()
  const { rooms, slots, notices, tickets } = useCampus()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => input.current?.focus(), 20) } }, [open])
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [
      { id: 'q1', group: 'Actions', label: 'Find an empty room now', sub: 'Live Rooms', to: '/rooms', icon: Zap },
      { id: 'q2', group: 'Actions', label: 'Report a maintenance issue', sub: 'Facilities', to: '/facilities/report', icon: Wrench },
      { id: 'q3', group: 'Actions', label: 'Scan a room QR code', sub: 'Facilities', to: '/facilities/scan', icon: Wrench },
      { id: 'q4', group: 'Actions', label: 'Navigate to B-105', sub: 'Campus Map', to: '/map?to=N_B_105', icon: Navigation },
      { id: 'q7', group: 'Actions', label: 'Open LOFO Lost & Found', sub: 'Report or claim items', to: '/dashboard/lofo', icon: PackageSearch },
      ...(me.role === 'student' ? [{ id: 'q6', group: 'Actions', label: 'View attendance summary', sub: 'Attendance', to: '/attendance', icon: ClipboardCheck }] : []),
      { id: 'q5', group: 'Actions', label: 'Open settings and backups', sub: 'Settings', to: '/settings', icon: Zap },
      ...rooms.map((r) => ({ id: r.id, group: 'Rooms', label: r.number, sub: `${r.building} · Floor ${r.floor} · ${r.capacity} seats`, to: `/rooms?q=${encodeURIComponent(r.number)}`, icon: DoorOpen })),
      ...[...new Map(slots.map((s) => [s.courseCode, s])).values()].map((s) => ({ id: s.id, group: 'Courses', label: `${s.courseCode} ${s.courseName}`, sub: `Section ${s.section}`, to: '/timetable', icon: CalendarClock })),
      ...notices.filter((n) => n.approval === 'approved').map((n) => ({ id: n.id, group: n.kind === 'event' ? 'Events' : 'Notices', label: n.title, sub: n.category, to: `/events/${n.id}`, icon: CalendarDays })),
      ...tickets.map((t) => ({ id: t.id, group: 'Tickets', label: t.code, sub: t.description.slice(0, 60), to: `/facilities/ticket/${t.id}`, icon: Wrench })),
    ]
    const s = q.trim().toLowerCase()
    return (s ? out.filter((x) => `${x.label} ${x.sub} ${x.group}`.toLowerCase().includes(s)) : out.slice(0, 9)).slice(0, 12)
  }, [q, rooms, slots, notices, tickets, me.role])
  if (!open) return null
  const go = (it: Item) => { onClose(); nav(it.to) }
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center px-3 pt-[10vh] sm:pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="absolute inset-0 bg-ink/55" onClick={onClose} aria-hidden />
      <div className="enter relative w-full max-w-xl overflow-hidden rounded-lg border border-ink bg-paper shadow-2xl"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(items.length - 1, x + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)) }
          if (e.key === 'Enter' && items[i]) go(items[i])
        }}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="text-mute" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0) }} placeholder="Search rooms, courses, events, tickets, actions" aria-label="Search" className="min-h-14 flex-1 bg-transparent text-base outline-none" />
          <kbd className="hidden rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-mute sm:block">ESC</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-mute">Nothing matches "{q}".</li>}
          {items.map((it, idx) => (
            <li key={it.group + it.id} role="option" aria-selected={idx === i}>
              <button onMouseEnter={() => setI(idx)} onClick={() => go(it)} className={cn('flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left', idx === i ? 'bg-ink text-paper' : 'hover:bg-paper-2')}>
                <it.icon size={17} className={idx === i ? 'text-lime' : 'text-mute'} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{it.label}</span><span className={cn('block truncate text-xs', idx === i ? 'text-paper/60' : 'text-mute')}>{it.sub}</span></span>
                <Mono className={cn('text-[10px] uppercase', idx === i ? 'text-lime' : 'text-mute')}>{it.group}</Mono>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  )
}
