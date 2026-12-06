import { useNavigate, useLocation } from 'react-router-dom'
import { ArrowRight, DoorOpen, CalendarClock, Wrench, CalendarDays, Navigation } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { ROLE_LABEL, type Role } from '@/types'
import { CampusMark, Label, Mono, Chip } from '@/components/ui'
import { useTitle } from '@/lib/hooks'

const BLURB: Record<Role, string> = {
  student: 'Find a free room, hold it for an hour, follow a class that moved, RSVP and get a QR pass.',
  faculty: 'Relocate a class to a suitable room in two taps and watch students get the alert.',
  club_lead: 'Publish events, manage seats and waitlists, and review your attendee list.',
  maintenance: 'Work the SLA board: assign, update, add proof photos, resolve.',
  admin: 'Approve events, manage roles and rooms, and see every booking and ticket.',
}
const MODULES = [
  { i: DoorOpen, t: 'Live Rooms' }, { i: CalendarClock, t: 'Timetable' }, { i: Wrench, t: 'Facilities' }, { i: CalendarDays, t: 'Events' }, { i: Navigation, t: 'Wayfinding' },
]

export default function Welcome() {
  useTitle('Welcome')
  const { users, setUser, currentUserId } = useCampus()
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  return (
    <div className="grid-paper min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3"><CampusMark size={38} /><span className="font-display text-xl font-bold">CampusOS</span></div>
          <Chip tone="ink">Local demo</Chip>
        </div>
        <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <Label>Field Guide / 00 / Welcome</Label>
            <h1 className="mt-3 text-5xl font-bold leading-[0.95] sm:text-7xl">One campus.<br />Every room,<br /><span className="bg-lime px-2">ticket</span> and route.</h1>
            <p className="mt-6 max-w-lg text-base text-ink-3">CampusOS brings room availability, live timetables, QR maintenance, events and indoor wayfinding into a single operations console.</p>
            <ul className="mt-6 flex flex-wrap gap-2">{MODULES.map((m) => <li key={m.t} className="flex items-center gap-1.5 rounded-sm border border-ink bg-paper px-2.5 py-1.5 text-xs font-medium"><m.i size={14} />{m.t}</li>)}</ul>
            <div className="mt-8 max-w-lg border-l-2 border-ink pl-4 text-sm text-ink-3">
              <p className="font-semibold text-ink">This is a single-browser prototype.</p>
              <p>All data lives in this browser's localStorage. There are no accounts or passwords. Pick a demo persona to enter. You can switch persona any time, and reset or export everything from Settings.</p>
            </div>
          </div>
          <div>
            <Label className="mb-3">Enter as a demo persona</Label>
            <ul className="flex flex-col gap-2.5">
              {users.map((u) => (
                <li key={u.id}>
                  <button onClick={() => { setUser(u.id); nav(from, { replace: true }) }}
                    className="group flex min-h-20 w-full items-center gap-4 rounded-md border border-ink bg-paper p-4 text-left transition-all hover:-translate-y-0.5 hover:bg-lime hover:shadow-[4px_4px_0_#171C1F]">
                    <span className="grid size-12 shrink-0 place-items-center rounded-sm bg-ink font-display text-xl font-bold text-lime">{u.fullName.replace('Prof. ', '')[0]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2"><span className="font-display text-lg font-semibold">{u.fullName}</span>{u.synthetic && <Chip tone="info">synthetic</Chip>}</span>
                      <span className="block font-mono text-[11px] uppercase tracking-wider text-mute group-hover:text-ink">{ROLE_LABEL[u.role]} · <Mono>{u.rollOrStaffId}</Mono></span>
                      <span className="mt-1 block text-sm text-ink-3">{BLURB[u.role]}</span>
                    </span>
                    <ArrowRight className="shrink-0 transition-transform group-hover:translate-x-1" />
                  </button>
                </li>
              ))}
            </ul>
            {currentUserId && <button onClick={() => nav('/')} className="mt-3 min-h-11 text-sm underline underline-offset-4">Continue as current persona</button>}
          </div>
        </div>
      </div>
    </div>
  )
}
