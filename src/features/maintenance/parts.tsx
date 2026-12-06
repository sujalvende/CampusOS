import { useRef } from 'react'
import { ImagePlus, X } from 'lucide-react'
import type { Ticket, Priority } from '@/types'
import { SLA_LABEL, SLA_MS, slaState } from '@/services/tickets'
import { hhmmss } from '@/lib/time'
import { useNow } from '@/lib/hooks'
import { Chip, Meter, Button } from '@/components/ui'
import { compressImage } from '@/lib/util'
import { toast } from '@/stores/toast'

export const roomParam = (building: string) => building.replace(/ /g, '_')
export const PRIORITY_TONE: Record<Priority, 'neutral' | 'info' | 'warn' | 'bad'> = { low: 'neutral', medium: 'info', high: 'warn', urgent: 'bad' }

export function SlaBadge({ t, big }: { t: Ticket; big?: boolean }) {
  const now = useNow()
  const { state, remaining } = slaState(t, now)
  const tone = state === 'met' || state === 'ok' ? 'ok' : state === 'risk' ? 'warn' : 'bad'
  if (big) {
    return (
      <div>
        <p className={`font-mono text-4xl font-medium tabular ${tone === 'bad' ? 'text-bad' : tone === 'warn' ? 'text-warn' : 'text-ok'}`} role="timer">{state === 'met' || state === 'missed' ? SLA_LABEL[state] : `${state === 'overdue' ? '-' : ''}${hhmmss(remaining)}`}</p>
        <div className="mt-2"><Meter value={t.status === 'resolved' ? 1 : remaining / SLA_MS} tone={tone} /></div>
        <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-mute">{SLA_LABEL[state]} · 4-hour demo SLA</p>
      </div>
    )
  }
  return <Chip tone={tone === 'ok' ? 'ok' : tone}>{state === 'met' || state === 'missed' ? SLA_LABEL[state] : `${state === 'overdue' ? 'Overdue ' : ''}${hhmmss(remaining).slice(0, 5)}`}</Chip>
}

export function PhotoPicker({ value, onChange, label = 'Add photo' }: { value: string | null; onChange: (v: string | null) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div>
      <input ref={ref} type="file" accept="image/*" capture="environment" className="sr-only" aria-label={label} tabIndex={-1}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try { onChange(await compressImage(f)) } catch (err) { toast.error((err as Error).message) }
        }} />
      {value ? (
        <div className="relative inline-block">
          <img src={value} alt="Attached evidence" className="max-h-44 rounded-md border border-ink" />
          <button type="button" onClick={() => onChange(null)} aria-label="Remove photo" className="absolute -right-3 -top-3 grid size-10 place-items-center rounded-full border border-ink bg-paper"><X size={16} /></button>
        </div>
      ) : (
        <Button type="button" onClick={() => ref.current?.click()}><ImagePlus size={16} />{label}</Button>
      )}
    </div>
  )
}
