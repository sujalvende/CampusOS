import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Timer, X, Navigation } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useNow } from '@/lib/hooks'
import { HOUR, fmtTime, mmss } from '@/lib/time'
import { activeHoldFor } from '@/services/rooms'
import { toast } from '@/stores/toast'
import { Button, Label, Meter, Mono } from '@/components/ui'

export function ActiveHold({ dark }: { dark?: boolean }) {
  const me = useMe()
  const now = useNow()
  const { bookings, rooms, cancelBooking } = useCampus()
  const hold = activeHoldFor({ bookings } as never, me.id, now)
  if (!hold) return null
  const room = rooms.find((r) => r.id === hold.roomId)!
  const left = hold.end - now
  return (
    <div className={`flex flex-col gap-3 rounded-md border p-4 sm:flex-row sm:items-center ${dark ? 'border-ink-3 bg-ink-2' : 'border-ink bg-lime'}`}>
      <div className="flex-1">
        <Label className={dark ? 'text-lime' : 'text-ink'}>Your active hold</Label>
        <p className="font-display text-2xl font-bold">{room.number} <span className="text-sm font-medium opacity-70">{room.building} · Floor {room.floor}</span></p>
        <p className="text-sm opacity-80">Held until <Mono>{fmtTime(hold.end)}</Mono>. Released automatically when the timer ends.</p>
        <div className="mt-2 max-w-xs"><Meter value={left / HOUR} tone={left < 10 * 60000 ? 'bad' : 'ok'} /></div>
      </div>
      <p className="font-mono text-4xl font-medium tabular" aria-label={`${mmss(left)} remaining`} role="timer">{mmss(left)}</p>
      <div className="flex gap-2">
        <Link to={`/map?to=${room.node}`} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink bg-paper px-4 text-sm font-medium text-ink"><Navigation size={15} />Navigate</Link>
        <Button variant="dark" onClick={() => { cancelBooking(hold.id); toast.info(`${room.number} released.`) }}><X size={15} />Release</Button>
      </div>
    </div>
  )
}

/** Mounted once in the shell: announces when the current user's hold expires. */
export function HoldWatcher() {
  const me = useMe()
  const now = useNow()
  const bookings = useCampus((s) => s.bookings)
  const rooms = useCampus((s) => s.rooms)
  const seen = useRef<Set<string>>(new Set())
  useEffect(() => {
    for (const b of bookings) {
      if (b.userId === me.id && b.status === 'approved' && b.end <= now && b.purpose.startsWith('Quick Hold') && now - b.end < 5 * 60000 && !seen.current.has(b.id)) {
        seen.current.add(b.id)
        toast.info(`Your hold on ${rooms.find((r) => r.id === b.roomId)?.number} expired and the room was released.`)
      }
    }
  }, [now, bookings, me.id, rooms])
  return null
}
export { Timer }
