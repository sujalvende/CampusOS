import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { Plus, ScanLine, Download, Printer, Copy, ExternalLink } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useTitle } from '@/lib/hooks'
import { CATEGORY_LABEL, TICKET_STATUSES, can, type MaintenanceCategory, type Priority, type Ticket, type TicketStatus } from '@/types'
import { ASSIGNEES, slaState } from '@/services/tickets'
import { fmtDateTime } from '@/lib/time'
import { download, toCsv, cn } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Chip, EmptyState, Mono, PageHeader, Segmented, Select, Label } from '@/components/ui'
import { PRIORITY_TONE, SlaBadge, roomParam } from './parts'

const COL: Record<TicketStatus, string> = { submitted: 'Submitted', assigned: 'Assigned', in_progress: 'In progress', resolved: 'Resolved' }

export default function Facilities() {
  useTitle('Facilities')
  const me = useMe()
  const now = useNow()
  const { tickets, rooms } = useCampus()
  const manager = can(me.role, 'manageTickets')
  const [tab, setTab] = useState<'board' | 'list' | 'qr'>('board')
  const [scope, setScope] = useState<'mine' | 'all'>(manager ? 'all' : 'mine')
  const [prio, setPrio] = useState('all')
  const [cat, setCat] = useState('all')
  const [bld, setBld] = useState('all')
  const [asg, setAsg] = useState('all')
  const [sla, setSla] = useState('all')

  const room = (id: string) => rooms.find((r) => r.id === id)!
  const list = useMemo(() => tickets.filter((t) => {
    const r = room(t.roomId)
    const s = slaState(t, now).state
    return (scope === 'all' || t.reporterId === me.id) && (prio === 'all' || t.priority === prio) && (cat === 'all' || t.category === cat) && (bld === 'all' || r.building === bld)
      && (asg === 'all' || (asg === 'none' ? !t.assignee : t.assignee === asg)) && (sla === 'all' || s === sla)
  }), [tickets, scope, prio, cat, bld, asg, sla, me.id, now, rooms])
  const buildings = [...new Set(rooms.map((r) => r.building))]
  const open = tickets.filter((t) => t.status !== 'resolved')
  const overdue = open.filter((t) => slaState(t, now).state === 'overdue').length

  const exportCsv = () => download('campusos-tickets.csv', 'text/csv', toCsv(list.map((t) => ({ code: t.code, room: room(t.roomId).number, building: room(t.roomId).building, category: CATEGORY_LABEL[t.category], priority: t.priority, status: t.status, assignee: t.assignee ?? '', created: fmtDateTime(t.createdAt), sla_deadline: fmtDateTime(t.slaDeadline) }))))

  return (
    <div>
      <PageHeader index="03" section="Facilities" title="Maintenance board" sub="QR-linked reports with a four-hour demo SLA. Resolving the last blocking issue releases the room.">
        <Link to="/facilities/scan" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink px-4 text-sm font-medium hover:bg-paper-2"><ScanLine size={16} />Scan QR</Link>
        <Link to="/facilities/report" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink bg-lime px-4 text-sm font-medium hover:bg-lime-d"><Plus size={16} />Report issue</Link>
      </PageHeader>

      <div className="mb-5 grid grid-cols-3 overflow-hidden rounded-md border border-ink text-center">
        {[{ n: open.length, l: 'Open' }, { n: overdue, l: 'Overdue', bad: overdue > 0 }, { n: tickets.filter((t) => t.status === 'resolved').length, l: 'Resolved' }].map((x) => (
          <div key={x.l} className="border-r border-ink bg-white/50 py-3 last:border-r-0"><p className={cn('font-display text-3xl font-bold leading-none', x.bad && 'text-bad')}>{x.n}</p><Label className="mt-1">{x.l}</Label></div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented label="Facilities view" value={tab} onChange={setTab} options={[{ value: 'board', label: 'Board' }, { value: 'list', label: 'List' }, { value: 'qr', label: 'Room QR codes' }]} />
        {tab !== 'qr' && <>
          {!manager && <Segmented label="Scope" value={scope} onChange={setScope} options={[{ value: 'mine', label: 'My reports' }, { value: 'all', label: 'All' }]} />}
          <Button size="sm" onClick={exportCsv} className="ml-auto"><Download size={14} />CSV</Button>
        </>}
      </div>

      {tab !== 'qr' && (
        <div className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-5">
          <Select aria-label="Urgency" value={prio} onChange={(e) => setPrio(e.target.value)}><option value="all">Any urgency</option>{(['urgent', 'high', 'medium', 'low'] as Priority[]).map((p) => <option key={p}>{p}</option>)}</Select>
          <Select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">Any category</option>{(Object.keys(CATEGORY_LABEL) as MaintenanceCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select>
          <Select aria-label="Building" value={bld} onChange={(e) => setBld(e.target.value)}><option value="all">Any building</option>{buildings.map((b) => <option key={b}>{b}</option>)}</Select>
          <Select aria-label="Assignee" value={asg} onChange={(e) => setAsg(e.target.value)}><option value="all">Any assignee</option><option value="none">Unassigned</option>{ASSIGNEES.map((a) => <option key={a}>{a}</option>)}</Select>
          <Select aria-label="SLA" value={sla} onChange={(e) => setSla(e.target.value)}><option value="all">Any SLA</option><option value="ok">On track</option><option value="risk">At risk</option><option value="overdue">Overdue</option><option value="met">Met</option><option value="missed">Missed</option></Select>
        </div>
      )}

      {tab === 'board' && (
        list.length === 0 ? <EmptyState title="No tickets match" body="Nothing here with those filters. Report an issue or clear a filter." /> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {TICKET_STATUSES.map((s) => {
              const col = list.filter((t) => t.status === s)
              return (
                <section key={s} aria-label={COL[s]} className="rounded-md border border-line bg-paper-2/60">
                  <h2 className="flex items-center justify-between border-b border-line px-3 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider"><span>{COL[s]}</span><span className="rounded-sm bg-ink px-1.5 text-lime">{col.length}</span></h2>
                  <ul className="flex flex-col gap-2 p-2">
                    {col.length === 0 && <li className="px-2 py-6 text-center text-xs text-mute">Empty</li>}
                    {col.map((t) => <li key={t.id}><TicketCard t={t} /></li>)}
                  </ul>
                </section>
              )
            })}
          </div>
        )
      )}
      {tab === 'list' && (
        list.length === 0 ? <EmptyState title="No tickets match" body="Nothing here with those filters." /> : (
          <ul className="divide-y divide-line rounded-md border border-ink bg-white/60">
            {list.map((t) => <li key={t.id}><TicketRow t={t} /></li>)}
          </ul>
        )
      )}
      {tab === 'qr' && <QrSheet />}
    </div>
  )
}

function TicketCard({ t }: { t: Ticket }) {
  const room = useCampus((s) => s.rooms.find((r) => r.id === t.roomId)!)
  return (
    <Link to={`/facilities/ticket/${t.id}`} className="block rounded-md border border-line bg-white p-3 transition-shadow hover:border-ink hover:shadow-[3px_3px_0_#171C1F]">
      <div className="flex items-center justify-between"><Mono className="text-xs font-semibold">{t.code}</Mono><Chip tone={PRIORITY_TONE[t.priority]}>{t.priority}</Chip></div>
      <p className="mt-1.5 line-clamp-2 text-sm">{t.description}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5"><Chip tone="ink">{room.number}</Chip><Chip>{CATEGORY_LABEL[t.category]}</Chip></div>
      <div className="mt-2 flex items-center justify-between text-xs text-mute"><span>{t.assignee ?? 'Unassigned'}</span><SlaBadge t={t} /></div>
    </Link>
  )
}
function TicketRow({ t }: { t: Ticket }) {
  const room = useCampus((s) => s.rooms.find((r) => r.id === t.roomId)!)
  return (
    <Link to={`/facilities/ticket/${t.id}`} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-paper-2">
      <Mono className="w-24 shrink-0 text-sm font-semibold">{t.code}</Mono>
      <span className="min-w-0 basis-full flex-1 text-sm sm:basis-auto">{t.description.slice(0, 80)}</span>
      <Chip tone="ink">{room.number}</Chip><Chip>{COL[t.status]}</Chip><Chip tone={PRIORITY_TONE[t.priority]}>{t.priority}</Chip><SlaBadge t={t} />
    </Link>
  )
}

function QrSheet() {
  const rooms = useCampus((s) => s.rooms)
  const url = (b: string, n: string) => `${location.origin}/facilities/report?building=${roomParam(b)}&room=${encodeURIComponent(n)}`
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-xl text-sm text-ink-3">Print and stick one on each room door. Scanning opens the report form with the room locked in. These links only work on the browser/origin that holds this demo data.</p>
        <Button onClick={() => window.print()}><Printer size={15} />Print sheet</Button>
      </div>
      <ul className="print-area grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map((r) => (
          <li key={r.id} className="flex items-center gap-4 rounded-md border border-ink bg-white p-4 break-inside-avoid">
            <QRCodeSVG value={url(r.building, r.number)} size={104} level="M" aria-label={`QR code for ${r.number}`} />
            <div className="min-w-0 flex-1">
              <Label>{r.building} · Floor {r.floor}</Label>
              <p className="font-mono text-xl font-semibold">{r.number}</p>
              <p className="text-xs text-mute">Scan to report an issue</p>
              <div className="mt-2 flex gap-1 print:hidden">
                <Link to={`/facilities/report?building=${roomParam(r.building)}&room=${encodeURIComponent(r.number)}`} aria-label={`Open report link for ${r.number}`} className="grid size-11 place-items-center rounded-md border border-line hover:border-ink"><ExternalLink size={15} /></Link>
                <button aria-label={`Copy link for ${r.number}`} onClick={() => { navigator.clipboard?.writeText(url(r.building, r.number)).then(() => toast.success('Link copied.'), () => toast.error('Copy blocked by the browser.')) }} className="grid size-11 place-items-center rounded-md border border-line hover:border-ink"><Copy size={15} /></button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
