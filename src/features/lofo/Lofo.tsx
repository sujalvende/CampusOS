import { useMemo, useRef, useState } from 'react'
import {
  Search, MapPin, Calendar, Sparkles, AlertTriangle, CheckCircle2, XCircle,
  Eye, HandHeart, Pencil, Trash2, HeartHandshake, Megaphone, Bell, Clock, ShieldCheck,
} from 'lucide-react'
import {
  LOFO_CATEGORIES, LOFO_LOCATIONS, LOFO_STATUS_LABEL,
  type LofoCategory, type LofoItem,
} from '@/types/lofo'
import { useLofo } from '@/stores/lofo'
import { useCampus } from '@/stores/campus'
import { useMe, useNow, useTitle } from '@/lib/hooks'
import { can } from '@/types'
import { pad, rel } from '@/lib/time'
import { cn } from '@/lib/util'
import { categoryArtwork } from '@/data/lofoSeed'
import { toast } from '@/stores/toast'
import { Button, Chip, Confirm, EmptyState, Field, Input, Label, Mono, PageHeader, Panel, Segmented, Select, Textarea } from '@/components/ui'
import { PhotoPicker } from '@/features/maintenance/parts'
import { LofoClaimModal, LofoDetailModal, LofoEditModal, statusTone } from './LofoModals'
import GiveBackMarketplace from './GiveBackMarketplace'
import GiveBackDonate from './GiveBackDonate'
import GiveBackContributions from './GiveBackContributions'
import GiveBackImpact from './GiveBackImpact'

type LofoTab = 'lost_found' | 'marketplace' | 'donate' | 'contributions' | 'impact'

export default function Lofo() {
  useTitle('LOFO · Lost & Found')
  const me = useMe()
  const now = useNow(30_000)
  const lofo = useLofo()
  const saveNotice = useCampus((s) => s.saveNotice)
  const {
    lostReports, foundReports, claimRequests, notifications,
    submitReport, withdrawReport, reviewClaim, markClaimReturned, markAllNotificationsRead,
  } = lofo

  const reportRef = useRef<HTMLElement>(null)
  const [detail, setDetail] = useState<LofoItem | null>(null)
  const [tab, setTab] = useState<LofoTab>('lost_found')
  const [claiming, setClaiming] = useState<LofoItem | null>(null)
  const [editing, setEditing] = useState<LofoItem | null>(null)
  const [withdrawing, setWithdrawing] = useState<LofoItem | null>(null)

  // Lost Items filters
  const [q, setQ] = useState('')
  const [catFilter, setCatFilter] = useState<string>('all')
  const [locFilter, setLocFilter] = useState<string>('all')
  const [dateFilter, setDateFilter] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')

  // Report Form state
  const dNow = new Date(now)
  const todayStr = `${dNow.getFullYear()}-${pad(dNow.getMonth() + 1)}-${pad(dNow.getDate())}`
  const [rKind, setRKind] = useState<'lost' | 'found'>('lost')
  const [rName, setRName] = useState('')
  const [rCat, setRCat] = useState<LofoCategory>('Electronics')
  const [rDesc, setRDesc] = useState('')
  const [rLoc, setRLoc] = useState<string>(LOFO_LOCATIONS[0])
  const [rDate, setRDate] = useState(todayStr)
  const [rPhoto, setRPhoto] = useState<string | null>(null)
  const [rContact, setRContact] = useState(me.email)
  const [rUrgent, setRUrgent] = useState(false)
  const [rErrors, setRErrors] = useState<Record<string, string>>({})

  // Admin claim review notes
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({})

  const isAdmin = can(me.role, 'admin')
  const isClubLead = me.role === 'club_lead'

  const activeFound = useMemo(
    () => foundReports.filter((x) => x.status !== 'resolved').sort((a, b) => b.createdAt - a.createdAt),
    [foundReports],
  )

  const filteredLost = useMemo(() => {
    const s = q.trim().toLowerCase()
    return lostReports
      .filter((x) => x.status !== 'resolved')
      .filter((x) => !s || `${x.name} ${x.description} ${x.location} ${x.category}`.toLowerCase().includes(s))
      .filter((x) => catFilter === 'all' || x.category === catFilter)
      .filter((x) => locFilter === 'all' || x.location === locFilter)
      .filter((x) => !dateFilter || x.date === dateFilter)
      .filter((x) => statusFilter === 'all' || x.status === statusFilter)
      .sort((a, b) => (sortOrder === 'newest' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt))
  }, [lostReports, q, catFilter, locFilter, dateFilter, statusFilter, sortOrder])

  const myReports = useMemo(
    () => [...lostReports, ...foundReports].filter((x) => x.reporterId === me.id).sort((a, b) => b.createdAt - a.createdAt),
    [lostReports, foundReports, me.id],
  )

  const recentlyAdded = useMemo(
    () => [...lostReports, ...foundReports].filter((x) => x.status !== 'resolved').sort((a, b) => b.createdAt - a.createdAt).slice(0, 4),
    [lostReports, foundReports],
  )

  const reunited = useMemo(
    () => [...foundReports, ...lostReports].filter((x) => x.status === 'resolved').sort((a, b) => (b.resolvedAt ?? b.createdAt) - (a.resolvedAt ?? a.createdAt)),
    [foundReports, lostReports],
  )

  const myNotifs = useMemo(
    () => notifications.filter((n) => !n.read && (n.audience === 'all' || n.audience === me.id || n.audience === me.role)),
    [notifications, me.id, me.role],
  )

  const visibleClaims = useMemo(
    () => (isAdmin ? claimRequests : claimRequests.filter((c) => c.claimantId === me.id)),
    [claimRequests, isAdmin, me.id],
  )

  const jumpToReport = (kind: 'lost' | 'found') => {
    setRKind(kind)
    reportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (rName.trim().length < 2) errs.name = 'Enter an item name (at least 2 characters).'
    if (rDesc.trim().length < 10) errs.description = 'Describe the item in at least 10 characters.'
    if (!rContact.trim()) errs.contact = 'Provide contact information.'
    if (Object.keys(errs).length > 0) {
      setRErrors(errs)
      return
    }
    setRErrors({})
    const res = submitReport(
      {
        kind: rKind,
        name: rName,
        category: rCat,
        description: rDesc,
        location: rLoc,
        date: rDate,
        photo: rPhoto ?? categoryArtwork(rCat, rName.trim()),
        contact: rContact,
        urgent: rUrgent,
      },
      me,
      now,
    )
    if (res.ok) {
      toast.success(
        res.data.matchCount > 0
          ? `Report submitted! ${res.data.matchCount} possible match${res.data.matchCount > 1 ? 'es' : ''} found.`
          : `${rKind === 'lost' ? 'Lost' : 'Found'} item report submitted.`,
      )
      setRName('')
      setRDesc('')
      setRPhoto(null)
      setRUrgent(false)
    } else {
      toast.error(res.error)
    }
  }

  const shareCampusAlert = () => {
    const urgentLost = lostReports.filter((x) => x.urgent && x.status !== 'resolved')
    const title = urgentLost.length > 0
      ? `LOFO Urgent Alert: ${urgentLost[0].name} missing`
      : 'LOFO Weekly Lost & Found Update'
    const content = urgentLost.length > 0
      ? `Please check if you have seen "${urgentLost[0].name}" last reported near ${urgentLost[0].location}. Contact ${urgentLost[0].contact} or visit the Block A LOFO desk.`
      : `${activeFound.length} found items are currently waiting at the Block A Lost & Found desk. Check /dashboard/lofo to view and claim.`
    const r = saveNotice({
      kind: 'notice',
      title,
      content,
      category: urgentLost.length > 0 ? 'urgent' : 'administrative',
      start: null,
      end: null,
      roomId: null,
      maxCapacity: 0,
    })
    if (r.ok) toast.success('Campus-wide LOFO announcement submitted to Notices.')
    else toast.error(r.error)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        index="09"
        section="LOFO · Lost & Found + GiveBack"
        title="Campus Lost & Found"
        sub="Report missing belongings, discover found items, or give unused items a second life through LOFO GiveBack."
      >
        {tab === 'lost_found' && (
          <>
            <Button variant="primary" onClick={() => jumpToReport('lost')}>Report Lost Item</Button>
            <Button onClick={() => jumpToReport('found')}>Report Found Item</Button>
          </>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<LofoTab>
          label="LOFO sections"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'lost_found', label: 'Lost & Found' },
            { value: 'marketplace', label: 'GiveBack Marketplace' },
            { value: 'donate', label: 'Donate' },
            { value: 'contributions', label: 'My Contributions' },
            { value: 'impact', label: 'Our Impact' },
          ]}
        />
      </div>

      {tab === 'marketplace' && <GiveBackMarketplace />}
      {tab === 'donate' && <GiveBackDonate />}
      {tab === 'contributions' && <GiveBackContributions />}
      {tab === 'impact' && <GiveBackImpact />}

      {tab === 'lost_found' && (
        <>

      {/* ================= HERO SECTION ================= */}
      <section className="dark-surface relative overflow-hidden rounded-md border border-ink bg-ink p-5 text-paper sm:p-7">
        <img
          src="/lofo/hero.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full object-cover opacity-15 grayscale"
        />
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.07]" aria-hidden />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-5 right-4 select-none font-display text-[88px] font-bold leading-none tracking-tighter text-lime/10 sm:text-[140px]"
        >
          LOFO
        </span>

        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <Label className="text-lime">Department of Lost &amp; Found</Label>
            <h2 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">
              Lost something? Let&apos;s bring it home.
            </h2>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-paper/75">
              Your campus Lost &amp; Found destination. Report missing belongings, discover found items, and reconnect with what matters.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button variant="primary" onClick={() => jumpToReport('lost')}>Report Lost Item</Button>
              <Button variant="dark" className="border-paper/30" onClick={() => jumpToReport('found')}>Report Found Item</Button>
              {isClubLead && (
                <Button variant="dark" className="border-paper/30" onClick={shareCampusAlert}>
                  <Megaphone size={15} />Coordinate Notice
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md bg-ink-3">
            {[
              { l: 'Found items', v: activeFound.length },
              { l: 'Active lost', v: lostReports.filter((x) => x.status !== 'resolved').length },
              { l: 'Pending claims', v: claimRequests.filter((c) => c.status === 'pending').length },
              { l: 'Reunited', v: reunited.length },
            ].map((st) => (
              <div key={st.l} className="bg-ink-2 p-3.5">
                <Label className="text-lime">{st.l}</Label>
                <p className="mt-1 font-display text-3xl font-bold">{st.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= POSSIBLE MATCH NOTIFICATIONS & RECENTLY ADDED ================= */}
      {(myNotifs.length > 0 || recentlyAdded.length > 0) && (
        <div className="grid gap-5 lg:grid-cols-12">
          {myNotifs.length > 0 && (
            <Panel
              className="lg:col-span-5"
              label="Smart Match"
              title={`Alerts (${myNotifs.length})`}
              action={<button onClick={markAllNotificationsRead} className="text-xs font-medium underline underline-offset-4">Clear</button>}
            >
              <ul className="flex flex-col gap-2">
                {myNotifs.slice(0, 3).map((n) => {
                  const target = [...foundReports, ...lostReports].find((x) => x.id === n.itemId)
                  return (
                    <li key={n.id} className="flex items-start justify-between gap-2 rounded-md border border-ink bg-lime/20 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-sm font-semibold"><Bell size={13} />{n.title}</p>
                        <p className="mt-0.5 text-xs text-ink-3">{n.body}</p>
                      </div>
                      {target && (
                        <Button size="sm" variant="dark" onClick={() => setDetail(target)}>View</Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )}

          <Panel
            className={myNotifs.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}
            label="Feed"
            title="Recently added"
          >
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {recentlyAdded.map((it) => (
                <li key={it.id}>
                  <button
                    onClick={() => setDetail(it)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-md border border-line bg-white/70 p-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-ink hover:shadow-[3px_3px_0_var(--color-ink)]"
                  >
                    {it.photo && <img src={it.photo} alt="" className="size-11 shrink-0 rounded-sm border border-line object-cover" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{it.name}</p>
                      <p className="truncate font-mono text-[11px] text-mute">{it.kind.toUpperCase()} · {it.location} · {rel(it.createdAt, now)}</p>
                    </div>
                    <Clock size={14} className="shrink-0 text-mute" />
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      {/* ================= RECENTLY FOUND ITEMS ================= */}
      <section id="found">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <Label>Campus Inventory</Label>
            <h2 className="font-display text-2xl font-bold">Recently Found Items</h2>
          </div>
          <Chip tone="ok">{activeFound.length} awaiting owner</Chip>
        </div>

        {activeFound.length === 0 ? (
          <EmptyState title="No found items right now" body="When someone turns in a found belonging, it will appear here.">
            <Button variant="primary" onClick={() => jumpToReport('found')}>Report Found Item</Button>
          </EmptyState>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeFound.map((it) => (
              <li
                key={it.id}
                className="group flex flex-col overflow-hidden rounded-md border border-ink bg-white/70 transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0_var(--color-ink)]"
              >
                <div className="relative h-44 overflow-hidden border-b border-ink bg-paper-2">
                  {it.photo && (
                    <img
                      src={it.photo}
                      alt={it.name}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <Chip tone={statusTone(it.status)}>{LOFO_STATUS_LABEL[it.status]}</Chip>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-lg font-bold leading-snug">{it.name}</h3>
                    <Chip tone="neutral">{it.category}</Chip>
                  </div>
                  <div className="flex flex-col gap-1 text-xs text-ink-3">
                    <span className="flex items-center gap-1.5"><MapPin size={13} className="text-mute" />{it.location}</span>
                    <span className="flex items-center gap-1.5"><Calendar size={13} className="text-mute" /><Mono>{it.date}</Mono></span>
                  </div>
                  <div className="mt-auto flex gap-2 pt-2">
                    <Button className="flex-1" onClick={() => setDetail(it)}><Eye size={14} />Details</Button>
                    <Button variant="primary" className="flex-1" onClick={() => setClaiming(it)}><HandHeart size={14} />Claim Item</Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ================= LOST ITEMS + FILTERS ================= */}
      <section id="lost">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <Label>Missing Belongings</Label>
            <h2 className="font-display text-2xl font-bold">Lost Items</h2>
          </div>
          <Chip tone="warn">{filteredLost.length} matching</Chip>
        </div>

        <div className="mb-4 rounded-md border border-line bg-white/55 p-3">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative sm:col-span-2">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
              <Input aria-label="Search lost items" className="pl-9" placeholder="Search lost items..." value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="all">All categories</option>
              {LOFO_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
            <Select aria-label="Filter by location" value={locFilter} onChange={(e) => setLocFilter(e.target.value)}>
              <option value="all">All locations</option>
              {LOFO_LOCATIONS.map((l) => <option key={l}>{l}</option>)}
            </Select>
            <Input aria-label="Filter by date" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
            <div className="flex gap-2">
              <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="submitted">Submitted</option>
                <option value="under_review">Under Review</option>
                <option value="possible_match">Possible Match</option>
                <option value="claim_pending">Claim Pending</option>
              </Select>
              <Select aria-label="Sort order" value={sortOrder} onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')} className="w-28 shrink-0">
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
              </Select>
            </div>
          </div>
        </div>

        {filteredLost.length === 0 ? (
          <EmptyState title="No lost items match" body="Try clearing your search or filters, or report a missing item.">
            <Button onClick={() => { setQ(''); setCatFilter('all'); setLocFilter('all'); setDateFilter(''); setStatusFilter('all') }}>Clear filters</Button>
          </EmptyState>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredLost.map((it) => (
              <li
                key={it.id}
                className={cn(
                  'group flex flex-col overflow-hidden rounded-md border bg-white/70 transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0_var(--color-ink)]',
                  it.urgent ? 'border-bad border-2' : 'border-ink',
                )}
              >
                <div className="relative h-40 overflow-hidden border-b border-line bg-paper-2">
                  {it.photo && (
                    <img
                      src={it.photo}
                      alt={it.name}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {it.urgent && <Chip tone="bad"><AlertTriangle size={11} />Urgent</Chip>}
                    <Chip tone={statusTone(it.status)}>{LOFO_STATUS_LABEL[it.status]}</Chip>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-lg font-bold leading-snug">{it.name}</h3>
                    <Chip tone="neutral">{it.category}</Chip>
                  </div>
                  <p className="line-clamp-2 text-xs text-ink-3">{it.description}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
                    <span className="flex items-center gap-1"><MapPin size={12} />{it.location}</span>
                    <span className="flex items-center gap-1"><Calendar size={12} /><Mono>{it.date}</Mono></span>
                  </div>
                  <div className="mt-auto flex gap-2 pt-2">
                    <Button className="flex-1" onClick={() => setDetail(it)}><Eye size={14} />Details</Button>
                    <Button variant="primary" className="flex-1" onClick={() => setClaiming(it)}><Sparkles size={14} />I Found This</Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ================= REPORT AN ITEM FORM ================= */}
      <section ref={reportRef} id="report">
        <Panel
          label="Submit a report"
          title="Report a Lost or Found Item"
          action={
            <Segmented<'lost' | 'found'>
              label="Report type"
              value={rKind}
              onChange={setRKind}
              options={[
                { value: 'lost', label: 'Lost Item' },
                { value: 'found', label: 'Found Item' },
              ]}
            />
          }
        >
          <form onSubmit={handleReportSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="Item name" error={rErrors.name}>
              {(id) => <Input id={id} value={rName} onChange={(e) => setRName(e.target.value)} placeholder="e.g. Casio fx-991ES Calculator" />}
            </Field>
            <Field label="Category">
              {(id) => (
                <Select id={id} value={rCat} onChange={(e) => setRCat(e.target.value as LofoCategory)}>
                  {LOFO_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Campus location">
              {(id) => (
                <Select id={id} value={rLoc} onChange={(e) => setRLoc(e.target.value)}>
                  {LOFO_LOCATIONS.map((l) => <option key={l}>{l}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Date">
              {(id) => <Input id={id} type="date" value={rDate} onChange={(e) => setRDate(e.target.value)} />}
            </Field>
            <div className="sm:col-span-2">
              <Field label="Description" error={rErrors.description} hint="Color, brand, distinguishing marks, or what was inside.">
                {(id) => <Textarea id={id} value={rDesc} onChange={(e) => setRDesc(e.target.value)} placeholder="Describe the item clearly..." />}
              </Field>
            </div>
            <Field label="Contact information" error={rErrors.contact}>
              {(id) => <Input id={id} value={rContact} onChange={(e) => setRContact(e.target.value)} placeholder="Email or phone" />}
            </Field>
            <div>
              <Label className="mb-1.5">Photograph (optional, compressed)</Label>
              <PhotoPicker value={rPhoto} onChange={setRPhoto} label="Upload item photo" />
            </div>

            {rKind === 'lost' && (
              <div className="sm:col-span-2">
                <label className="flex min-h-11 items-center gap-2.5 text-sm">
                  <input type="checkbox" checked={rUrgent} onChange={(e) => setRUrgent(e.target.checked)} className="size-5 accent-ink" />
                  <span>Mark as <b>Priority / Urgent</b> (ID cards, wallets, exam essentials)</span>
                </label>
              </div>
            )}

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-xs text-mute">Reporting as <b>{me.fullName}</b> · Smart Match checks automatically on submit.</p>
              <Button type="submit" variant="primary" size="lg">
                Submit {rKind === 'lost' ? 'Lost' : 'Found'} Report
              </Button>
            </div>
          </form>
        </Panel>
      </section>

      {/* ================= MY REPORTS & CLAIM MANAGEMENT ================= */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel label="Your submissions" title={`My Reports (${myReports.length})`}>
          {myReports.length === 0 ? (
            <EmptyState title="No reports yet" body="Items you report as lost or found will appear here with live status updates." />
          ) : (
            <ul className="flex flex-col gap-3">
              {myReports.map((it) => (
                <li key={it.id} className="rounded-md border border-line bg-paper p-3.5 transition-colors hover:border-ink">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Chip tone={it.kind === 'found' ? 'ok' : 'warn'}>{it.kind}</Chip>
                        <Chip tone={statusTone(it.status)}>{LOFO_STATUS_LABEL[it.status]}</Chip>
                      </div>
                      <button onClick={() => setDetail(it)} className="mt-1.5 text-left font-display text-base font-bold hover:underline">
                        {it.name}
                      </button>
                      <p className="text-xs text-mute">{it.location} · <Mono>{it.date}</Mono></p>
                    </div>
                    {it.status !== 'resolved' && (
                      <div className="flex gap-1.5">
                        <Button size="sm" onClick={() => setEditing(it)} aria-label={`Edit ${it.name}`}><Pencil size={13} />Edit</Button>
                        <Button size="sm" variant="danger" onClick={() => setWithdrawing(it)} aria-label={`Withdraw ${it.name}`}><Trash2 size={13} /></Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          label={isAdmin ? 'Administrative verification' : 'Verification tracker'}
          title={isAdmin ? 'Claim Review Queue' : 'My Claims'}
          action={isAdmin && <Chip tone="ink"><ShieldCheck size={11} />Admin</Chip>}
        >
          {visibleClaims.length === 0 ? (
            <EmptyState
              title={isAdmin ? 'No claim requests' : 'No active claims'}
              body={isAdmin ? 'Student claim requests will appear here for verification.' : 'When you claim a found item, you can track its verification status here.'}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {visibleClaims.map((c) => (
                <li key={c.id} className="flex flex-col gap-2.5 rounded-md border border-line bg-paper p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-base font-bold">{c.itemName}</span>
                    <Chip tone={c.status === 'returned' ? 'ok' : c.status === 'approved' ? 'lime' : c.status === 'rejected' ? 'bad' : 'warn'}>
                      {c.status}
                    </Chip>
                  </div>
                  <p className="text-xs text-ink-3"><b>Claimant:</b> {c.claimantName} ({c.contact})</p>
                  <p className="rounded-md border border-line bg-white/70 p-2.5 text-xs text-ink-3"><b>Proof:</b> {c.proofText}</p>
                  {c.reviewNote && <p className="text-xs text-mute"><b>Review note:</b> {c.reviewNote}</p>}

                  {isAdmin && c.status === 'pending' && (
                    <div className="flex flex-col gap-2 border-t border-line pt-2.5">
                      <Input
                        placeholder="Optional verification note..."
                        value={reviewNotes[c.id] ?? ''}
                        onChange={(e) => setReviewNotes((p) => ({ ...p, [c.id]: e.target.value }))}
                        className="min-h-9 text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="primary" onClick={() => {
                          const r = reviewClaim(c.id, 'approved', reviewNotes[c.id] ?? '', me, now)
                          if (r.ok) toast.success('Claim approved. Ready for handover.')
                          else toast.error(r.error)
                        }}><CheckCircle2 size={14} />Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => {
                          const r = reviewClaim(c.id, 'rejected', reviewNotes[c.id] ?? '', me, now)
                          if (r.ok) toast.info('Claim rejected.')
                          else toast.error(r.error)
                        }}><XCircle size={14} />Reject</Button>
                      </div>
                    </div>
                  )}

                  {isAdmin && c.status === 'approved' && (
                    <div className="border-t border-line pt-2.5">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const r = markClaimReturned(c.id, reviewNotes[c.id] ?? 'Handed over at LOFO desk', me, now)
                          if (r.ok) toast.success('Item marked as returned and moved to Success Stories!')
                          else toast.error(r.error)
                        }}
                      >
                        <HeartHandshake size={14} />Mark Successfully Returned
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* ================= SUCCESS STORIES & LOFO OFFICE ================= */}
      <Panel label="Reunited belongings" title="Success Stories" action={<Chip tone="ok">{reunited.length} reunited</Chip>}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {reunited.map((it) => (
            <li key={it.id} className="flex items-center gap-3.5 rounded-md border border-ink bg-white/70 p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-[3px_3px_0_var(--color-ink)]">
              {it.photo && <img src={it.photo} alt={it.name} className="size-16 shrink-0 rounded-sm border border-line object-cover" />}
              <div className="min-w-0 flex-1">
                <Chip tone="ok">Returned</Chip>
                <p className="mt-1 truncate font-display text-base font-bold">{it.name}</p>
                <p className="truncate text-xs text-mute">
                  {it.reunitedWith ? `Reunited with ${it.reunitedWith}` : `Resolved at ${it.location}`}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-md border border-line bg-paper-2 p-4">
          <div className="max-w-2xl">
            <Label>LOFO · Campus Lost &amp; Found Office</Label>
            <p className="mt-1 text-sm text-ink-3">
              Block A Lobby Desk · Working Hours: 09:00 – 17:00 · Email: <Mono>lofo@campus.edu</Mono>. False ownership claims violate campus policy.
            </p>
          </div>
          <Chip tone="info">Verified Handover</Chip>
        </div>
      </Panel>
        </>
      )}

      {detail && (
        <LofoDetailModal
          item={detail}
          onClose={() => setDetail(null)}
          onOpenClaim={(it) => { setDetail(null); setClaiming(it) }}
          onSelectItem={(it) => setDetail(it)}
        />
      )}
      {claiming && <LofoClaimModal item={claiming} onClose={() => setClaiming(null)} />}
      {editing && <LofoEditModal item={editing} onClose={() => setEditing(null)} />}
      <Confirm
        open={withdrawing !== null}
        danger
        title="Withdraw this report?"
        body={`"${withdrawing?.name}" and any pending claims on it will be removed.`}
        confirmLabel="Withdraw report"
        onClose={() => setWithdrawing(null)}
        onConfirm={() => {
          if (!withdrawing) return
          const r = withdrawReport(withdrawing.id, withdrawing.kind, me, now)
          if (r.ok) toast.info('Report withdrawn.')
          else toast.error(r.error)
        }}
      />
    </div>
  )
}
