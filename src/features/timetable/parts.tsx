import { Link } from 'react-router-dom'
import { ArrowRight, Navigation, TriangleAlert } from 'lucide-react'
import type { Room, Slot } from '@/types'
import { dow, fmtHM, hmToMin, MIN, startOfDay } from '@/lib/time'
import { Button, Mono } from '@/components/ui'

export type Phase = 'ongoing' | 'upcoming' | 'done' | 'other'
export function slotPhase(s: Slot, now: number): Phase {
  if (s.dayOfWeek !== dow(now)) return 'other'
  const m = (now - startOfDay(now)) / MIN
  if (s.status === 'cancelled') return 'done'
  if (m >= hmToMin(s.endTime)) return 'done'
  return m >= hmToMin(s.startTime) ? 'ongoing' : 'upcoming'
}

export function RoomChanged({ slot, from, to, compact }: { slot: Slot; from: Room; to: Room; compact?: boolean }) {
  return (
    <div role="alert" className="enter overflow-hidden rounded-md border-2 border-warn bg-warn-bg">
      <div className="flex items-center gap-2 bg-warn px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink"><TriangleAlert size={14} className="blink" />Room changed</div>
      <div className={`flex flex-wrap items-center gap-3 p-3 ${compact ? '' : 'sm:p-4'}`}>
        <p className="flex-1 text-sm">
          <b>{slot.courseCode}</b> moved <Mono className="line-through opacity-60">{from.number}</Mono> <ArrowRight size={13} className="mx-0.5 inline" /> <Mono className="text-base font-semibold">{to.number}</Mono> ({to.building}).
          {slot.relocationReason && <span className="block text-xs text-ink-3">Reason: {slot.relocationReason}</span>}
        </p>
        <Link to={`/map?to=${to.node}&from=${from.node}`} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink bg-ink px-4 text-sm font-medium text-paper"><Navigation size={15} />Navigate to {to.number}</Link>
      </div>
    </div>
  )
}
export const timeRange = (s: Slot) => `${fmtHM(s.startTime)} - ${fmtHM(s.endTime)}`
export { Button }
