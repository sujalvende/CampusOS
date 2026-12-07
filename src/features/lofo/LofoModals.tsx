import { useState } from 'react'
import { MapPin, Calendar, User, Phone, Sparkles, AlertTriangle, CheckCircle2, Trash2, Send, ShieldCheck } from 'lucide-react'
import { LOFO_CATEGORIES, LOFO_LOCATIONS, LOFO_STATUS_LABEL, type LofoCategory, type LofoItem, type LofoStatus } from '@/types/lofo'
import { useLofo } from '@/stores/lofo'
import { useMe, useNow } from '@/lib/hooks'
import { can } from '@/types'
import { fmtDateTime } from '@/lib/time'
import { findSmartMatches } from '@/services/lofoMatch'
import { toast } from '@/stores/toast'
import { Button, Chip, Field, Input, Label, Mono, Select, Sheet, Textarea } from '@/components/ui'
import { PhotoPicker } from '@/features/maintenance/parts'

export function statusTone(s: LofoStatus): 'neutral' | 'info' | 'warn' | 'ok' | 'lime' {
  if (s === 'resolved' || s === 'sold') return 'ok'
  if (s === 'possible_match' || s === 'listed') return 'lime'
  if (s === 'claim_pending' || s === 'disposal_review') return 'warn'
  if (s === 'under_review' || s === 'approved_for_marketplace') return 'info'
  return 'neutral'
}

export function LofoDetailModal({
  item,
  onClose,
  onOpenClaim,
  onSelectItem,
}: {
  item: LofoItem
  onClose: () => void
  onOpenClaim: (it: LofoItem) => void
  onSelectItem: (it: LofoItem) => void
}) {
  const me = useMe()
  const now = useNow(30_000)
  const { lostReports, foundReports, addIdentificationNote, setItemStatus, removeInappropriateReport } = useLofo()
  const [note, setNote] = useState('')
  const [removeReason, setRemoveReason] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)

  const pool = item.kind === 'lost' ? foundReports : lostReports
  const matches = findSmartMatches(item, pool)
  const isAdmin = can(me.role, 'admin')
  const canNote = me.role === 'faculty' || isAdmin

  return (
    <Sheet open onClose={onClose} title={item.name} wide>
      <div className="flex flex-col gap-5">
        {item.photo && (
          <div className="overflow-hidden rounded-md border border-ink bg-paper-2">
            <img src={item.photo} alt={item.name} className="max-h-72 w-full object-cover" />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={item.kind === 'found' ? 'ok' : 'warn'}>{item.kind === 'found' ? 'Found' : 'Lost'}</Chip>
          <Chip tone={statusTone(item.status)}>{LOFO_STATUS_LABEL[item.status]}</Chip>
          <Chip tone="neutral">{item.category}</Chip>
          {item.urgent && <Chip tone="bad"><AlertTriangle size={11} />Urgent</Chip>}
        </div>

        <p className="text-sm leading-relaxed text-ink-3">{item.description}</p>

        <dl className="grid grid-cols-1 gap-3 rounded-md border border-line bg-white/60 p-4 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <MapPin size={15} className="mt-0.5 shrink-0 text-mute" />
            <div><Label>Location</Label><dd className="font-medium">{item.location}</dd></div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar size={15} className="mt-0.5 shrink-0 text-mute" />
            <div><Label>Date</Label><dd className="font-medium"><Mono>{item.date}</Mono></dd></div>
          </div>
          <div className="flex items-start gap-2">
            <User size={15} className="mt-0.5 shrink-0 text-mute" />
            <div><Label>Reported by</Label><dd className="font-medium">{item.reporterName}</dd></div>
          </div>
          <div className="flex items-start gap-2">
            <Phone size={15} className="mt-0.5 shrink-0 text-mute" />
            <div><Label>Contact</Label><dd className="font-medium break-all">{item.contact}</dd></div>
          </div>
        </dl>

        {matches.length > 0 && (
          <div className="rounded-md border border-ink bg-lime/25 p-4">
            <p className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider">
              <Sparkles size={14} />Smart Match Suggestions ({matches.length})
            </p>
            <ul className="mt-2.5 flex flex-col gap-2">
              {matches.map(({ item: m, reasons }) => (
                <li key={m.id}>
                  <button
                    onClick={() => onSelectItem(m)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-ink bg-paper px-3 py-2 text-left text-sm transition-all hover:shadow-[3px_3px_0_var(--color-ink)]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{m.name}</p>
                      <p className="truncate text-xs text-mute">{reasons.join(' · ')}</p>
                    </div>
                    <Chip tone="lime">View</Chip>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <Label className="mb-2">Report activity timeline</Label>
          <ol className="relative ml-2 border-l-2 border-ink pl-4">
            {[...item.timeline].reverse().map((ev, idx) => (
              <li key={idx} className="relative pb-3 last:pb-0">
                <span className="absolute -left-[23px] top-1 size-3 rounded-full border-2 border-ink bg-lime" />
                <p className="text-sm">{ev.text}</p>
                <p className="font-mono text-[11px] text-mute">{ev.by} · {fmtDateTime(ev.at)}</p>
              </li>
            ))}
          </ol>
        </div>

        {canNote && item.status !== 'resolved' && (
          <form
            className="flex gap-2 border-t border-line pt-3"
            onSubmit={(e) => {
              e.preventDefault()
              const r = addIdentificationNote(item.id, item.kind, note, me, now)
              if (r.ok) {
                toast.success('Identification note added.')
                setNote('')
              } else toast.error(r.error)
            }}
          >
            <Input
              aria-label="Add identification note"
              placeholder={me.role === 'faculty' ? 'Help identify owner (e.g. SYIT B lab batch)...' : 'Add admin note...'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="submit" aria-label="Post note"><Send size={15} /></Button>
          </form>
        )}

        {isAdmin && item.status !== 'resolved' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-paper-2 p-3">
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck size={15} />
              <span className="font-medium">Admin status:</span>
              <Select
                aria-label="Update item status"
                value={item.status}
                onChange={(e) => {
                  const r = setItemStatus(item.id, item.kind, e.target.value as LofoStatus, me, now)
                  if (r.ok) toast.success('Status updated.')
                  else toast.error(r.error)
                }}
                className="min-h-9 w-40"
              >
                <option value="submitted">Submitted</option>
                <option value="under_review">Under Review</option>
                <option value="possible_match">Possible Match</option>
                <option value="claim_pending">Claim Pending</option>
              </Select>
            </div>
            {!confirmRemove ? (
              <Button size="sm" variant="danger" onClick={() => setConfirmRemove(true)}><Trash2 size={14} />Remove</Button>
            ) : (
              <div className="flex w-full flex-wrap items-center gap-2 pt-2">
                <Input placeholder="Reason for removal" value={removeReason} onChange={(e) => setRemoveReason(e.target.value)} className="min-h-9 flex-1" />
                <Button size="sm" variant="danger" onClick={() => {
                  const r = removeInappropriateReport(item.id, item.kind, removeReason, me, now)
                  if (r.ok) { toast.info('Report removed.'); onClose() } else toast.error(r.error)
                }}>Confirm remove</Button>
                <Button size="sm" onClick={() => setConfirmRemove(false)}>Cancel</Button>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
          <Button onClick={onClose}>Close</Button>
          {item.status !== 'resolved' && (
            <Button variant="primary" onClick={() => onOpenClaim(item)}>
              <CheckCircle2 size={16} />
              {item.kind === 'found' ? 'Claim Item' : 'I Found This / Claim'}
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  )
}

export function LofoClaimModal({
  item,
  onClose,
}: {
  item: LofoItem
  onClose: () => void
}) {
  const me = useMe()
  const now = useNow(30_000)
  const submitClaim = useLofo((s) => s.submitClaim)
  const [proof, setProof] = useState('')
  const [contact, setContact] = useState(me.email)
  const [err, setErr] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const r = submitClaim(item.id, item.kind, proof, contact, me, now)
    if (r.ok) {
      toast.success('Claim request submitted for administrative verification.')
      onClose()
    } else {
      setErr(r.error)
    }
  }

  return (
    <Sheet open onClose={onClose} title={`Claim: ${item.name}`}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <p className="text-sm text-ink-3">
          Claims are reviewed by the Campus Administrator before handover. The item stays listed as <b>Claim Pending</b> until verified.
        </p>
        <Field label="Proof of ownership / identifying details" error={err} hint="Describe unique marks, contents, serial number, or where/when you lost it.">
          {(id) => (
            <Textarea
              id={id}
              value={proof}
              onChange={(e) => { setProof(e.target.value); setErr('') }}
              placeholder="e.g. Has a small smiley sticker on the back cover and my initials inside..."
            />
          )}
        </Field>
        <Field label="Contact email or phone">
          {(id) => <Input id={id} value={contact} onChange={(e) => setContact(e.target.value)} />}
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Submit Claim Request</Button>
        </div>
      </form>
    </Sheet>
  )
}

export function LofoEditModal({
  item,
  onClose,
}: {
  item: LofoItem
  onClose: () => void
}) {
  const me = useMe()
  const now = useNow(30_000)
  const editReport = useLofo((s) => s.editReport)
  const [name, setName] = useState(item.name)
  const [category, setCategory] = useState<LofoCategory>(item.category)
  const [description, setDescription] = useState(item.description)
  const [location, setLocation] = useState(item.location)
  const [date, setDate] = useState(item.date)
  const [contact, setContact] = useState(item.contact)
  const [urgent, setUrgent] = useState(item.urgent)
  const [photo, setPhoto] = useState<string | null>(item.photo)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const r = editReport(item.id, item.kind, { name, category, description, location, date, contact, urgent, photo }, me, now)
    if (r.ok) {
      toast.success('Report updated.')
      onClose()
    } else {
      toast.error(r.error)
    }
  }

  return (
    <Sheet open onClose={onClose} title={`Edit ${item.kind} report`} wide>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Item name">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Category">{(id) => <Select id={id} value={category} onChange={(e) => setCategory(e.target.value as LofoCategory)}>{LOFO_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          <Field label="Location">{(id) => <Select id={id} value={location} onChange={(e) => setLocation(e.target.value)}>{LOFO_LOCATIONS.map((l) => <option key={l}>{l}</option>)}</Select>}</Field>
          <Field label="Date">{(id) => <Input id={id} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        </div>
        <Field label="Description">{(id) => <Textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        <Field label="Contact">{(id) => <Input id={id} value={contact} onChange={(e) => setContact(e.target.value)} />}</Field>
        <div>
          <Label className="mb-1.5">Photo</Label>
          <PhotoPicker value={photo} onChange={setPhoto} label="Change photo" />
        </div>
        {item.kind === 'lost' && (
          <label className="flex min-h-11 items-center gap-2.5 text-sm">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="size-5 accent-ink" />
            Mark as Urgent / Priority Lost Report
          </label>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save Changes</Button>
        </div>
      </form>
    </Sheet>
  )
}
