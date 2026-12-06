import { useState } from 'react'
import { Clock } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { previewBase } from '@/data/seed'
import { useNow } from '@/lib/hooks'
import { fmtDate, fmtTime, HOUR, MIN, pad, startOfDay } from '@/lib/time'
import { Button, Input, Label, Sheet, Field } from './ui'

export function DemoClockButton() {
  const [open, setOpen] = useState(false)
  const now = useNow()
  const clock = useCampus((s) => s.clock)
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-2 rounded-md border border-line bg-white/60 px-2.5 text-xs hover:border-ink" aria-label={`Demo clock: ${fmtTime(now)}. Open clock controls`}>
        <Clock size={15} />
        <span className="font-mono tabular text-sm font-medium">{fmtTime(now)}</span>
        <span className="hidden font-mono text-[10px] uppercase tracking-wider text-mute sm:inline">{clock.mode === 'real' ? 'live' : 'demo'}</span>
      </button>
      <DemoClockSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}

export function DemoClockSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const now = useNow()
  const { clock, setClock } = useCampus()
  const [time, setTime] = useState('10:15')
  const shift = (ms: number) => setClock('preview', clock.offsetMs + ms)
  const setTod = () => {
    const [h, m] = time.split(':').map(Number)
    if (Number.isNaN(h)) return
    const target = startOfDay(now) + h * HOUR + m * MIN
    setClock('preview', target - Date.now())
  }
  return (
    <Sheet open={open} onClose={onClose} title="Demo clock">
      <p className="text-sm text-ink-3">Jump through time to test ongoing classes, expiring holds and SLA countdowns. This only affects this browser demo.</p>
      <div className="mt-4 rounded-md border border-ink bg-ink p-4 text-paper dark-surface">
        <Label className="text-lime">{clock.mode === 'real' ? 'Real time' : 'Preview schedule time'}</Label>
        <p className="font-mono text-4xl font-medium tabular">{fmtTime(now)}</p>
        <p className="text-sm text-paper/70">{fmtDate(now)}</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="primary" onClick={() => setClock('preview', previewBase() - Date.now())}>Seed day · Mon 10:15</Button>
        <Button onClick={() => setClock('real', 0)}>Real time</Button>
        <Button onClick={() => shift(15 * MIN)}>+15 min</Button>
        <Button onClick={() => shift(HOUR)}>+1 hour</Button>
        <Button onClick={() => shift(-15 * MIN)}>-15 min</Button>
        <Button onClick={() => shift(4 * HOUR)}>+4 hours (SLA)</Button>
      </div>
      <div className="mt-4 flex items-end gap-2">
        <div className="flex-1"><Field label="Set time of day">{(id) => <Input id={id} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}</Field></div>
        <Button onClick={setTod}>Set {pad(Number(time.split(':')[0] || 0))}:{time.split(':')[1] ?? '00'}</Button>
      </div>
    </Sheet>
  )
}
