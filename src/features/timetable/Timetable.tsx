import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pin, Navigation, Shuffle, Undo2, Users, MapPin, History } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useTitle } from '@/lib/hooks'
import { DAYS, dow, fmtDateTime, fmtHM, hmToMin, fmtTime } from '@/lib/time'
import { can, DIVISIONS, type Slot } from '@/types'
import { relocationCandidates } from '@/services/rooms'
import { toast } from '@/stores/toast'
import { cn } from '@/lib/util'
import { Button, Chip, EmptyState, Label, Mono, PageHeader, Segmented, Select, Sheet, Textarea, Field, Panel } from '@/components/ui'
import { RoomChanged, slotPhase, timeRange } from './parts'

const HOURS = [7, 8, 9, 10, 11, 12, 13]
const WEEK_DAYS = [1, 2, 3, 4, 5, 6] as const

export default function Timetable() {
  useTitle('Timetable')
  const me = useMe()
  const now = useNow()
  const { slots, rooms, users, saved, toggleSaved, activity } = useCampus()
  const [view, setView] = useState<'day' | 'week'>('day')
  const [day, setDay] = useState(() => { const d = dow(now); return d === 7 ? 1 : d })
  const [scope, setScope] = useState<'mine' | 'all'>(me.role === 'student' || me.role === 'faculty' ? 'mine' : 'all')
  const [division, setDivision] = useState<string>(me.role === 'student' ? 'SYIT B' : 'all')
  const [course, setCourse] = useState('all')
  const [open, setOpen] = useState<string | null>(null)
  const [reloc, setReloc] = useState<string | null>(null)

  const room = (id: string) => rooms.find((r) => r.id === id)
  const weekDiv = division === 'all' ? 'SYIT B' : division
  const visible = useMemo(() => slots.filter((s) => {
    const mine = me.role === 'student' ? s.enrolledIds.includes(me.id) : me.role === 'faculty' ? s.facultyId === me.id : true
    const divOk = scope === 'mine' ? true : view === 'week' ? s.section === weekDiv : (division === 'all' || s.section === division)
    return (scope === 'all' || mine) && divOk && (course === 'all' || s.courseCode === course)
  }).sort((a, b) => hmToMin(a.startTime) - hmToMin(b.startTime) || a.section.localeCompare(b.section)), [slots, me, scope, division, weekDiv, view, course])
  const courses = useMemo(() => [...new Set(slots.map((s) => s.courseCode))].sort(), [slots])
  const daySlots = visible.filter((s) => s.dayOfWeek === day)
  const relocated = slots.filter((s) => s.status === 'relocated' && (scope === 'all' || (me.role === 'student' ? s.enrolledIds.includes(me.id) : me.role === 'faculty' ? s.facultyId === me.id : true)))
  const sel = slots.find((s) => s.id === open)
  const showScope = me.role === 'student' || me.role === 'faculty'
  const showBreak = view === 'day' && daySlots.some((s) => hmToMin(s.startTime) < 570) && daySlots.some((s) => hmToMin(s.startTime) >= 600)
  const morningSlots = showBreak ? daySlots.filter((s) => hmToMin(s.startTime) < 570) : daySlots
  const afternoonSlots = showBreak ? daySlots.filter((s) => hmToMin(s.startTime) >= 600) : []

  return (
    <div>
      <PageHeader index="02" section="Timetable" title="Classes & room swaps" sub={me.role === 'faculty' ? 'Relocate a class to a suitable free room. Students are alerted instantly.' : 'Your classes, with live room changes.'}>
        <Segmented label="View" value={view} onChange={setView} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} />
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3">
        {relocated.map((s) => {
          const from = room(s.originalRoomId)
          const to = room(s.roomId)
          return from && to ? <RoomChanged key={s.id} slot={s} from={from} to={to} /> : null
        })}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {view === 'day' && (
          <div className="flex max-w-full overflow-x-auto no-scrollbar rounded-md border border-ink" role="tablist" aria-label="Day">
            {WEEK_DAYS.map((d) => (
              <button key={d} role="tab" aria-selected={day === d} onClick={() => setDay(d)} className={cn('min-h-11 min-w-12 shrink-0 border-r border-ink px-2.5 text-sm font-medium last:border-r-0', day === d ? 'bg-ink text-lime' : 'bg-white/50 hover:bg-paper-2')}>
                {DAYS[d]}{d === dow(now) && <span className="ml-1 inline-block size-1.5 rounded-full bg-lime-d align-middle" aria-label="today" />}
              </button>
            ))}
          </div>
        )}
        {scope === 'all' && (
          <div className="w-40 sm:w-44">
            <Select aria-label="Division" value={view === 'week' && division === 'all' ? weekDiv : division} onChange={(e) => setDivision(e.target.value)}>
              {view === 'day' && <option value="all">All divisions</option>}
              {DIVISIONS.map((div) => <option key={div} value={div}>{div}</option>)}
            </Select>
          </div>
        )}
        <div className="w-40 sm:w-44"><Select aria-label="Course" value={course} onChange={(e) => setCourse(e.target.value)}><option value="all">All subjects</option>{courses.map((c) => <option key={c}>{c}</option>)}</Select></div>
        {showScope && <Segmented label="Scope" value={scope} onChange={(sc) => { setScope(sc); if (sc === 'all' && division === 'all') setDivision('SYIT B') }} options={[{ value: 'mine', label: 'My classes' }, { value: 'all', label: 'All divisions' }]} />}
      </div>

      {view === 'day' ? (
        daySlots.length === 0 ? <EmptyState title={`No classes on ${DAYS[day]}`} body="Nothing scheduled with these filters. Try another day, division, or widen the scope." /> : (
          <ol className="relative flex flex-col gap-3 border-l-2 border-ink pl-4 sm:pl-6">
            {morningSlots.map((s) => {
              const ph = slotPhase(s, now)
              const r = room(s.roomId)
              const f = users.find((u) => u.id === s.facultyId)
              const fac = s.facultyName ?? f?.fullName
              return (
                <li key={s.id} className="relative">
                  <span className={cn('absolute -left-[23px] top-5 size-3 rounded-full border-2 border-ink sm:-left-[31px]', ph === 'ongoing' ? 'bg-lime blink' : 'bg-paper')} />
                  <button onClick={() => setOpen(s.id)} className={cn('flex w-full flex-col gap-2 rounded-md border bg-white/70 p-4 text-left transition-shadow hover:shadow-[4px_4px_0_#171C1F] sm:flex-row sm:items-center', s.status === 'relocated' ? 'border-warn border-2' : ph === 'ongoing' ? 'border-ink border-2' : 'border-line', ph === 'done' && 'opacity-60')}>
                    <Mono className="w-36 shrink-0 text-sm font-medium">{timeRange(s)}</Mono>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-lg font-semibold leading-tight">{s.courseCode} · {s.courseName}</span>
                      <span className="block text-sm text-mute">{s.section} · {fac}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      {s.slotKind && s.slotKind !== 'lecture' && <Chip tone="neutral">{s.slotKind}</Chip>}
                      {ph === 'ongoing' && <Chip tone="lime">Ongoing</Chip>}
                      {ph === 'upcoming' && <Chip tone="info">Upcoming</Chip>}
                      {s.status === 'relocated' && <Chip tone="warn">Relocated</Chip>}
                      <Chip tone="ink"><MapPin size={11} />{r?.number ?? s.roomId}</Chip>
                    </span>
                  </button>
                </li>
              )
            })}
            {showBreak && (
              <li className="relative">
                <span className="absolute -left-[23px] top-3 size-3 rounded-full border-2 border-warn bg-warn-bg sm:-left-[31px]" />
                <div className="flex items-center justify-between rounded-md border border-dashed border-warn bg-warn-bg/50 px-4 py-2 text-xs font-medium text-[#8a5a00]">
                  <Mono>{fmtHM('09:30')} - {fmtHM('10:00')}</Mono>
                  <span className="font-mono uppercase tracking-wider">Recess / Break</span>
                </div>
              </li>
            )}
            {afternoonSlots.map((s) => {
              const ph = slotPhase(s, now)
              const r = room(s.roomId)
              const f = users.find((u) => u.id === s.facultyId)
              const fac = s.facultyName ?? f?.fullName
              return (
                <li key={s.id} className="relative">
                  <span className={cn('absolute -left-[23px] top-5 size-3 rounded-full border-2 border-ink sm:-left-[31px]', ph === 'ongoing' ? 'bg-lime blink' : 'bg-paper')} />
                  <button onClick={() => setOpen(s.id)} className={cn('flex w-full flex-col gap-2 rounded-md border bg-white/70 p-4 text-left transition-shadow hover:shadow-[4px_4px_0_#171C1F] sm:flex-row sm:items-center', s.status === 'relocated' ? 'border-warn border-2' : ph === 'ongoing' ? 'border-ink border-2' : 'border-line', ph === 'done' && 'opacity-60')}>
                    <Mono className="w-36 shrink-0 text-sm font-medium">{timeRange(s)}</Mono>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-lg font-semibold leading-tight">{s.courseCode} · {s.courseName}</span>
                      <span className="block text-sm text-mute">{s.section} · {fac}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      {s.slotKind && s.slotKind !== 'lecture' && <Chip tone="neutral">{s.slotKind}</Chip>}
                      {ph === 'ongoing' && <Chip tone="lime">Ongoing</Chip>}
                      {ph === 'upcoming' && <Chip tone="info">Upcoming</Chip>}
                      {s.status === 'relocated' && <Chip tone="warn">Relocated</Chip>}
                      <Chip tone="ink"><MapPin size={11} />{r?.number ?? s.roomId}</Chip>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        )
      ) : (
        <div>
          <p className="mb-2 text-xs text-mute md:hidden">Scroll horizontally to view the full Mon–Sat timetable.</p>
          <div className="overflow-x-auto rounded-md border border-ink bg-white/60">
            <div className="grid min-w-[680px] grid-cols-[56px_repeat(6,1fr)]">
              <div className="border-b border-ink" />
              {WEEK_DAYS.map((d) => <div key={d} className={cn('border-b border-l border-ink py-2 text-center font-mono text-xs uppercase tracking-wider', d === dow(now) && 'bg-lime')}>{DAYS[d]}</div>)}
              <div className="relative">
                {HOURS.map((h) => <div key={h} className="h-14 border-b border-line pr-2 pt-1 text-right font-mono text-[10px] text-mute">{String(h).padStart(2, '0')}:00</div>)}
              </div>
              {WEEK_DAYS.map((d) => (
                <div key={d} className={cn('relative border-l border-line', d === dow(now) && 'bg-lime/10')}>
                  {HOURS.map((h) => <div key={h} className="h-14 border-b border-line" />)}
                  <div style={{ top: ((9.5 - 7) * 56), height: 28 }} className="pointer-events-none absolute inset-x-0 flex items-center justify-center bg-warn-bg/60 font-mono text-[9px] uppercase tracking-wider text-[#8a5a00]">Break</div>
                  {visible.filter((s) => s.dayOfWeek === d).map((s) => {
                    const top = ((hmToMin(s.startTime) - 7 * 60) / 60) * 56
                    const hgt = ((hmToMin(s.endTime) - hmToMin(s.startTime)) / 60) * 56
                    return (
                      <button key={s.id} onClick={() => setOpen(s.id)} style={{ top, height: hgt - 2 }} className={cn('absolute inset-x-1 overflow-hidden rounded-sm border p-1 text-left text-[11px] leading-tight hover:z-10 hover:shadow-md', s.status === 'relocated' ? 'border-warn bg-warn-bg' : s.slotKind === 'lab' ? 'border-ink bg-info-bg' : 'border-ink bg-lime/70')}>
                        <b className="block truncate font-mono">{s.courseCode}</b>
                        <span className="block truncate text-[10px]">{room(s.roomId)?.number ?? s.roomId}</span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {sel && <SlotSheet slot={sel} onClose={() => setOpen(null)} onReloc={() => { setReloc(sel.id); setOpen(null) }} />}
      {reloc && <RelocateSheet slotId={reloc} onClose={() => setReloc(null)} />}

      <Panel className="mt-8" label="Audit trail" title="Relocation history">
        {(() => {
          const h = activity.filter((a) => a.type === 'swap').slice(0, 6)
          return h.length === 0 ? <p className="text-sm text-mute">No class has been relocated yet.</p> : (
            <ul className="divide-y divide-line">{h.map((a) => <li key={a.id} className="flex flex-col gap-1 py-2.5 text-sm sm:flex-row sm:gap-4"><Mono className="shrink-0 text-xs text-mute">{fmtDateTime(a.at)}</Mono><span>{a.summary}</span></li>)}</ul>
          )
        })()}
      </Panel>
      <Labelless />
    </div>
  )
}
const Labelless = () => null
export { Label, History }

function SlotSheet({ slot, onClose, onReloc }: { slot: Slot; onClose: () => void; onReloc: () => void }) {
  const me = useMe()
  const { rooms, users, saved, toggleSaved, revertRelocation } = useCampus()
  const r = rooms.find((x) => x.id === slot.roomId)!
  const orig = rooms.find((x) => x.id === slot.originalRoomId)!
  const f = users.find((u) => u.id === slot.facultyId)
  const canSwap = can(me.role, 'swapRoom') && (me.role === 'admin' || slot.facultyId === me.id)
  return (
    <Sheet open onClose={onClose} title={`${slot.courseCode} · ${slot.courseName}`}>
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <div><Label>When</Label><dd className="font-medium">{DAYS[slot.dayOfWeek]} <Mono>{timeRange(slot)}</Mono></dd></div>
        <div><Label>Division</Label><dd className="font-medium">{slot.section} · <Users size={13} className="inline" /> {slot.students}</dd></div>
        <div><Label>Faculty</Label><dd className="font-medium">{slot.facultyName ?? f?.fullName}</dd></div>
        <div><Label>Room</Label><dd className="font-medium"><Mono>{r.number}</Mono> · {r.building}, Floor {r.floor}</dd></div>
        <div><Label>Needs</Label><dd>{slot.needsProjector ? 'Projector' : 'No special equipment'}</dd></div>
        <div><Label>Status</Label><dd><Chip tone={slot.status === 'relocated' ? 'warn' : 'info'}>{slot.status}</Chip></dd></div>
      </dl>
      {slot.status === 'relocated' && <div className="mt-4"><RoomChanged slot={slot} from={orig} to={r} compact /></div>}
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to={`/map?to=${r.node}`} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink bg-lime px-4 text-sm font-medium"><Navigation size={15} />Navigate to {r.number}</Link>
        <Button onClick={() => toggleSaved('slots', slot.id)} aria-pressed={saved.slots.includes(slot.id)}><Pin size={15} className={saved.slots.includes(slot.id) ? 'fill-ink' : ''} />{saved.slots.includes(slot.id) ? 'Pinned' : 'Pin class'}</Button>
        {canSwap && <Button variant="dark" onClick={onReloc}><Shuffle size={15} />Relocate class</Button>}
        {canSwap && slot.status === 'relocated' && <Button onClick={() => { const x = revertRelocation(slot.id); x.ok ? toast.success(`${slot.courseCode} moved back to ${orig.number}.`) : toast.error(x.error) }}><Undo2 size={15} />Revert</Button>}
      </div>
      {!canSwap && <p className="mt-3 text-xs text-mute">{me.role === 'faculty' ? 'You can only relocate your own classes.' : 'Only faculty and administrators can relocate classes.'}</p>}
    </Sheet>
  )
}

const REASONS = ['Projector faulty', 'Room too small', 'AC not working', 'Clash with an event']
function RelocateSheet({ slotId, onClose }: { slotId: string; onClose: () => void }) {
  const now = useNow(5000)
  const data = useCampus()
  const slot = data.slots.find((s) => s.id === slotId)!
  const [pick, setPick] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const cands = relocationCandidates(data, slot, now)
  const cur = data.rooms.find((r) => r.id === slot.roomId)!
  const go = () => {
    const x = data.relocate(slotId, pick!, reason)
    if (x.ok) { toast.success(`Room swap done. ${slot.courseCode} is now in ${data.rooms.find((r) => r.id === pick)!.number}. Students notified.`); onClose() }
    else toast.error(x.error)
  }
  return (
    <Sheet open onClose={onClose} title={`Relocate ${slot.courseCode}`} wide>
      <p className="text-sm text-ink-3">Currently in <Mono>{cur.number}</Mono>, {fmtHM(slot.startTime)}-{fmtHM(slot.endTime)}, {slot.students} students{slot.needsProjector ? ', needs a projector' : ''}. Rooms below are checked for capacity, equipment, maintenance and overlapping classes or bookings.</p>
      <ul className="mt-4 flex max-h-64 flex-col gap-2 overflow-y-auto pr-1" role="radiogroup" aria-label="Candidate rooms">
        {cands.map(({ room, ok, reason: why }) => (
          <li key={room.id}>
            <button role="radio" aria-checked={pick === room.id} disabled={!ok} onClick={() => setPick(room.id)} className={cn('flex min-h-14 w-full items-center gap-3 rounded-md border px-3 text-left disabled:opacity-60', pick === room.id ? 'border-ink bg-lime' : ok ? 'border-line bg-white/70 hover:border-ink' : 'border-line bg-paper-2')}>
              <span className={cn('size-4 rounded-full border-2 border-ink', pick === room.id && 'bg-ink')} />
              <span className="flex-1"><Mono className="font-semibold">{room.number}</Mono><span className="block text-xs text-ink-3">{room.building} · {room.capacity} seats · {room.hasProjector ? 'projector' : 'no projector'}</span></span>
              {ok ? <Chip tone="ok">Suitable</Chip> : <Chip tone="bad">{why}</Chip>}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-col gap-3">
        <Field label="Reason (shown to students)">{(id) => <Textarea id={id} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Projector faulty in A-204" className="min-h-20" />}</Field>
        <div className="flex flex-wrap gap-2">{REASONS.map((r) => <button key={r} onClick={() => setReason(r)} className="min-h-9 rounded-sm border border-line px-2.5 text-xs hover:border-ink">{r}</button>)}</div>
      </div>
      <div className="mt-5 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!pick || !reason.trim()} onClick={go}>Confirm instant shift</Button></div>
      <p className="mt-3 text-[11px] text-mute">Demo behaviour: the check and update run client-side in one step. A real backend would use a database transaction.</p>
      <span className="hidden">{fmtTime(now)}</span>
    </Sheet>
  )
}
