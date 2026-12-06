import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, CameraOff, ArrowRight } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useTitle } from '@/lib/hooks'
import { Button, Field, Input, PageHeader, Panel } from '@/components/ui'
import { roomParam } from './parts'

interface Detector { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> }
declare global { interface Window { BarcodeDetector?: new (o: { formats: string[] }) => Detector } }

export default function Scan() {
  useTitle('Scan QR')
  const nav = useNavigate()
  const { rooms, tickets } = useCampus()
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [on, setOn] = useState(false)
  const [msg, setMsg] = useState('')
  const [val, setVal] = useState('')
  const [err, setErr] = useState('')

  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setOn(false) }
  useEffect(() => stop, [])

  const resolve = (raw: string) => {
    const s = raw.trim()
    if (!s) return setErr('Enter a room code, ticket code or link.')
    try {
      const u = new URL(s, location.origin)
      const room = u.searchParams.get('room')
      if (u.pathname.includes('/facilities/report') && room) { nav(`/facilities/report${u.search}`); return }
    } catch { /* fall through */ }
    const r = rooms.find((x) => x.number.toLowerCase() === s.toLowerCase() || x.number.replace('-', '').toLowerCase() === s.toLowerCase())
    if (r) { nav(`/facilities/report?building=${roomParam(r.building)}&room=${encodeURIComponent(r.number)}`); return }
    const t = tickets.find((x) => x.code.toLowerCase() === s.replace('#', '').toLowerCase())
    if (t) { nav(`/facilities/ticket/${t.id}`); return }
    setErr(`"${s}" does not match a room, ticket or CampusOS link.`)
  }

  const start = async () => {
    setMsg('')
    if (!navigator.mediaDevices?.getUserMedia || !window.BarcodeDetector) {
      setMsg('Live scanning is not supported in this browser. Use manual entry below.')
      return
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      stream.current = s
      setOn(true)
      requestAnimationFrame(async () => {
        const v = video.current
        if (!v) return
        v.srcObject = s
        await v.play().catch(() => undefined)
        const det = new window.BarcodeDetector!({ formats: ['qr_code'] })
        const loop = async () => {
          if (!stream.current) return
          try { const r = await det.detect(v); if (r[0]) { stop(); resolve(r[0].rawValue); return } } catch { /* keep scanning */ }
          setTimeout(loop, 400)
        }
        loop()
      })
    } catch {
      setMsg('Camera access was denied or unavailable. Enter the code or link manually instead.')
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader index="03" section="Facilities / Scan" title="Scan a room QR" sub="Point the camera at a room's QR sticker, or type the room code." />
      <Panel>
        <div className="grid-paper relative grid aspect-[4/3] place-items-center overflow-hidden rounded-md border border-ink bg-ink">
          {on ? <video ref={video} muted playsInline className="size-full object-cover" aria-label="Camera preview" /> : <div className="text-center text-paper dark-surface"><CameraOff size={32} className="mx-auto text-lime" /><p className="mt-2 text-sm">Camera is off</p></div>}
          {on && <div className="pointer-events-none absolute inset-8 border-2 border-lime" />}
        </div>
        <div className="mt-3 flex gap-2">
          {on ? <Button onClick={stop}>Stop camera</Button> : <Button variant="dark" onClick={start}><Camera size={16} />Start camera</Button>}
        </div>
        {msg && <p role="alert" className="mt-3 rounded-md bg-warn-bg p-3 text-sm">{msg}</p>}
      </Panel>
      <form className="mt-5 rounded-md border border-ink bg-white/60 p-4" onSubmit={(e) => { e.preventDefault(); setErr(''); resolve(val) }}>
        <Field label="Manual code or URL" error={err} hint="Examples: A-204, MNT-9821, or a /facilities/report?... link">{(id) => <Input id={id} value={val} onChange={(e) => setVal(e.target.value)} placeholder="A-204" />}</Field>
        <Button type="submit" variant="primary" className="mt-3">Open <ArrowRight size={15} /></Button>
      </form>
    </div>
  )
}
