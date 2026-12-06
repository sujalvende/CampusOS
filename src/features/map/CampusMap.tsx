import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, Footprints, Minus, Plus, RotateCcw, Flag, MoveUp, Landmark, Route as RouteIcon, Search } from 'lucide-react'
import { EDGES, NODES, nodeById, shortestRoute, type MapNode } from '@/services/navigation'
import { useTitle } from '@/lib/hooks'
import { cn } from '@/lib/util'
import { Button, Chip, EmptyState, Field, Input, Label, Mono, PageHeader, Panel, Select } from '@/components/ui'
import { useCampus } from '@/stores/campus'

const BUILDINGS = [
  { name: 'Block A', x: 20, w: 150, floors: 3 },
  { name: 'Block B', x: 290, w: 170, floors: 2 },
  { name: 'Central', x: 480, w: 120, floors: 1 },
  { name: 'Library', x: 620, w: 130, floors: 2 },
]
const GROUND = 370
const FLOOR_H = 80
const BENDS: Record<string, Array<[number, number]>> = { 'N_A_F2|N_B_F1': [[300, 250]], 'N_B_F1|N_A_F2': [[300, 250]] }

function pointsFor(path: MapNode[]) {
  const pts: Array<[number, number]> = []
  path.forEach((n, i) => {
    if (i > 0) (BENDS[`${path[i - 1].id}|${n.id}`] ?? []).forEach((b) => pts.push(b))
    pts.push([n.x, n.y])
  })
  return pts
}

export default function CampusMap() {
  useTitle('Campus Map')
  const [sp, setSp] = useSearchParams()
  const rooms = useCampus((s) => s.rooms)
  const [from, setFromS] = useState(sp.get('from') && NODES.some((n) => n.id === sp.get('from')) ? sp.get('from')! : 'N_A_LOB')
  const [to, setToS] = useState(sp.get('to') && NODES.some((n) => n.id === sp.get('to')) ? sp.get('to')! : 'N_B_105')
  const [bld, setBld] = useState('Block B')
  const [floor, setFloor] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [q, setQ] = useState('')

  const setFrom = (v: string) => { setFromS(v); setSp({ from: v, to }, { replace: true }) }
  const setTo = (v: string) => { setToS(v); setSp({ from, to: v }, { replace: true }); const n = nodeById(v); setBld(n.building); setFloor(n.floor) }
  const route = useMemo(() => shortestRoute(from, to), [from, to])
  const pts = route ? pointsFor(route.path) : []
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ')
  const len = pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0)
  const dest = nodeById(to)
  const cx = route ? (Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) / 2 : 380
  const cy = route ? (Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))) / 2 : 210
  const w = 760 / zoom
  const h = 420 / zoom
  const vx = Math.max(0, Math.min(760 - w, cx - w / 2))
  const vy = Math.max(0, Math.min(420 - h, cy - h / 2))
  const buildings = BUILDINGS.map((b) => b.name)
  const here = q.trim()
    ? NODES.filter((n) => `${n.label} ${n.building} F${n.floor}`.toLowerCase().includes(q.trim().toLowerCase()))
    : NODES.filter((n) => n.building === bld && n.floor === floor)
  const floorsOf = BUILDINGS.find((b) => b.name === bld)!.floors
  const roomOf = (n: MapNode) => rooms.find((r) => r.node === n.id)

  return (
    <div>
      <PageHeader index="05" section="Campus Map" title="Find your way" sub="Shortest indoor route over the path graph (Dijkstra), with directions, distance and walking time.">
        <Chip tone="warn"><Landmark size={12} />Schematic demo map</Chip>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-8">
          <div className="rounded-md border border-ink bg-white/60 p-3">
            <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <Field label="From">{(id) => <Select id={id} value={from} onChange={(e) => setFrom(e.target.value)}>{NODES.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</Select>}</Field>
              <Button aria-label="Swap start and destination" onClick={() => { setFromS(to); setToS(from); setSp({ from: to, to: from }, { replace: true }) }} className="mx-auto"><ArrowLeftRight size={16} /></Button>
              <Field label="To">{(id) => <Select id={id} value={to} onChange={(e) => setTo(e.target.value)}>{NODES.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</Select>}</Field>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-md border border-ink bg-[#f4f2eb] text-[#171c1f]">
            <div className="grid-paper absolute inset-0 opacity-50" aria-hidden />
            <svg viewBox={`${vx} ${vy} ${w} ${h}`} className="relative block h-auto w-full touch-manipulation" role="img" aria-label={route ? `Route from ${nodeById(from).label} to ${dest.label}, ${route.meters} metres` : 'Campus section map'}>
              <line x1="0" y1={GROUND} x2="760" y2={GROUND} stroke="#171C1F" strokeWidth="2" />
              <rect x="0" y={GROUND} width="760" height="50" fill="#171C1F" fillOpacity="0.05" />
              {BUILDINGS.map((b) => {
                const top = GROUND - b.floors * FLOOR_H
                return (
                  <g key={b.name}>
                    <rect x={b.x} y={top} width={b.w} height={b.floors * FLOOR_H} fill="#fff" fillOpacity={bld === b.name ? 0.95 : 0.6} stroke="#171C1F" strokeWidth={bld === b.name ? 2.5 : 1.5} />
                    {Array.from({ length: b.floors }, (_, i) => {
                      const f = i + 1
                      const y = GROUND - f * FLOOR_H
                      const sel = bld === b.name && floor === f
                      return (
                        <g key={f}>
                          <rect x={b.x} y={y} width={b.w} height={FLOOR_H} fill={sel ? '#C8F169' : 'transparent'} fillOpacity={sel ? 0.4 : 0} stroke="#171C1F" strokeWidth="0.8" className="cursor-pointer" onClick={() => { setBld(b.name); setFloor(f) }} />
                          <text x={b.x + b.w - 6} y={y + 14} textAnchor="end" fontSize="10" fontFamily="IBM Plex Mono" fill="#68727A">F{f}</text>
                        </g>
                      )
                    })}
                    <text x={b.x} y={top - 8} fontSize="12" fontFamily="Space Grotesk" fontWeight="700" fill="#171C1F">{b.name.toUpperCase()}</text>
                  </g>
                )
              })}
              <path d={`M170 250H290`} stroke="#171C1F" strokeWidth="1.2" strokeDasharray="4 3" fill="none" />
              <rect x="170" y="244" width="120" height="12" fill="#fff" fillOpacity="0.8" stroke="#171C1F" strokeWidth="1.2" />
              <text x="230" y="236" textAnchor="middle" fontSize="9" fontFamily="IBM Plex Mono" fill="#68727A">SKYBRIDGE</text>
              {EDGES.map((e) => { const a = nodeById(e.a), b = nodeById(e.b); return <line key={e.a + e.b} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#68727A" strokeOpacity="0.35" strokeDasharray="2 4" /> })}
              {route && <path key={from + to} d={d} className="route-line" style={{ ['--len' as string]: len }} fill="none" stroke="#171C1F" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity="0.95" />}
              {route && <path key={from + to + 'b'} d={d} className="route-line" style={{ ['--len' as string]: len }} fill="none" stroke="#C8F169" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />}
              {NODES.map((n) => {
                const isEnd = n.id === to
                const isStart = n.id === from
                const onRoute = route?.path.some((p) => p.id === n.id)
                return (
                  <g key={n.id} className="cursor-pointer" onClick={() => setTo(n.id)} role="button" aria-label={`Set destination ${n.label}`} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setTo(n.id) }}>
                    {isEnd && <circle cx={n.x} cy={n.y} r="9" fill="#D2442F" opacity="0.5" className="pulse-ring" />}
                    <circle cx={n.x} cy={n.y} r={isEnd || isStart ? 7 : 5} fill={isEnd ? '#D2442F' : isStart ? '#171C1F' : onRoute ? '#C8F169' : '#fff'} stroke="#171C1F" strokeWidth="2" />
                    {(onRoute || n.building === bld) && <text x={n.x} y={n.y + (n.y % 80 !== 10 ? -11 : 18)} textAnchor="middle" fontSize="8.5" fontFamily="IBM Plex Mono" fontWeight="600" fill="#171C1F" stroke="#F4F2EB" strokeWidth="3" paintOrder="stroke">{n.label.replace('Room ', '').replace('Block ', '').replace(/\s*\([^)]*\)/, '')}</text>}
                  </g>
                )
              })}
              <text x="8" y="412" fontSize="9" fontFamily="IBM Plex Mono" fill="#68727A">SCHEMATIC SECTION · NOT TO SCALE · NOT A SURVEY</text>
            </svg>
            <div className="absolute right-2 top-2 flex flex-col overflow-hidden rounded-md border border-[#171c1f] bg-[#f4f2eb] text-[#171c1f]">
              <button aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.5).toFixed(1)))} className="grid size-11 place-items-center hover:bg-[#ebe8de]"><Plus size={16} /></button>
              <button aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))} className="grid size-11 place-items-center border-t border-[#171c1f] hover:bg-[#ebe8de]"><Minus size={16} /></button>
              <button aria-label="Reset zoom" onClick={() => setZoom(1)} className="grid size-11 place-items-center border-t border-[#171c1f] hover:bg-[#ebe8de]"><RotateCcw size={15} /></button>
            </div>
          </div>

          <Panel label="Browse" title="Buildings & floors">
            <div className="relative mb-3">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
              <Input aria-label="Search buildings or rooms" className="pl-9" placeholder="Search room or building (e.g. 104, Lab 2, Block B)" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {!q.trim() && (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Building">{buildings.map((b) => <button key={b} aria-pressed={bld === b} onClick={() => { setBld(b); setFloor(1) }} className={cn('min-h-11 rounded-md border px-3.5 text-sm font-medium', bld === b ? 'border-ink bg-ink text-lime' : 'border-line bg-white hover:border-ink')}>{b}</button>)}</div>
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Floor">{Array.from({ length: floorsOf }, (_, i) => i + 1).map((f) => <button key={f} aria-pressed={floor === f} onClick={() => setFloor(f)} className={cn('min-h-11 min-w-14 rounded-md border px-3 font-mono text-sm', floor === f ? 'border-ink bg-lime' : 'border-line bg-white hover:border-ink')}>F{f}</button>)}</div>
              </>
            )}
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {here.length === 0 ? <li className="col-span-full py-4 text-center text-sm text-mute">No rooms or locations match "{q}".</li> : here.map((n) => {
                const r = roomOf(n)
                return <li key={n.id}><button onClick={() => setTo(n.id)} className={cn('flex min-h-12 w-full items-center gap-3 rounded-md border px-3 text-left text-sm', to === n.id ? 'border-ink bg-lime' : 'border-line bg-white/70 hover:border-ink')}><Flag size={15} className="shrink-0" /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{n.label}</span><span className="block text-xs text-mute">{n.building} · F{n.floor}{r ? ` · ${r.capacity} seats` : ''}</span></span><span className="shrink-0 text-xs underline">Route here</span></button></li>
              })}
            </ul>
          </Panel>
        </div>

        <div className="lg:col-span-4">
          {!route ? <EmptyState title="No route" body="These two points are not connected." /> : route.steps.length === 0 ? <EmptyState title="You are already there" body="Pick a different destination to see directions." /> : (
            <Panel dark label="Route" title="Directions" className="lg:sticky lg:top-24">
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md bg-ink-3">
                <div className="bg-ink-2 p-3"><Label className="text-lime">Distance</Label><p className="font-display text-3xl font-bold">{route.meters}<span className="text-base font-medium text-paper/60"> m</span></p></div>
                <div className="bg-ink-2 p-3"><Label className="text-lime">Walk time</Label><p className="font-display text-3xl font-bold">{route.minutes.toFixed(1)}<span className="text-base font-medium text-paper/60"> min</span></p></div>
              </div>
              <ol className="mt-4 flex flex-col">
                <li className="flex gap-3 pb-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-paper text-ink"><Footprints size={13} /></span><p className="text-sm">Start at <b>{route.path[0].label}</b></p></li>
                {route.steps.map((s, i) => {
                  const last = i === route.steps.length - 1
                  return (
                    <li key={i} className="flex gap-3 border-l border-ink-3 pb-3 pl-0 last:pb-0" style={{ marginLeft: 11 }}>
                      <span className="-ml-3 mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-lime font-mono text-[11px] font-semibold text-ink">{i + 1}</span>
                      <p className="text-sm">{s.text}{last ? <>. <b>{s.to.label}</b> is straight ahead on the left.</> : <> to <b>{s.to.label}</b>.</>}<span className="ml-2 inline-flex items-center gap-1 font-mono text-[11px] text-lime">{s.edge.kind === 'stairs' && <MoveUp size={11} />}{s.m} m</span></p>
                    </li>
                  )
                })}
              </ol>
              <p className="mt-4 flex items-center gap-2 border-t border-ink-3 pt-3 font-mono text-[11px] text-paper/60"><RouteIcon size={13} />{route.path.map((p) => p.id.replace('N_', '')).join(' › ')}</p>
            </Panel>
          )}
        </div>
      </div>
      <span className="hidden"><Mono>{dest.id}</Mono></span>
    </div>
  )
}
