import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, MapPin, Ticket, Pin, Pencil } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useTitle } from '@/lib/hooks'
import { can, type Notice, type NoticeCategory } from '@/types'
import { allocated, myRsvp } from '@/services/events'
import { fmtDateTime, fmtTime } from '@/lib/time'
import { cn } from '@/lib/util'
import { Button, Chip, EmptyState, Label, Meter, Mono, PageHeader, Segmented } from '@/components/ui'
import { CAT_STYLE, CATS, CatChip } from './parts'
import NoticeForm from './NoticeForm'

type Tab = 'notices' | 'events' | 'passes' | 'manage'

export default function Events() {
  useTitle('Notices & Events')
  const me = useMe()
  const now = useNow(30000)
  const data = useCampus()
  const { notices, rsvps, rooms, saved, toggleSaved } = data
  const creator = can(me.role, 'createEvent')
  const [tab, setTab] = useState<Tab>('notices')
  const [cat, setCat] = useState<NoticeCategory | 'all'>('all')
  const [form, setForm] = useState<{ n?: Notice } | null>(null)

  const approved = notices.filter((n) => n.approval === 'approved')
  const notes = approved.filter((n) => n.kind === 'notice' && (cat === 'all' || n.category === cat)).sort((a, b) => Number(b.category === 'urgent') - Number(a.category === 'urgent') || b.createdAt - a.createdAt)
  const events = approved.filter((n) => n.kind === 'event' && (cat === 'all' || n.category === cat)).sort((a, b) => (a.start ?? 0) - (b.start ?? 0))
  const mine = notices.filter((n) => me.role === 'admin' || n.authorId === me.id)
  const passes = rsvps.filter((r) => r.userId === me.id && r.status !== 'cancelled')

  const tabs: Array<{ value: Tab; label: string }> = [{ value: 'notices', label: 'Notices' }, { value: 'events', label: 'Events' }, { value: 'passes', label: `My passes${passes.length ? ` (${passes.length})` : ''}` }, ...(creator ? [{ value: 'manage' as Tab, label: 'Manage' }] : [])]

  return (
    <div>
      <PageHeader index="04" section="Notices & Events" title="What's happening" sub="Official notices, RSVP-limited events and QR entry passes.">
        {creator && <Button variant="primary" onClick={() => setForm({})}><Plus size={16} />Create</Button>}
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented label="Section" value={tab} onChange={setTab} options={tabs} />
      </div>
      {(tab === 'notices' || tab === 'events') && (
        <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Category filter">
          {(['all', ...CATS] as const).map((c) => <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)} className={cn('min-h-10 rounded-sm border px-3 font-mono text-[11px] uppercase tracking-wider', cat === c ? 'border-ink bg-ink text-lime' : 'border-line bg-white/60 hover:border-ink')}>{c}</button>)}
        </div>
      )}

      {tab === 'notices' && (notes.length === 0 ? <EmptyState title="No notices" body="Nothing posted in this category." /> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {notes.map((n) => (
            <li key={n.id} className={cn('flex overflow-hidden rounded-md border bg-white/70', n.category === 'urgent' ? 'border-bad border-2 lg:col-span-2' : 'border-line')}>
              <div className={cn('w-1.5 shrink-0', CAT_STYLE[n.category].bar)} />
              <Link to={`/events/${n.id}`} className="flex-1 p-4 hover:bg-paper-2/60">
                <div className="flex items-center gap-2"><CatChip c={n.category} /><Mono className="text-[11px] text-mute">{fmtDateTime(n.createdAt)}</Mono></div>
                <h3 className="mt-2 text-lg font-semibold leading-snug">{n.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-ink-3">{n.content}</p>
              </Link>
            </li>
          ))}
        </ul>
      ))}

      {tab === 'events' && (events.length === 0 ? <EmptyState title="No events" body="No upcoming events in this category." /> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {events.map((n) => {
            const used = allocated(data, n)
            const left = n.maxCapacity - used
            const r = myRsvp(data, n.id, me.id)
            const past = (n.end ?? 0) < now
            return (
              <li key={n.id} className="flex overflow-hidden rounded-md border border-ink bg-white/70">
                <div className="dark-surface flex w-20 shrink-0 flex-col items-center justify-center bg-ink py-3 text-paper">
                  <span className="font-mono text-[11px] uppercase text-lime">{new Date(n.start!).toLocaleDateString('en-GB', { month: 'short' })}</span>
                  <span className="font-display text-3xl font-bold leading-none">{new Date(n.start!).getDate()}</span>
                  <span className="mt-1 font-mono text-[11px]">{fmtTime(n.start!)}</span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2"><Link to={`/events/${n.id}`} className="font-display text-lg font-semibold leading-snug hover:underline">{n.title}</Link>
                    <button onClick={() => toggleSaved('events', n.id)} aria-pressed={saved.events.includes(n.id)} aria-label={`Pin ${n.title}`} className="-m-2 grid size-11 shrink-0 place-items-center"><Pin size={16} className={saved.events.includes(n.id) ? 'fill-ink' : ''} /></button></div>
                  <p className="flex items-center gap-1 text-xs text-mute"><MapPin size={13} />{rooms.find((x) => x.id === n.roomId)?.number}</p>
                  <Meter value={n.maxCapacity ? used / n.maxCapacity : 0} tone={left === 0 ? 'bad' : left < n.maxCapacity * 0.15 ? 'warn' : 'ok'} />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Mono className="text-xs">{left > 0 ? `${left} seats left` : 'Full · waitlist open'}</Mono>
                    {past ? <Chip>Ended</Chip> : r?.status === 'confirmed' ? <Link to={`/events/pass/${r.id}`} className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"><Ticket size={14} />View pass</Link> : r?.status === 'waitlisted' ? <Chip tone="warn">Waitlisted</Chip> : <Link to={`/events/${n.id}`} className="text-sm font-medium underline underline-offset-4">{left > 0 ? 'RSVP' : 'Join waitlist'}</Link>}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      ))}

      {tab === 'passes' && (passes.length === 0 ? <EmptyState title="No passes yet" body="RSVP to an event and your QR entry pass appears here."><Button onClick={() => setTab('events')}>Browse events</Button></EmptyState> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {passes.map((r) => { const n = notices.find((x) => x.id === r.eventId)!; return (
            <li key={r.id}><Link to={r.status === 'confirmed' ? `/events/pass/${r.id}` : `/events/${n.id}`} className="flex min-h-20 items-center gap-4 rounded-md border border-ink bg-white/70 p-4 hover:bg-lime/30">
              <Ticket size={28} /><span className="flex-1"><span className="block font-semibold">{n.title}</span><span className="block text-xs text-mute">{fmtDateTime(n.start!)}</span></span>
              {r.status === 'confirmed' ? <Chip tone="ok">Seat {r.seat}</Chip> : <Chip tone="warn">Waitlist</Chip>}
            </Link></li>) })}
        </ul>
      ))}

      {tab === 'manage' && (mine.length === 0 ? <EmptyState title="Nothing yet" body="Create your first event or notice."><Button variant="primary" onClick={() => setForm({})}>Create</Button></EmptyState> : (
        <ul className="divide-y divide-line rounded-md border border-ink bg-white/60">
          {mine.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 basis-full flex-1 sm:basis-auto"><Link to={`/events/${n.id}`} className="font-medium hover:underline">{n.title}</Link><p className="text-xs text-mute">{n.kind}{n.kind === 'event' ? ` · ${allocated(data, n)}/${n.maxCapacity} seats` : ''}</p></div>
              <Chip tone={n.approval === 'approved' ? 'ok' : n.approval === 'pending' ? 'warn' : 'bad'}>{n.approval}</Chip>
              <Button size="sm" onClick={() => setForm({ n })}><Pencil size={14} />Edit</Button>
            </li>
          ))}
        </ul>
      ))}
      {form && <NoticeForm initial={form.n} onClose={() => setForm(null)} />}
      <Label className="mt-8">Passes are demo identifiers, not cryptographically signed credentials.</Label>
    </div>
  )
}
