import { Link, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowLeft, Download, Printer } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useTitle } from '@/lib/hooks'
import { fmtDateTime } from '@/lib/time'
import { Button, CampusMark, EmptyState, Label, Mono } from '@/components/ui'
import { toast } from '@/stores/toast'

export default function Pass() {
  useTitle('Entry pass')
  const { id } = useParams()
  const me = useMe()
  const { rsvps, notices, rooms, users } = useCampus()
  const r = rsvps.find((x) => x.id === id)
  const n = r && notices.find((x) => x.id === r.eventId)
  if (!r || !n || r.status !== 'confirmed') return <EmptyState title="No active pass" body="This pass does not exist or the RSVP was cancelled."><Link to="/events" className="underline">Back to events</Link></EmptyState>
  const owner = users.find((u) => u.id === r.userId)
  const room = rooms.find((x) => x.id === n.roomId)
  const visible = r.userId === me.id || me.role === 'admin'
  if (!visible) return <EmptyState title="Not your pass" body="Passes can only be viewed by their owner or an administrator." />

  const save = () => {
    const svg = document.getElementById('pass-qr')?.querySelector('svg')
    if (!svg) return
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 520; c.height = 700
      const g = c.getContext('2d')!
      g.fillStyle = '#F4F2EB'; g.fillRect(0, 0, 520, 700)
      g.fillStyle = '#171C1F'; g.fillRect(0, 0, 520, 90)
      g.fillStyle = '#C8F169'; g.font = '600 26px monospace'; g.fillText('CAMPUSOS ENTRY PASS', 28, 55)
      g.fillStyle = '#fff'; g.fillRect(110, 120, 300, 300); g.drawImage(img, 120, 130, 280, 280)
      g.fillStyle = '#171C1F'; g.font = '700 26px sans-serif'; g.fillText(n.title.slice(0, 32), 28, 470)
      g.font = '500 18px monospace'; g.fillText(`SEAT ${r.seat}`, 28, 510); g.fillText(owner?.fullName ?? '', 28, 540); g.fillText(fmtDateTime(n.start!), 28, 570)
      g.fillStyle = '#68727A'; g.font = '13px monospace'; g.fillText('Demo identifier, not a signed credential', 28, 660)
      c.toBlob((b) => { if (!b) return toast.error('Could not create the image.'); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `pass-${r.seat}.png`; a.click() })
    }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
  }

  return (
    <div className="mx-auto max-w-md">
      <Link to={`/events/${n.id}`} className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline print:hidden"><ArrowLeft size={16} />Event</Link>
      <div className="print-area overflow-hidden rounded-lg border-2 border-ink bg-paper">
        <div className="dark-surface flex items-center justify-between bg-ink px-5 py-4 text-paper"><span className="flex items-center gap-2 font-display font-bold"><CampusMark dark size={26} />CampusOS</span><Mono className="text-xs uppercase tracking-widest text-lime">Entry pass</Mono></div>
        <div className="p-6">
          <h1 className="text-2xl font-bold leading-tight">{n.title}</h1>
          <p className="mt-1 text-sm text-mute">{fmtDateTime(n.start!)} · {room?.number}, {room?.building}</p>
          <div id="pass-qr" className="mx-auto my-6 w-fit max-w-full rounded-md border border-ink bg-white p-3 sm:p-4"><QRCodeSVG value={r.qrPayload} size={220} className="h-auto w-full max-w-[196px] sm:max-w-[220px]" level="M" marginSize={0} aria-label="Entry QR code" /></div>
          <div className="grid grid-cols-2 gap-4 border-t border-dashed border-ink pt-4">
            <div><Label>Attendee</Label><p className="font-medium">{owner?.fullName}</p></div>
            <div><Label>Seat</Label><p className="font-mono text-3xl font-semibold leading-none">{r.seat}</p></div>
          </div>
          <p className="mt-4 break-all font-mono text-[10px] text-mute">{r.qrPayload}</p>
          <p className="mt-2 text-[11px] text-mute">Demo identifier. Not cryptographically signed or valid for real entry.</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2 print:hidden"><Button variant="primary" className="flex-1" onClick={save}><Download size={16} />Download PNG</Button><Button className="flex-1" onClick={() => window.print()}><Printer size={16} />Print</Button></div>
    </div>
  )
}
