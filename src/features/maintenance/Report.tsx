import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Lock, CheckCircle2 } from 'lucide-react'
import { z } from 'zod'
import { useCampus } from '@/stores/campus'
import { useMe, useTitle } from '@/lib/hooks'
import { CATEGORY_LABEL, type MaintenanceCategory, type Priority, type Ticket } from '@/types'
import { toast } from '@/stores/toast'
import { Button, Chip, Field, Mono, PageHeader, Select, Textarea, Panel } from '@/components/ui'
import { PhotoPicker } from './parts'
import { fmtTime } from '@/lib/time'

const FormSchema = z.object({ roomId: z.string().min(1, 'Choose a room'), description: z.string().trim().min(10, 'Describe the issue in at least 10 characters').max(500, 'Keep it under 500 characters') })

export default function Report() {
  useTitle('Report issue')
  const me = useMe()
  const [sp] = useSearchParams()
  const rooms = useCampus((s) => s.rooms)
  const createTicket = useCampus((s) => s.createTicket)
  const b = sp.get('building')?.replace(/_/g, ' ')
  const n = sp.get('room')
  const locked = rooms.find((r) => r.number === n && (!b || r.building === b))
  const [roomId, setRoomId] = useState(locked?.id ?? '')
  const [category, setCategory] = useState<MaintenanceCategory>('it_equipment')
  const [priority, setPriority] = useState<Priority>('medium')
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [blocks, setBlocks] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [done, setDone] = useState<Ticket | null>(null)
  const bad = (n || b) && !locked

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = FormSchema.safeParse({ roomId, description })
    if (!v.success) { setErrors(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message]))); return }
    setErrors({})
    const r = createTicket({ roomId, category, priority, description, photo, blocksRoom: blocks })
    if (r.ok) { setDone(r.data); toast.success(`Ticket ${r.data.code} created.`) } else toast.error(r.error)
  }

  if (done) {
    const room = rooms.find((r) => r.id === done.roomId)!
    return (
      <div className="mx-auto max-w-xl">
        <Panel>
          <div className="flex flex-col items-center py-6 text-center">
            <CheckCircle2 size={44} className="text-ok" />
            <h1 className="mt-3 text-2xl font-bold">Report submitted</h1>
            <p className="mt-1 font-mono text-4xl font-semibold">{done.code}</p>
            <p className="mt-2 text-sm text-ink-3">{room.number} · {CATEGORY_LABEL[done.category]}{done.assignee ? ` · auto-routed to ${done.assignee}` : ''}</p>
            <p className="mt-1 text-sm text-mute">SLA deadline <Mono>{fmtTime(done.slaDeadline)}</Mono> (4-hour demo SLA)</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Link to={`/facilities/ticket/${done.id}`} className="inline-flex min-h-11 items-center rounded-md border border-ink bg-lime px-4 text-sm font-medium">Track ticket</Link>
              <Button onClick={() => { setDone(null); setDescription(''); setPhoto(null); setBlocks(false) }}>Report another</Button>
            </div>
          </div>
        </Panel>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader index="03" section="Facilities / Report" title="Report an issue" sub="Takes under a minute. A maintenance team is routed automatically where possible." />
      {bad && <p role="alert" className="mb-4 rounded-md border border-bad bg-bad-bg p-3 text-sm">We could not find room "{n}" in "{b}". Choose the room manually below.</p>}
      <form onSubmit={submit} noValidate className="flex flex-col gap-5 rounded-md border border-ink bg-white/60 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {locked ? (
            <div className="sm:col-span-2 flex items-center gap-3 rounded-md border border-ink bg-ink p-3 text-paper dark-surface">
              <Lock size={18} className="text-lime" />
              <div className="flex-1"><p className="font-mono text-[11px] uppercase tracking-wider text-lime">Location locked via QR link</p><p className="font-mono text-lg font-semibold">{locked.building} · {locked.number}</p></div>
              <Link to="/facilities/report" className="min-h-11 content-center text-xs underline underline-offset-4">Change</Link>
            </div>
          ) : (
            <div className="sm:col-span-2"><Field label="Room" error={errors.roomId}>{(id) => <Select id={id} value={roomId} onChange={(e) => setRoomId(e.target.value)}><option value="">Select a room</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.building} · {r.number}</option>)}</Select>}</Field></div>
          )}
          <Field label="Issue category">{(id) => <Select id={id} value={category} onChange={(e) => setCategory(e.target.value as MaintenanceCategory)}>{(Object.keys(CATEGORY_LABEL) as MaintenanceCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select>}</Field>
          <Field label="Priority">{(id) => <Select id={id} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>{(['low', 'medium', 'high', 'urgent'] as Priority[]).map((p) => <option key={p}>{p}</option>)}</Select>}</Field>
        </div>
        <Field label="Description" error={errors.description} hint="What is wrong, and where in the room?">{(id) => <Textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Projector shows no signal from the HDMI port" aria-invalid={!!errors.description} />}</Field>
        <div><p className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Photo evidence (optional)</p><PhotoPicker value={photo} onChange={setPhoto} /></div>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={blocks} onChange={(e) => setBlocks(e.target.checked)} className="size-5 accent-ink" />Room is unusable until this is fixed <span className="text-xs text-mute">(takes it out of room search)</span></label>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-sm text-mute">Submitting as <b className="text-ink">{me.fullName}</b></p>
          <Button type="submit" variant="primary" size="lg">Submit report</Button>
        </div>
      </form>
      <div className="mt-3"><Chip tone="info">Demo SLA: 4 hours</Chip></div>
    </div>
  )
}
