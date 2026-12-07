import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X, Download } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useTitle } from '@/lib/hooks'
import { CATEGORY_LABEL, ROLE_LABEL, TICKET_STATUSES, can, type Role } from '@/types'
import { allocated } from '@/services/events'
import { roomState } from '@/services/rooms'
import { slaState } from '@/services/tickets'
import { fmtDateTime, fmtTime, MIN } from '@/lib/time'
import { download, toCsv } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Chip, EmptyState, Label, Meter, Mono, PageHeader, Panel, Segmented, Select, STATUS_STYLE } from '@/components/ui'
import GiveBackAdmin from './GiveBackAdmin'

type Tab = 'overview' | 'approvals' | 'giveback' | 'users' | 'rooms' | 'bookings' | 'activity'

export default function Admin() {
  useTitle('Admin')
  const me = useMe()
  const now = useNow()
  const data = useCampus()
  const [tab, setTab] = useState<Tab>('overview')
  if (!can(me.role, 'admin')) return <EmptyState title="Administrators only" body="Switch to the Principal Rose persona to see oversight tools." />
  const { notices, users, rooms, bookings, tickets, activity, rsvps } = data
  const pending = notices.filter((n) => n.approval === 'pending')
  const open = tickets.filter((t) => t.status !== 'resolved')
  const room = (id: string) => rooms.find((r) => r.id === id)
  const user = (id: string) => users.find((u) => u.id === id)
  const events = notices.filter((n) => n.kind === 'event' && n.approval === 'approved')

  return (
    <div>
      <PageHeader index="06" section="Admin" title="Oversight" sub="Demo administrator tools. Roles are a UX simulation, not a security boundary.">
        <Segmented<Tab> label="Admin section" value={tab} onChange={setTab} options={[{ value: 'overview', label: 'Overview' }, { value: 'approvals', label: `Approvals${pending.length ? ` (${pending.length})` : ''}` }, { value: 'giveback', label: 'GiveBack' }, { value: 'users', label: 'Users' }, { value: 'rooms', label: 'Rooms' }, { value: 'bookings', label: 'Bookings' }, { value: 'activity', label: 'Activity' }]} />
      </PageHeader>

      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Panel className="lg:col-span-4" label="Tickets" title="By status">
            <ul className="flex flex-col gap-3">{TICKET_STATUSES.map((s) => { const n = tickets.filter((t) => t.status === s).length; return <li key={s}><div className="mb-1 flex justify-between text-sm"><span className="capitalize">{s.replace('_', ' ')}</span><Mono>{n}</Mono></div><Meter value={tickets.length ? n / tickets.length : 0} tone={s === 'resolved' ? 'ok' : 'warn'} /></li> })}</ul>
            <p className="mt-3 text-xs text-mute">{open.filter((t) => slaState(t, now).state === 'overdue').length} overdue · {open.filter((t) => slaState(t, now).state === 'risk').length} at risk</p>
          </Panel>
          <Panel className="lg:col-span-4" label="Rooms" title="Right now">
            <ul className="flex flex-col gap-2">{(Object.keys(STATUS_STYLE) as Array<keyof typeof STATUS_STYLE>).map((s) => { const n = rooms.filter((r) => roomState(data, r, now, now + MIN).status === s).length; return <li key={s} className="flex items-center gap-2 text-sm"><span className={`size-2.5 rounded-full ${STATUS_STYLE[s].dot}`} /><span className="flex-1">{STATUS_STYLE[s].label}</span><Mono>{n}</Mono></li> })}</ul>
            <p className="mt-3 text-xs text-mute">{bookings.filter((b) => b.status === 'approved' && b.end > now).length} active holds and bookings</p>
          </Panel>
          <Panel className="lg:col-span-4" label="Events" title="Seat fill">
            <ul className="flex flex-col gap-3">{events.map((e) => <li key={e.id}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate">{e.title}</span><Mono>{allocated(data, e)}/{e.maxCapacity}</Mono></div><Meter value={allocated(data, e) / e.maxCapacity} tone="ok" /></li>)}</ul>
            <p className="mt-3 text-xs text-mute">{rsvps.filter((r) => r.status === 'waitlisted').length} on waitlists</p>
          </Panel>
          <Panel className="lg:col-span-12" label="Export" title="Tables as CSV">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => download('tickets.csv', 'text/csv', toCsv(tickets.map((t) => ({ code: t.code, room: room(t.roomId)?.number ?? '', category: CATEGORY_LABEL[t.category], priority: t.priority, status: t.status, assignee: t.assignee ?? '', created: fmtDateTime(t.createdAt) }))))}><Download size={14} />Tickets</Button>
              <Button onClick={() => download('bookings.csv', 'text/csv', toCsv(bookings.map((b) => ({ room: room(b.roomId)?.number ?? '', by: user(b.userId)?.fullName ?? '', start: fmtDateTime(b.start), end: fmtDateTime(b.end), purpose: b.purpose, status: b.status }))))}><Download size={14} />Bookings</Button>
              <Button onClick={() => download('events.csv', 'text/csv', toCsv(notices.map((n) => ({ title: n.title, kind: n.kind, category: n.category, approval: n.approval, capacity: n.maxCapacity, allocated: allocated(data, n) }))))}><Download size={14} />Events and notices</Button>
            </div>
          </Panel>
        </div>
      )}

      {tab === 'approvals' && (pending.length === 0 ? <EmptyState title="Nothing to approve" body="New events and notices from club leads will land here." /> : (
        <ul className="flex flex-col gap-3">{pending.map((n) => (
          <li key={n.id} className="flex flex-wrap items-center gap-3 rounded-md border border-ink bg-white/60 p-4">
            <div className="min-w-0 basis-full flex-1 sm:basis-auto"><Link to={`/events/${n.id}`} className="font-display text-lg font-semibold hover:underline">{n.title}</Link><p className="text-sm text-mute">{n.kind} by {user(n.authorId)?.fullName}{n.start ? ` · ${fmtDateTime(n.start)}` : ''}</p></div>
            <Button variant="primary" onClick={() => { data.setApproval(n.id, 'approved'); toast.success('Approved and published.') }}><Check size={15} />Approve</Button>
            <Button onClick={() => { data.setApproval(n.id, 'rejected'); toast.info('Rejected.') }}><X size={15} />Reject</Button>
          </li>))}</ul>
      ))}

      {tab === 'giveback' && <GiveBackAdmin />}

      {tab === 'users' && (
        <ul className="divide-y divide-line rounded-md border border-ink bg-white/60">{users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 basis-full flex-1 sm:basis-auto"><p className="font-medium">{u.fullName}{u.synthetic && <Chip tone="info" className="ml-2">synthetic</Chip>}</p><p className="truncate text-xs text-mute">{u.email} · <Mono>{u.rollOrStaffId}</Mono> · {u.department}</p></div>
            <div className="w-44"><Select aria-label={`Role for ${u.fullName}`} value={u.role} onChange={(e) => { const r = data.setUserRole(u.id, e.target.value as Role); r.ok ? toast.success(`${u.fullName} is now ${ROLE_LABEL[e.target.value as Role]}.`) : toast.error(r.error) }}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></div>
          </li>))}</ul>
      )}

      {tab === 'rooms' && (
        <div className="overflow-x-auto rounded-md border border-ink bg-white/60">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-ink text-left"><th className="p-3"><Label>Room</Label></th><th className="p-3"><Label>Capacity</Label></th><th className="p-3"><Label>Equipment</Label></th><th className="p-3"><Label>State</Label></th><th className="p-3"><Label>Out of service</Label></th></tr></thead>
            <tbody>{rooms.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0">
                <td className="p-3"><Mono className="font-semibold">{r.number}</Mono><span className="block text-xs text-mute">{r.building}</span></td>
                <td className="p-3"><input aria-label={`Capacity for ${r.number}`} type="number" min={1} defaultValue={r.capacity} onBlur={(e) => { const v = Number(e.target.value); if (v > 0) data.updateRoom(r.id, { capacity: v }); else e.target.value = String(r.capacity) }} className="min-h-11 w-24 rounded-md border border-line bg-white px-2" /></td>
                <td className="p-3"><label className="mr-3 inline-flex min-h-11 items-center gap-1.5"><input type="checkbox" className="size-4 accent-ink" checked={r.hasProjector} onChange={(e) => data.updateRoom(r.id, { hasProjector: e.target.checked })} />Projector</label><label className="inline-flex min-h-11 items-center gap-1.5"><input type="checkbox" className="size-4 accent-ink" checked={r.hasWhiteboard} onChange={(e) => data.updateRoom(r.id, { hasWhiteboard: e.target.checked })} />Whiteboard</label></td>
                <td className="p-3"><Chip tone={roomState(data, r, now, now + MIN).status === 'available' ? 'ok' : 'neutral'}>{roomState(data, r, now, now + MIN).status}</Chip></td>
                <td className="p-3"><label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" className="size-4 accent-ink" checked={r.outOfService} onChange={(e) => data.updateRoom(r.id, { outOfService: e.target.checked })} />Flag</label></td>
              </tr>))}</tbody>
          </table>
        </div>
      )}

      {tab === 'bookings' && (bookings.length === 0 ? <EmptyState title="No bookings" body="Quick holds will appear here." /> : (
        <ul className="divide-y divide-line rounded-md border border-ink bg-white/60">{bookings.map((b) => { const live = b.status === 'approved' && b.end > now; return (
          <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <Mono className="w-28 shrink-0 font-semibold">{room(b.roomId)?.number}</Mono><span className="min-w-0 basis-full flex-1 sm:basis-auto">{user(b.userId)?.fullName}<span className="block text-xs text-mute">{b.purpose}</span></span>
            <Mono className="text-xs">{fmtTime(b.start)}-{fmtTime(b.end)}</Mono>
            <Chip tone={live ? 'ok' : 'neutral'}>{b.status === 'cancelled' ? 'cancelled' : live ? 'active' : 'expired'}</Chip>
            {live && <Button size="sm" onClick={() => data.cancelBooking(b.id)}>Cancel</Button>}
          </li>) })}</ul>
      ))}

      {tab === 'activity' && (
        <ul className="divide-y divide-line rounded-md border border-ink bg-white/60">{activity.map((a) => <li key={a.id} className="flex flex-col gap-1 px-4 py-2.5 text-sm sm:flex-row sm:gap-4"><Mono className="w-44 shrink-0 text-xs text-mute">{fmtDateTime(a.at)}</Mono><span>{a.summary}</span></li>)}</ul>
      )}
    </div>
  )
}
