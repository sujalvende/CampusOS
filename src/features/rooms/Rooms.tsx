import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Presentation, PenLine, Users, Pin, Navigation, Wrench, Timer, Search, SlidersHorizontal } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useTitle } from '@/lib/hooks'
import { HOUR, MIN, fmtTime, startOfDay } from '@/lib/time'
import { roomState, activeHoldFor } from '@/services/rooms'
import { can, type Room, type RoomStatus } from '@/types'
import { toast } from '@/stores/toast'
import { cn } from '@/lib/util'
import { Button, EmptyState, Field, Input, Mono, PageHeader, Segmented, Select, StatusChip, STATUS_STYLE, Label, Chip } from '@/components/ui'
import { ActiveHold } from './parts'

type Mode = 'now' | 'hour' | 'window'

export default function Rooms() {
  useTitle('Live Rooms')
  const me = useMe()
  const now = useNow()
  const [sp] = useSearchParams()
  const data = useCampus()
  const { rooms, quickHold, reserveRoom, saved, toggleSaved } = data
  const [mode, setMode] = useState<Mode>('now')
  const [q, setQ] = useState(sp.get('q') ?? '')
  const [building, setBuilding] = useState('all')
  const [floor, setFloor] = useState('all')
  const [cap, setCap] = useState(0)
  const [proj, setProj] = useState(false)
  const [wb, setWb] = useState(false)
  const [status, setStatus] = useState<'available' | 'all' | RoomStatus>('available')
  const [pinned, setPinned] = useState(false)
  const [wStart, setWStart] = useState('12:00')
  const [wDur, setWDur] = useState(60)
  const [showFilters, setShowFilters] = useState(false)

  const [from, until] = useMemo(() => {
    if (mode === 'now') return [now, now + MIN]
    if (mode === 'hour') return [now, now + HOUR]
    const [h, m] = wStart.split(':').map(Number)
    const safeH = Number.isFinite(h) ? h : 12
    const safeM = Number.isFinite(m) ? m : 0
    const s = startOfDay(now) + (safeH * 60 + safeM) * MIN
    return [s, s + wDur * MIN]
  }, [mode, now, wStart, wDur])

  const rows = useMemo(() => {
    return rooms
      .filter((r) => (building === 'all' || r.building === building) && (floor === 'all' || r.floor === Number(floor)) && r.capacity >= cap && (!proj || r.hasProjector) && (!wb || r.hasWhiteboard) && (!pinned || saved.rooms.includes(r.id)) && (!q || `${r.number} ${r.building}`.toLowerCase().includes(q.toLowerCase())))
      .map((r) => ({ r, st: roomState(data, r, from, until), hold: roomState(data, r, now, now + HOUR), nowSt: roomState(data, r, now, now + MIN) }))
      .filter((x) => status === 'all' || x.st.status === status)
  }, [rooms, building, floor, cap, proj, wb, pinned, q, status, data, from, until, now, saved.rooms])

  const buildings = [...new Set(rooms.map((r) => r.building))]
  const floors = [...new Set(rooms.map((r) => r.floor))].sort()
  const holdCan = can(me.role, 'quickHold')
  const myHold = activeHoldFor(data, me.id, now)
  const counts = rooms.reduce<Record<RoomStatus, number>>((a, r) => { a[roomState(data, r, now, now + MIN).status]++; return a }, { available: 0, occupied: 0, reserved: 0, maintenance: 0 })

  const hold = (r: Room) => {
    const res = quickHold(r.id)
    if (res.ok) toast.success(`${r.number} held for 60 minutes. Countdown started.`)
    else toast.error(res.error)
  }

  const reserveWin = (r: Room) => {
    const res = reserveRoom(r.id, from, until, `Window reservation (${wDur} min)`)
    if (res.ok) toast.success(`${r.number} reserved for ${fmtTime(from)} - ${fmtTime(until)}.`)
    else toast.error(res.error)
  }

  return (
    <div>
      <PageHeader index="01" section="Live Rooms" title="Find a room, right now" sub="Availability is computed from class slots, approved bookings and maintenance, using real interval overlap, at the demo-clock time.">
        <Segmented<Mode> label="Search mode" value={mode} onChange={(m) => { setMode(m); setStatus('available') }} options={[{ value: 'now', label: 'Empty now' }, { value: 'hour', label: 'Free next 60 min' }, { value: 'window', label: 'Custom window' }]} />
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 overflow-hidden rounded-md border border-ink text-center sm:grid-cols-4" aria-label="Campus pulse">
        {(Object.keys(STATUS_STYLE) as RoomStatus[]).map((s, i) => (
          <button key={s} onClick={() => setStatus(s)} className={cn('flex min-h-16 flex-col items-center justify-center border-r border-ink py-2 [&:nth-child(2n)]:border-r-0 sm:[&:nth-child(2n)]:border-r sm:last:border-r-0', i < 2 && 'border-b sm:border-b-0', status === s ? 'bg-ink text-paper' : 'bg-white/50 hover:bg-paper-2')}>
            <span className="font-display text-2xl font-bold leading-none">{counts[s]}</span>
            <span className="mt-1 flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider"><span className={cn('size-1.5 rounded-full', STATUS_STYLE[s].dot)} />{STATUS_STYLE[s].label}</span>
          </button>
        ))}
      </div>

      {myHold && <div className="mb-5"><ActiveHold /></div>}

      <div className="mb-5 rounded-md border border-line bg-white/55 p-3">
        <div className="flex gap-2">
          <div className="relative flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><Input aria-label="Search rooms" className="pl-9" placeholder="Room code or building" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Button onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className="lg:hidden"><SlidersHorizontal size={16} />Filters</Button>
        </div>
        <div className={cn('mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6', showFilters ? 'grid' : 'hidden lg:grid')}>
          <Field label="Building">{(id) => <Select id={id} value={building} onChange={(e) => setBuilding(e.target.value)}><option value="all">All buildings</option>{buildings.map((b) => <option key={b}>{b}</option>)}</Select>}</Field>
          <Field label="Floor">{(id) => <Select id={id} value={floor} onChange={(e) => setFloor(e.target.value)}><option value="all">Any floor</option>{floors.map((f) => <option key={f} value={f}>Floor {f}</option>)}</Select>}</Field>
          <Field label="Min capacity">{(id) => <Select id={id} value={cap} onChange={(e) => setCap(Number(e.target.value))}>{[0, 40, 60, 100, 200].map((c) => <option key={c} value={c}>{c === 0 ? 'Any' : `${c}+ seats`}</option>)}</Select>}</Field>
          <Field label="Status">{(id) => <Select id={id} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="available">Available only</option><option value="all">All states</option><option value="occupied">Occupied</option><option value="reserved">Reserved</option><option value="maintenance">Maintenance</option></Select>}</Field>
          {mode === 'window' && <>
            <Field label="Window starts">{(id) => <Input id={id} type="time" value={wStart} onChange={(e) => setWStart(e.target.value)} />}</Field>
            <Field label="Duration">{(id) => <Select id={id} value={wDur} onChange={(e) => setWDur(Number(e.target.value))}>{[30, 60, 90, 120, 180].map((d) => <option key={d} value={d}>{d} min</option>)}</Select>}</Field>
          </>}
          <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
            {[{ l: 'Projector', v: proj, s: setProj }, { l: 'Whiteboard', v: wb, s: setWb }, { l: 'Pinned', v: pinned, s: setPinned }].map((t) => (
              <button key={t.l} aria-pressed={t.v} onClick={() => t.s(!t.v)} className={cn('min-h-11 rounded-md border px-3 text-sm font-medium', t.v ? 'border-ink bg-ink text-lime' : 'border-line bg-white hover:border-ink')}>{t.l}</button>
            ))}
          </div>
        </div>
      </div>

      <p className="mb-3 font-mono text-xs text-mute" aria-live="polite">{rows.length} room{rows.length === 1 ? '' : 's'} · window {fmtTime(from)} - {fmtTime(until)}</p>
      {rows.length === 0 ? (
        <EmptyState title="No rooms match" body="Nothing is free for that window with those filters. Try showing all states or shorten the window."><Button onClick={() => { setStatus('all'); setCap(0); setProj(false); setWb(false); setBuilding('all'); setFloor('all'); setQ(''); setPinned(false) }}>Clear filters</Button></EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ r, st, hold: h, nowSt }) => (
            <li key={r.id} className="enter flex flex-col overflow-hidden rounded-md border border-ink bg-white/70">
              <div className={cn('h-1.5', STATUS_STYLE[st.status].dot)} />
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Label>{r.building} · Floor {r.floor}</Label>
                    <h3 className="font-mono text-2xl font-semibold leading-tight tracking-tight">{r.number}</h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <StatusChip status={st.status} />
                    <button onClick={() => toggleSaved('rooms', r.id)} aria-pressed={saved.rooms.includes(r.id)} aria-label={`Pin ${r.number}`} className="grid size-11 place-items-center rounded-md hover:bg-paper-2"><Pin size={17} className={saved.rooms.includes(r.id) ? 'fill-ink' : ''} /></button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-ink-3">
                  <span className="inline-flex items-center gap-1"><Users size={14} />{r.capacity} seats</span>
                  <span className={cn('inline-flex items-center gap-1', !r.hasProjector && 'line-through opacity-50')}><Presentation size={14} />Projector</span>
                  <span className={cn('inline-flex items-center gap-1', !r.hasWhiteboard && 'line-through opacity-50')}><PenLine size={14} />Whiteboard</span>
                </div>
                <p className="min-h-10 text-sm text-ink-3">
                  {st.status === 'maintenance' && 'Out of service until the open maintenance issue is resolved.'}
                  {st.status === 'occupied' && <>In use: <b>{st.conflict?.label}</b>. Free from <Mono>{fmtTime(st.freeAt!)}</Mono>.</>}
                  {st.status === 'reserved' && <>Reserved: {st.conflict?.label}. Free from <Mono>{fmtTime(st.freeAt!)}</Mono>.</>}
                  {st.status === 'available' && (st.busyAt ? <>Free until <Mono>{fmtTime(st.busyAt)}</Mono> ({st.freeForMin} min).</> : 'Free for the rest of the day.')}
                </p>
                <div className="mt-auto flex flex-wrap gap-2">
                  {holdCan ? (
                    mode === 'window' ? (
                      <Button variant="primary" className="flex-1" disabled={st.status !== 'available'} title={st.status !== 'available' ? 'Room is not free during this window' : undefined} onClick={() => reserveWin(r)}>
                        <Timer size={16} />Reserve ({wDur} min)
                      </Button>
                    ) : (
                      <Button variant="primary" className="flex-1" disabled={nowSt.status !== 'available'} title={nowSt.status !== 'available' ? 'Holds start now, so the room must be free right now' : undefined} onClick={() => hold(r)}>
                        <Timer size={16} />Quick Hold 60 min
                      </Button>
                    )
                  ) : <p className="flex-1 self-center text-xs text-mute">Holds are not available for your role.</p>}
                  <Link to={`/map?to=${r.node}`} aria-label={`Navigate to ${r.number}`} className="grid size-11 place-items-center rounded-md border border-line hover:border-ink"><Navigation size={16} /></Link>
                  <Link to={`/facilities/report?building=${r.building.replace(' ', '_')}&room=${encodeURIComponent(r.number)}`} aria-label={`Report issue in ${r.number}`} className="grid size-11 place-items-center rounded-md border border-line hover:border-ink"><Wrench size={16} /></Link>
                </div>
                {h.status === 'available' ? null : st.status === 'available' && <Chip tone="warn">Only free {h.freeForMin} min. Hold needs 60.</Chip>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
