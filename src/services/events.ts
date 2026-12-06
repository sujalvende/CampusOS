import type { Data, Notice, Rsvp } from '@/types'

export const confirmedFor = (d: Data, eventId: string) => d.rsvps.filter((r) => r.eventId === eventId && r.status === 'confirmed')
export const waitlistFor = (d: Data, eventId: string) =>
  d.rsvps.filter((r) => r.eventId === eventId && r.status === 'waitlisted').sort((a, b) => a.createdAt - b.createdAt)
export const allocated = (d: Data, n: Notice) => n.preRegistered + confirmedFor(d, n.id).length
export const seatsLeft = (d: Data, n: Notice) => Math.max(0, n.maxCapacity - allocated(d, n))
export const myRsvp = (d: Data, eventId: string, userId: string): Rsvp | undefined =>
  d.rsvps.find((r) => r.eventId === eventId && r.userId === userId && r.status !== 'cancelled')

export function nextSeat(d: Data, n: Notice) {
  const used = new Set(confirmedFor(d, n.id).map((r) => r.seat))
  for (let s = n.preRegistered + 1; s <= n.maxCapacity; s++) if (!used.has(s)) return s
  return null
}
export const qrPayloadFor = (rsvpId: string, userId: string, eventId: string, ts: number) =>
  `CAMPUSOS-DEMO-PASS|${rsvpId}|${eventId}|${userId}|${ts}`
