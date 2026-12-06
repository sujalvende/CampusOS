import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarPlus, MapPin, Ticket, Users, Pencil, Trash2, Download, Check, X, UserCheck } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useTitle } from '@/lib/hooks'
import { can } from '@/types'
import { allocated, myRsvp, seatsLeft, waitlistFor } from '@/services/events'
import { fmtDateTime, fmtTime } from '@/lib/time'
import { buildIcs, download, toCsv } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Chip, Confirm, EmptyState, Label, Meter, Mono, Panel } from '@/components/ui'
import { CatChip } from './parts'
import NoticeForm from './NoticeForm'

export default function EventDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const me = useMe()
  const now = useNow(30000)
  const data = useCampus()
  const n = data.notices.find((x) => x.id === id)
  useTitle(n?.title ?? 'Event')
  const [edit, setEdit] = useState(false)
  const [del, setDel] = useState(false)
  useEffect(() => { if (n) data.addRecent(n.kind, n.id, n.title, `/events/${n.id}`) }, [n?.id]) // eslint-disable-line
  if (!n) return <EmptyState title="Not found" body="This item may have been deleted."><Link to="/events" className="underline">Back to events</Link></EmptyState>
  const author = data.users.find((u) => u.id === n.authorId)
  const room = data.rooms.find((r) => r.id === n.roomId)
  const owner = n.authorId === me.id || me.role === 'admin'
  const isEvent = n.kind === 'event'
  const mine = isEvent ? myRsvp(data, n.id, me.id) : undefined
  const left = seatsLeft(data, n)
  const used = allocated(data, n)
  const past = !!n.end && n.end < now
  const wait = isEvent ? waitlistFor(data, n.id) : []
  const attendees = data.rsvps.filter((r) => r.eventId === n.id && r.status !== 'cancelled')

  if (n.approval !== 'approved' && !owner) return <EmptyState title="Awaiting approval" body="This item has not been approved yet." />

  const rsvp = () => { const r = data.rsvp(n.id); if (!r.ok) return toast.error(r.error); r.data.waitlisted ? toast.info('Event is full. You joined the waitlist and will be promoted if a seat opens.') : toast.success('Seat reserved. Your QR pass is ready.') }
  const ics = () => download(`${n.title.replace(/\W+/g, '-')}.ics`, 'text/calendar', buildIcs({ id: n.id, title: n.title, description: n.content, start: n.start!, end: n.end!, location: room ? `${room.number}, ${room.building}` : '' }))

  return (
    <div>
      <Link to="/events" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline"><ArrowLeft size={16} />Notices & events</Link>
      {n.approval !== 'approved' && <p className="mb-4 rounded-md border border-warn bg-warn-bg p-3 text-sm" role="status">Status: <b>{n.approval}</b>. {n.approval === 'pending' ? 'Only you and administrators can see this until it is approved.' : 'This item was rejected.'}</p>}
      <div className="grid gap-5 lg:grid-cols-12">
        <article className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2"><CatChip c={n.category} /><Chip>{n.kind}</Chip></div>
          <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">{n.title}</h1>
          <p className="mt-2 text-sm text-mute">Posted by {author?.fullName} · {fmtDateTime(n.createdAt)}{n.demo ? ' · demo data' : ''}</p>
          <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-ink-3">{n.content}</p>
          {isEvent && <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-ink pt-4 text-sm sm:grid-cols-2">
            <div><Label>Starts</Label><dd className="font-medium"><Mono>{fmtDateTime(n.start!)}</Mono></dd></div>
            <div><Label>Ends</Label><dd className="font-medium"><Mono>{fmtDateTime(n.end!)}</Mono></dd></div>
            <div><Label>Venue</Label><dd className="flex items-center gap-1 font-medium"><MapPin size={14} />{room?.number}, {room?.building}</dd></div>
            <div><Label>Organiser</Label><dd className="font-medium">{author?.fullName}</dd></div>
          </dl>}
          {owner && <div className="mt-6 flex flex-wrap gap-2">
            {can(me.role, 'createEvent') && <Button onClick={() => setEdit(true)}><Pencil size={15} />Edit</Button>}
            {n.approval === 'pending' && can(me.role, 'approveEvents') && <><Button variant="primary" onClick={() => { data.setApproval(n.id, 'approved'); toast.success('Approved and published.') }}><Check size={15} />Approve</Button><Button onClick={() => { data.setApproval(n.id, 'rejected'); toast.info('Rejected.') }}><X size={15} />Reject</Button></>}
            <Button variant="ghost" onClick={() => setDel(true)}><Trash2 size={15} />Delete</Button>
          </div>}
        </article>

        {isEvent && (
          <aside className="flex flex-col gap-5 lg:col-span-5">
            <Panel dark label="Seats" title="Registration">
              <p className="font-display text-5xl font-bold leading-none text-lime">{left}<span className="ml-2 text-lg font-medium text-paper/60">of {n.maxCapacity} left</span></p>
              <div className="mt-3"><Meter value={used / n.maxCapacity} tone={left === 0 ? 'bad' : 'ok'} /></div>
              <p className="mt-2 text-xs text-paper/60">{used} allocated{wait.length ? ` · ${wait.length} on waitlist` : ''}</p>
              <div className="mt-5 flex flex-col gap-2">
                {past ? <Chip>Event ended</Chip> : mine?.status === 'confirmed' ? (
                  <><Link to={`/events/pass/${mine.id}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-ink bg-lime font-medium text-ink"><Ticket size={17} />View pass · seat {mine.seat}</Link>
                    <Button variant="dark" className="border-paper/30" onClick={() => { data.cancelRsvp(mine.id); toast.info('RSVP cancelled. Your seat was released.') }}>Cancel RSVP</Button></>
                ) : mine?.status === 'waitlisted' ? (
                  <><Chip tone="warn">You are #{wait.findIndex((w) => w.id === mine.id) + 1} on the waitlist</Chip><Button variant="dark" className="border-paper/30" onClick={() => { data.cancelRsvp(mine.id); toast.info('Removed from waitlist.') }}>Leave waitlist</Button></>
                ) : can(me.role, 'rsvp') && n.approval === 'approved' ? (
                  <Button variant="primary" size="lg" onClick={rsvp}>{left > 0 ? 'Reserve a seat' : 'Join waitlist'}</Button>
                ) : <p className="text-sm text-paper/70">{n.approval !== 'approved' ? 'RSVP opens once approved.' : `${me.role === 'admin' ? 'Administrators' : 'Maintenance accounts'} cannot RSVP in this demo.`}</p>}
                <Button variant="dark" className="border-paper/30" onClick={ics}><CalendarPlus size={16} />Add to calendar (.ics)</Button>
              </div>
            </Panel>
            {owner && (
              <Panel label="Organiser" title={`Attendees (${attendees.length})`} action={attendees.length > 0 && <Button size="sm" onClick={() => download('attendees.csv', 'text/csv', toCsv(attendees.map((a) => ({ name: data.users.find((u) => u.id === a.userId)?.fullName ?? '', status: a.status, seat: a.seat ?? '', checked_in: a.checkedIn, rsvp_at: fmtDateTime(a.createdAt) }))))}><Download size={14} />CSV</Button>}>
                <p className="mb-2 text-xs text-mute">{n.preRegistered} demo attendees were pre-registered and are counted but not listed.</p>
                {attendees.length === 0 ? <p className="text-sm text-mute">No RSVPs from demo personas yet.</p> : (
                  <ul className="divide-y divide-line">{attendees.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-2 text-sm"><Users size={15} className="text-mute" /><span className="flex-1">{data.users.find((u) => u.id === a.userId)?.fullName}<span className="block text-xs text-mute">{a.status}{a.seat ? ` · seat ${a.seat}` : ''}</span></span>
                      {a.status === 'confirmed' && <Button size="sm" variant={a.checkedIn ? 'primary' : 'outline'} onClick={() => data.checkIn(a.id)}><UserCheck size={14} />{a.checkedIn ? 'Checked in' : 'Check in'}</Button>}</li>))}</ul>)}
              </Panel>
            )}
          </aside>
        )}
      </div>
      {edit && <NoticeForm initial={n} onClose={() => setEdit(false)} />}
      <Confirm open={del} danger title="Delete this item?" body={`"${n.title}" and all its RSVPs will be permanently removed from this browser.`} confirmLabel="Delete" onClose={() => setDel(false)} onConfirm={() => { const r = data.deleteNotice(n.id); r.ok ? (toast.success('Deleted.'), nav('/events')) : toast.error(r.error) }} />
      <span className="hidden">{fmtTime(now)}</span>
    </div>
  )
}
