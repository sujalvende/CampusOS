import type { Data, Room, RoomStatus, Slot, Booking, Ticket } from '@/types'
import { HOUR, MIN, dow, overlaps, slotInterval, startOfDay } from '@/lib/time'

export interface Busy { start: number; end: number; kind: 'class' | 'booking'; label: string; slot?: Slot; booking?: Booking }

export const blockingTickets = (d: Data, roomId: string): Ticket[] =>
  d.tickets.filter((t) => t.roomId === roomId && t.status !== 'resolved' && t.blocksRoom)

export const isMaintenance = (d: Data, room: Room) => room.outOfService || blockingTickets(d, room.id).length > 0

export function busyIntervals(d: Data, roomId: string, dayMs: number): Busy[] {
  const out: Busy[] = []
  for (const s of d.slots) {
    if (s.roomId !== roomId || s.status === 'cancelled' || s.dayOfWeek !== dow(dayMs)) continue
    const i = slotInterval(s.startTime, s.endTime, dayMs)
    out.push({ ...i, kind: 'class', label: `${s.courseCode} ${s.courseName}`, slot: s })
  }
  for (const b of d.bookings) {
    if (b.roomId !== roomId || b.status !== 'approved') continue
    out.push({ start: b.start, end: b.end, kind: 'booking', label: b.purpose, booking: b })
  }
  return out.sort((a, b) => a.start - b.start)
}

export interface RoomState {
  status: RoomStatus
  conflict?: Busy
  /** time the room is next free (null when free now) */
  freeAt: number | null
  /** time the room next becomes busy after now (null = free rest of the day) */
  busyAt: number | null
  freeForMin: number | null
}

/** Interval-overlap availability for [from, until). */
export function roomState(d: Data, room: Room, from: number, until: number): RoomState {
  if (isMaintenance(d, room)) return { status: 'maintenance', freeAt: null, busyAt: null, freeForMin: 0 }
  const busy = busyIntervals(d, room.id, from)
  const hit = busy.find((b) => overlaps(from, until, b.start, b.end))
  const nextBusy = busy.find((b) => b.start > from)
  if (!hit) {
    return { status: 'available', freeAt: null, busyAt: nextBusy?.start ?? null, freeForMin: nextBusy ? Math.floor((nextBusy.start - from) / MIN) : null }
  }
  let freeAt = hit.end
  for (const b of busy) if (b.start <= freeAt && b.end > freeAt) freeAt = b.end
  return { status: hit.kind === 'class' ? 'occupied' : 'reserved', conflict: hit, freeAt, busyAt: null, freeForMin: 0 }
}

export const activeHoldFor = (d: Data, userId: string, now: number) =>
  d.bookings.find((b) => b.userId === userId && b.status === 'approved' && b.end > now && b.purpose.startsWith('Quick Hold'))

export function relocationCandidates(d: Data, slot: Slot, dayMs: number) {
  const targetDayMs = startOfDay(dayMs) + (slot.dayOfWeek - dow(dayMs)) * 24 * HOUR
  const i = slotInterval(slot.startTime, slot.endTime, targetDayMs)
  return d.rooms
    .filter((r) => r.id !== slot.roomId)
    .map((r) => {
      let reason = ''
      if (isMaintenance(d, r)) reason = 'Under maintenance'
      else if (r.capacity < slot.students) reason = `Capacity ${r.capacity} < ${slot.students} students`
      else if (slot.needsProjector && !r.hasProjector) reason = 'No projector'
      else {
        const c = busyIntervals(d, r.id, targetDayMs).find((b) => overlaps(i.start, i.end, b.start, b.end))
        if (c) reason = c.kind === 'class' ? `Busy: ${c.slot!.courseCode}` : 'Reserved by a booking'
      }
      return { room: r, ok: !reason, reason }
    })
    .sort((a, b) => Number(b.ok) - Number(a.ok) || a.room.capacity - b.room.capacity)
}
export { HOUR }
