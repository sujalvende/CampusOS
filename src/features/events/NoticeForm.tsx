import { useState } from 'react'
import { useCampus } from '@/stores/campus'
import { useMe } from '@/lib/hooks'
import type { Notice, NoticeCategory } from '@/types'
import { toLocalInput, HOUR } from '@/lib/time'
import { toast } from '@/stores/toast'
import { Button, Field, Input, Select, Sheet, Textarea } from '@/components/ui'
import { CATS } from './parts'

export default function NoticeForm({ initial, onClose, kind: forcedKind }: { initial?: Notice; onClose: () => void; kind?: 'notice' | 'event' }) {
  const me = useMe()
  const { rooms, saveNotice, nowMs } = useCampus()
  const base = nowMs() + 48 * HOUR
  const [kind, setKind] = useState<'notice' | 'event'>(initial?.kind ?? forcedKind ?? 'event')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [content, setContent] = useState(initial?.content ?? '')
  const [category, setCategory] = useState<NoticeCategory>(initial?.category ?? 'event')
  const [start, setStart] = useState(toLocalInput(initial?.start ?? base))
  const [end, setEnd] = useState(toLocalInput(initial?.end ?? base + 2 * HOUR))
  const [roomId, setRoomId] = useState(initial?.roomId ?? rooms[0].id)
  const [cap, setCap] = useState(initial?.maxCapacity ?? 50)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const r = saveNotice({ id: initial?.id, kind, title, content, category: kind === 'event' && category === 'academic' && !initial ? 'event' : category, start: kind === 'event' ? new Date(start).getTime() : null, end: kind === 'event' ? new Date(end).getTime() : null, roomId: kind === 'event' ? roomId : null, maxCapacity: kind === 'event' ? cap : 0 })
    if (r.ok) { toast.success(initial ? 'Saved.' : me.role === 'admin' ? 'Published.' : 'Submitted for administrator approval.'); onClose() } else toast.error(r.error)
  }
  return (
    <Sheet open onClose={onClose} title={initial ? `Edit ${initial.kind}` : 'Create'} wide>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {!initial && !forcedKind && <Field label="Type">{(id) => <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as 'notice' | 'event')}><option value="event">Event with RSVP</option><option value="notice">Notice</option></Select>}</Field>}
        <Field label="Title">{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={90} />}</Field>
        <Field label="Details">{(id) => <Textarea id={id} value={content} onChange={(e) => setContent(e.target.value)} />}</Field>
        <Field label="Category">{(id) => <Select id={id} value={category} onChange={(e) => setCategory(e.target.value as NoticeCategory)}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
        {kind === 'event' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts">{(id) => <Input id={id} type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
            <Field label="Ends">{(id) => <Input id={id} type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />}</Field>
            <Field label="Venue">{(id) => <Select id={id} value={roomId} onChange={(e) => setRoomId(e.target.value)}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.number} ({r.capacity} seats)</option>)}</Select>}</Field>
            <Field label="Capacity">{(id) => <Input id={id} type="number" min={1} value={cap} onChange={(e) => setCap(Number(e.target.value))} />}</Field>
          </div>
        )}
        <p className="text-xs text-mute">{me.role === 'admin' ? 'Administrator items publish immediately.' : 'Items from club leads are reviewed by an administrator before they go live.'}</p>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">{initial ? 'Save changes' : 'Submit'}</Button></div>
      </form>
    </Sheet>
  )
}
