import { Link } from 'react-router-dom'
import { ArrowUpRight, DoorOpen, Wrench, ScanLine, Navigation, CalendarDays, Clock, Pin, PackageSearch } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useTitle } from '@/lib/hooks'
import { ROLE_LABEL } from '@/types'
import { fmtDate, fmtHM, fmtTime, hmToMin, dow, rel, startOfDay, MIN } from '@/lib/time'
import { roomState } from '@/services/rooms'
import { allocated } from '@/services/events'
import { slaState } from '@/services/tickets'
import { cn } from '@/lib/util'
import { Chip, Label, Meter, Mono, Panel, STATUS_STYLE } from '@/components/ui'
import { ActiveHold } from '@/features/rooms/parts'
import { RoomChanged, slotPhase, timeRange } from '@/features/timetable/parts'
import { SlaBadge } from '@/features/maintenance/parts'
import { CatChip } from '@/features/events/parts'

export default function Dashboard() {
  useTitle('Home')
  const me = useMe()
  const now = useNow()
  const data = useCampus()
  const { slots, rooms, tickets, notices, activity, users, saved, recent, rsvps, attendance } = data
  const hour = new Date(now).getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const first = me.fullName.replace('Prof. ', '').split(' ')[0]
  const room = (id: string) => rooms.find((r) => r.id === id)

  const mySlots = slots.filter((s) => s.dayOfWeek === dow(now) && (me.role === 'student' ? s.enrolledIds.includes(me.id) : me.role === 'faculty' ? s.facultyId === me.id : false)).sort((a, b) => hmToMin(a.startTime) - hmToMin(b.startTime))
  const next = mySlots.find((s) => slotPhase(s, now) !== 'done')
  const open = tickets.filter((t) => t.status !== 'resolved')
  const myOpen = open.filter((t) => t.reporterId === me.id)
  const queue = [...open].sort((a, b) => a.slaDeadline - b.slaDeadline)
  const pending = notices.filter((n) => n.approval === 'pending')
  const counts = rooms.map((r) => roomState(data, r, now, now + MIN))
  const avail = counts.filter((c) => c.status === 'available').length
  const myEvents = notices.filter((n) => n.kind === 'event' && n.authorId === me.id)
  const upcoming = notices.filter((n) => n.kind === 'event' && n.approval === 'approved' && (n.end ?? 0) > now).sort((a, b) => (a.start ?? 0) - (b.start ?? 0)).slice(0, 3)
  const important = notices.filter((n) => n.kind === 'notice' && n.approval === 'approved').sort((a, b) => Number(b.category === 'urgent') - Number(a.category === 'urgent') || b.createdAt - a.createdAt).slice(0, 3)
  const myPasses = rsvps.filter((r) => r.userId === me.id && r.status === 'confirmed')
  const myAtt = attendance.filter((a) => a.studentId === me.id)
  const attAttended = myAtt.filter((a) => a.status === 'present' || a.status === 'excused').length
  const attPct = myAtt.length ? Math.round((attAttended / myAtt.length) * 1000) / 10 : 0

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <Label>{fmtDate(now)} · <Mono>{fmtTime(now)}</Mono> · {ROLE_LABEL[me.role]}</Label>
          <h1 className="mt-1 text-3xl font-bold leading-none sm:text-5xl">{greet}, {first}.</h1>
        </div>
        <Chip tone="info">Demo campus</Chip>
      </header>

      <ActiveHold />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* HERO */}
        <section className="dark-surface relative overflow-hidden rounded-md border border-ink bg-ink p-5 text-paper lg:col-span-7 lg:row-span-1">
          <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.07]" aria-hidden />
          <div className="relative">
            {(me.role === 'student' || me.role === 'faculty') && (next ? (() => {
              const ph = slotPhase(next, now)
              const r = room(next.roomId)
              const s0 = startOfDay(now) + hmToMin(next.startTime) * MIN
              const s1 = startOfDay(now) + hmToMin(next.endTime) * MIN
              if (!r) return null
              return (
                <>
                  <Label className="text-lime">{ph === 'ongoing' ? 'Happening now' : 'Next class'}</Label>
                  <h2 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">{next.courseCode}<br /><span className="text-paper/80">{next.courseName}</span></h2>
                  <p className="mt-2 text-sm text-paper/70"><Mono>{timeRange(next)}</Mono> · {next.section} · {next.facultyName ?? users.find((u) => u.id === next.facultyId)?.fullName}</p>
                  <div className="mt-5 flex items-end justify-between gap-4 border-t border-ink-3 pt-4">
                    <div><Label className="text-paper/50">Room</Label><p className="font-mono text-4xl font-semibold leading-none text-lime sm:text-5xl">{r.number}</p><p className="mt-1 text-xs text-paper/60">{r.building} · Floor {r.floor}</p></div>
                    <div className="flex-1 text-right">{ph === 'ongoing' ? <><Mono className="text-sm">{Math.max(0, Math.round((s1 - now) / MIN))} min left</Mono><div className="mt-2"><Meter value={(now - s0) / (s1 - s0)} tone="ok" /></div></> : <Mono className="text-sm">Starts in {Math.max(0, Math.round((s0 - now) / MIN))} min</Mono>}</div>
                  </div>
                  {next.status === 'relocated' && room(next.originalRoomId) && <div className="mt-4 text-ink"><RoomChanged slot={next} from={room(next.originalRoomId)!} to={r} compact /></div>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link to={`/map?to=${r.node}`} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-lime bg-lime px-4 text-sm font-medium text-ink"><Navigation size={15} />Navigate</Link>
                    <Link to="/timetable" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-paper/30 px-4 text-sm font-medium">{me.role === 'faculty' ? 'Relocate or view' : 'Full timetable'}<ArrowUpRight size={15} /></Link>
                  </div>
                </>
              )
            })() : (
              <><Label className="text-lime">Today</Label><h2 className="mt-2 font-display text-3xl font-bold">No more classes today.</h2><p className="mt-2 max-w-md text-sm text-paper/70">Use the gap: find a quiet room for self-study, or catch up on events.</p><Link to="/rooms" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md bg-lime px-4 text-sm font-medium text-ink"><DoorOpen size={16} />Find an empty room</Link></>
            ))}

            {me.role === 'maintenance' && (() => {
              const t = queue[0]
              return t ? (
                <>
                  <Label className="text-lime">Most urgent by SLA</Label>
                  <h2 className="mt-2 font-mono text-4xl font-semibold">{t.code}</h2>
                  <p className="mt-1 text-sm text-paper/75">{t.description}</p>
                  <div className="mt-5 flex items-end justify-between border-t border-ink-3 pt-4"><div><Label className="text-paper/50">Room</Label><p className="font-mono text-4xl font-semibold text-lime">{room(t.roomId)?.number}</p></div><div className="text-right text-paper"><SlaBadge t={t} big /></div></div>
                  <Link to={`/facilities/ticket/${t.id}`} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-lime px-4 text-sm font-medium text-ink">Open ticket<ArrowUpRight size={15} /></Link>
                </>
              ) : <><Label className="text-lime">Queue</Label><h2 className="mt-2 font-display text-3xl font-bold">All clear.</h2><p className="text-sm text-paper/70">No open tickets right now.</p></>
            })()}

            {me.role === 'club_lead' && (() => {
              const e = myEvents.find((x) => x.approval === 'approved') ?? myEvents[0]
              return e ? (
                <>
                  <Label className="text-lime">Your event</Label>
                  <h2 className="mt-2 font-display text-3xl font-bold leading-tight">{e.title}</h2>
                  <p className="mt-1 text-sm text-paper/70">{e.start ? fmtDate(e.start) : ''} · status <b>{e.approval}</b></p>
                  <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-md bg-ink-3 text-paper"><div className="bg-ink-2 p-3"><Label className="text-lime">Seats allocated</Label><p className="font-display text-3xl font-bold">{allocated(data, e)}<span className="text-sm text-paper/60"> / {e.maxCapacity}</span></p></div><div className="bg-ink-2 p-3"><Label className="text-lime">Waitlist</Label><p className="font-display text-3xl font-bold">{rsvps.filter((r) => r.eventId === e.id && r.status === 'waitlisted').length}</p></div></div>
                  <Link to={`/events/${e.id}`} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-lime px-4 text-sm font-medium text-ink">Attendee list<ArrowUpRight size={15} /></Link>
                </>
              ) : <><h2 className="font-display text-3xl font-bold">Host something.</h2><Link to="/events" className="mt-4 inline-flex min-h-11 items-center rounded-md bg-lime px-4 text-sm font-medium text-ink">Create an event</Link></>
            })()}

            {me.role === 'admin' && (
              <>
                <Label className="text-lime">Operations overview</Label>
                <h2 className="mt-2 font-display text-3xl font-bold">{pending.length} item{pending.length === 1 ? '' : 's'} awaiting approval</h2>
                <div className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-md bg-ink-3">
                  {[{ l: 'Rooms free', v: `${avail}/${rooms.length}` }, { l: 'Open tickets', v: open.length }, { l: 'Overdue', v: open.filter((t) => slaState(t, now).state === 'overdue').length }].map((x) => <div key={x.l} className="bg-ink-2 p-3"><Label className="text-lime">{x.l}</Label><p className="font-display text-3xl font-bold">{x.v}</p></div>)}
                </div>
                <Link to="/admin" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-lime px-4 text-sm font-medium text-ink">Open admin<ArrowUpRight size={15} /></Link>
              </>
            )}
          </div>
        </section>

        {/* ACTIONS */}
        <nav aria-label="Quick actions" className="flex flex-col overflow-hidden rounded-md border border-ink bg-white/60 lg:col-span-5">
          {[
            { to: '/rooms', i: DoorOpen, t: 'Find an empty room now', s: `${avail} of ${rooms.length} free right now` },
            { to: '/facilities/report', i: Wrench, t: 'Report an issue', s: 'Four-hour SLA, photo optional' },
            { to: '/facilities/scan', i: ScanLine, t: 'Scan a room QR', s: 'Or type the room code' },
            { to: '/dashboard/lofo', i: PackageSearch, t: 'LOFO Lost & Found', s: 'Report missing items or claim found' },
            { to: '/map', i: Navigation, t: 'Navigate on campus', s: 'A Lobby to B-105 · 80 m' },
          ].map((a) => (
            <Link key={a.to} to={a.to} className="group flex min-h-[72px] flex-1 items-center gap-4 border-b border-ink px-4 transition-colors last:border-b-0 hover:bg-lime">
              <a.i size={22} strokeWidth={1.7} /><span className="flex-1"><span className="block font-display text-base font-semibold">{a.t}</span><span className="block text-xs text-mute group-hover:text-ink">{a.s}</span></span><ArrowUpRight size={18} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          ))}
        </nav>

        {/* SCHEDULE */}
        <Panel className="lg:col-span-5" label="Today" title={me.role === 'student' || me.role === 'faculty' ? 'My timetable' : 'Room pulse'} action={<Link to={me.role === 'student' || me.role === 'faculty' ? '/timetable' : '/rooms'} className="text-sm underline underline-offset-4">Open</Link>}>
          {me.role === 'student' || me.role === 'faculty' ? (mySlots.length === 0 ? <p className="text-sm text-mute">No classes today.</p> : (
            <ol className="flex flex-col">{mySlots.map((s) => { const ph = slotPhase(s, now); return (
              <li key={s.id} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-3 last:border-b-0', ph === 'done' && 'opacity-50')}>
                <Mono className="shrink-0 whitespace-nowrap text-xs">{fmtHM(s.startTime)}-{fmtHM(s.endTime)}</Mono>
                <span className="min-w-0 flex-1 text-sm font-medium">{s.courseCode} <span className="font-normal text-mute">{s.courseName}</span></span>
                {ph === 'ongoing' && <Chip tone="lime">Live</Chip>}
                <Chip tone={s.status === 'relocated' ? 'warn' : 'ink'}>{room(s.roomId)?.number}</Chip>
              </li>) })}</ol>
          )) : (
            <ul className="flex flex-col gap-2">{rooms.slice(0, 5).map((r) => { const st = roomState(data, r, now, now + MIN); return <li key={r.id} className="flex items-center gap-3 text-sm"><span className={cn('size-2.5 rounded-full', STATUS_STYLE[st.status].dot)} /><Mono className="w-28 truncate font-semibold">{r.number}</Mono><span className="flex-1 text-xs text-mute">{STATUS_STYLE[st.status].label}{st.freeAt ? ` until ${fmtTime(st.freeAt)}` : ''}</span></li> })}</ul>
          )}
        </Panel>

        <Panel className="lg:col-span-4" label="Live" title="Campus rooms" action={<Link to="/rooms" className="text-sm underline underline-offset-4">All rooms</Link>}>
          <div className="flex h-3 overflow-hidden rounded-sm border border-ink" aria-hidden>{counts.map((c, i) => <div key={i} className={cn('flex-1 border-r border-paper last:border-r-0', STATUS_STYLE[c.status].dot)} />)}</div>
          <ul className="mt-3 flex max-h-60 flex-col gap-2 overflow-y-auto pr-1">
            {rooms.map((r, i) => <li key={r.id} className="flex items-center gap-2 text-sm"><span className={cn('size-2 shrink-0 rounded-full', STATUS_STYLE[counts[i].status].dot)} /><Mono className="flex-1 truncate">{r.number}</Mono><span className="shrink-0 text-xs text-mute">{STATUS_STYLE[counts[i].status].label}</span></li>)}
          </ul>
        </Panel>

        <Panel className="lg:col-span-3" label="Tickets" title={me.role === 'maintenance' || me.role === 'admin' ? 'SLA queue' : 'My open reports'} action={<Link to="/facilities" className="text-sm underline underline-offset-4">Board</Link>}>
          {(me.role === 'maintenance' || me.role === 'admin' ? queue : myOpen).slice(0, 4).length === 0 ? <p className="text-sm text-mute">Nothing open.</p> : (
            <ul className="flex flex-col gap-2">{(me.role === 'maintenance' || me.role === 'admin' ? queue : myOpen).slice(0, 4).map((t) => <li key={t.id}><Link to={`/facilities/ticket/${t.id}`} className="flex min-h-11 items-center gap-2 text-sm hover:underline"><Mono className="font-semibold">{t.code}</Mono><span className="flex-1 truncate text-xs text-mute">{room(t.roomId)?.number}</span><SlaBadge t={t} /></Link></li>)}</ul>
          )}
        </Panel>

        <Panel className="lg:col-span-5" label="Notices" title="Important" action={<Link to="/events" className="text-sm underline underline-offset-4">All</Link>}>
          <ul className="flex flex-col divide-y divide-line">{important.map((n) => <li key={n.id}><Link to={`/events/${n.id}`} className="block py-2.5 hover:underline"><CatChip c={n.category} /><p className="mt-1 text-sm font-medium">{n.title}</p></Link></li>)}</ul>
        </Panel>

        <Panel className="lg:col-span-4" label="Coming up" title="Events" action={<Link to="/events" className="text-sm underline underline-offset-4">All</Link>}>
          <ul className="flex flex-col gap-3">{upcoming.map((n) => <li key={n.id}><Link to={`/events/${n.id}`} className="flex gap-3 hover:underline"><CalendarDays size={18} className="mt-0.5 shrink-0" /><span className="text-sm"><b className="font-medium">{n.title}</b><span className="block text-xs text-mute">{fmtDate(n.start!)} · {n.maxCapacity - allocated(data, n)} seats left</span></span></Link></li>)}</ul>
          {myPasses.length > 0 && <p className="mt-3 border-t border-line pt-3 text-xs text-mute">You hold {myPasses.length} entry pass{myPasses.length > 1 ? 'es' : ''}. <Link to="/events" className="underline">View</Link></p>}
        </Panel>

        <Panel className="lg:col-span-3" label="Stream" title="Activity">
          <ul className="flex flex-col gap-2.5">{activity.slice(0, 5).map((a) => <li key={a.id} className="text-xs"><span className="text-ink-3">{a.summary}</span> <Mono className="text-mute">{rel(a.at, now)}</Mono></li>)}</ul>
        </Panel>

        {me.role === 'student' && myAtt.length > 0 && (
          <Panel className="lg:col-span-12" label="Attendance" title="Total & class-wise summary" action={<Link to="/attendance" className="text-sm underline underline-offset-4">Full breakdown</Link>}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-48 flex-1">
                <div className="flex items-baseline gap-3">
                  <p className="font-display text-3xl font-bold">{attPct}%</p>
                  <Chip tone={attPct >= 75 ? 'ok' : attPct >= 70 ? 'warn' : 'bad'}>{attAttended}/{myAtt.length} classes</Chip>
                </div>
                <div className="mt-2 max-w-md"><Meter value={attPct / 100} tone={attPct >= 75 ? 'ok' : attPct >= 70 ? 'warn' : 'bad'} /></div>
              </div>
              <Link to="/attendance" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink bg-lime px-4 text-sm font-medium text-ink">View per-class attendance<ArrowUpRight size={15} /></Link>
            </div>
          </Panel>
        )}

        {(saved.rooms.length + saved.slots.length + saved.events.length + recent.length) > 0 && (
          <Panel className="lg:col-span-12" label="Shortcuts" title="Pinned and recently viewed">
            <div className="flex flex-wrap gap-2">
              {saved.rooms.map((id) => <Link key={id} to={`/rooms?q=${room(id)?.number}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-ink bg-lime px-3 text-sm"><Pin size={13} />{room(id)?.number}</Link>)}
              {saved.slots.map((id) => { const s = slots.find((x) => x.id === id); return s && <Link key={id} to="/timetable" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-ink bg-lime px-3 text-sm"><Pin size={13} />{s.courseCode}</Link> })}
              {saved.events.map((id) => { const n = notices.find((x) => x.id === id); return n && <Link key={id} to={`/events/${id}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-ink bg-lime px-3 text-sm"><Pin size={13} />{n.title}</Link> })}
              {recent.map((r) => <Link key={r.id} to={r.link} className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-line bg-white px-3 text-sm"><Clock size={13} />{r.label}</Link>)}
            </div>
          </Panel>
        )}
      </div>
    </div>
  )
}
