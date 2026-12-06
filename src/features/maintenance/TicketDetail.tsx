import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Send, ShieldCheck, Lock, Unlock } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useTitle } from '@/lib/hooks'
import { CATEGORY_LABEL, TICKET_STATUSES, can } from '@/types'
import { ASSIGNEES } from '@/services/tickets'
import { fmtDateTime } from '@/lib/time'
import { sampleProof } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Chip, EmptyState, Field, Input, Label, Mono, Panel, Select, Textarea } from '@/components/ui'
import { PRIORITY_TONE, PhotoPicker, SlaBadge } from './parts'

export default function TicketDetail() {
  const { id } = useParams()
  const me = useMe()
  const data = useCampus()
  const t = data.tickets.find((x) => x.id === id)
  useTitle(t?.code ?? 'Ticket')
  const [comment, setComment] = useState('')
  const [proof, setProof] = useState<string | null>(null)
  const [note, setNote] = useState('')
  if (!t) return <EmptyState title="Ticket not found" body="It may have been removed by a data reset."><Link to="/facilities" className="underline">Back to board</Link></EmptyState>
  const room = data.rooms.find((r) => r.id === t.roomId)!
  const reporter = data.users.find((u) => u.id === t.reporterId)
  const manage = can(me.role, 'manageTickets')
  const closed = t.status === 'resolved'
  const others = data.tickets.filter((x) => x.roomId === t.roomId && x.id !== t.id && x.status !== 'resolved' && x.blocksRoom).length
  const res = (r: { ok: boolean; error?: string }, ok: string) => (r.ok ? toast.success(ok) : toast.error((r as { error: string }).error))

  return (
    <div>
      <Link to="/facilities" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"><ArrowLeft size={16} />Board</Link>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <Label>{room.building} · Floor {room.floor} · {CATEGORY_LABEL[t.category]}</Label>
          <h1 className="font-mono text-4xl font-semibold">{t.code}</h1>
        </div>
        <div className="flex flex-wrap gap-2"><Chip tone={PRIORITY_TONE[t.priority]}>{t.priority}</Chip><Chip tone={closed ? 'ok' : 'lime'}>{t.status.replace('_', ' ')}</Chip><Chip tone="ink">{room.number}</Chip></div>
      </header>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-7">
          <Panel label="Report" title="Details">
            <p className="text-sm leading-relaxed">{t.description}</p>
            {t.photo && <img src={t.photo} alt="Reported evidence" className="mt-3 max-h-60 rounded-md border border-ink" />}
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><Label>Reported by</Label><dd>{reporter?.fullName}</dd></div>
              <div><Label>Created</Label><dd><Mono>{fmtDateTime(t.createdAt)}</Mono></dd></div>
              <div><Label>Assignee</Label><dd>{t.assignee ?? 'Unassigned'}</dd></div>
              <div><Label>Room impact</Label><dd className="flex items-center gap-1.5">{t.blocksRoom ? <><Lock size={14} />Blocks room{closed ? ' (released)' : ''}</> : <><Unlock size={14} />Room stays usable</>}</dd></div>
            </dl>
            {t.resolutionPhoto && <div className="mt-4"><Label>Resolution proof</Label><img src={t.resolutionPhoto} alt="Resolution proof" className="mt-1 max-h-60 rounded-md border border-ink" /></div>}
          </Panel>

          <Panel label="History" title="Status timeline">
            <ol className="relative ml-2 border-l-2 border-ink pl-5">
              {[...t.timeline].reverse().map((e, i) => (
                <li key={i} className="relative pb-4 last:pb-0">
                  <span className="absolute -left-[27px] top-1 size-3 rounded-full border-2 border-ink bg-lime" />
                  <p className="text-sm">{e.text}</p><p className="font-mono text-[11px] text-mute">{e.by} · {fmtDateTime(e.at)}</p>
                </li>
              ))}
            </ol>
            <form className="mt-4 flex gap-2 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); const r = data.commentTicket(t.id, comment); res(r, 'Comment added.'); if (r.ok) setComment('') }}>
              <Input aria-label="Add a comment" placeholder="Add a comment" value={comment} onChange={(e) => setComment(e.target.value)} />
              <Button type="submit" aria-label="Send comment"><Send size={16} /></Button>
            </form>
          </Panel>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <Panel dark label="Service level" title="SLA countdown"><SlaBadge t={t} big /></Panel>
          <Panel label="Work" title="Manage ticket">
            {!manage ? (
              <p className="flex items-start gap-2 text-sm text-ink-3"><ShieldCheck size={18} className="mt-0.5 shrink-0" />Only maintenance staff and administrators can assign, update or resolve tickets. Switch persona to try it. {me.role === 'faculty' && 'Faculty cannot resolve tickets.'}</p>
            ) : closed ? <p className="text-sm text-ok">This ticket is resolved.</p> : (
              <div className="flex flex-col gap-4">
                <Field label="Assign to">{(fid) => <Select id={fid} value={t.assignee ?? ''} onChange={(e) => res(data.updateTicket(t.id, { assignee: e.target.value || null }), 'Assignment updated.')}><option value="">Unassigned</option>{ASSIGNEES.map((a) => <option key={a}>{a}</option>)}</Select>}</Field>
                <div>
                  <Label className="mb-1.5">Progress</Label>
                  <div className="flex flex-wrap gap-2">
                    {TICKET_STATUSES.filter((s) => s !== 'resolved').map((s) => <Button key={s} size="sm" variant={t.status === s ? 'dark' : 'outline'} aria-pressed={t.status === s} onClick={() => res(data.updateTicket(t.id, { status: s }), `Moved to ${s.replace('_', ' ')}.`)}>{s.replace('_', ' ')}</Button>)}
                  </div>
                </div>
                <div className="border-t border-line pt-4">
                  <Label className="mb-1.5">Resolve with proof</Label>
                  <PhotoPicker value={proof} onChange={setProof} label="Upload proof photo" />
                  {!proof && <button type="button" className="mt-2 min-h-9 text-xs underline underline-offset-4" onClick={() => setProof(sampleProof(t.code))}>No camera? Use a demo proof image</button>}
                  <Textarea aria-label="Resolution note" className="mt-3 min-h-16" placeholder="What was done?" value={note} onChange={(e) => setNote(e.target.value)} />
                  {t.blocksRoom && <p className="mt-2 text-xs text-ink-3">{others ? `${room.number} will stay in maintenance: ${others} other blocking issue${others > 1 ? 's' : ''} remain.` : `Resolving releases ${room.number} back to service.`}</p>}
                  <Button variant="primary" className="mt-3 w-full" onClick={() => { const r = data.resolveTicket(t.id, proof ?? '', note); res(r, `${t.code} resolved.${t.blocksRoom && !others ? ` ${room.number} released.` : ''}`); if (r.ok) setProof(null) }}>Mark resolved</Button>
                </div>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
