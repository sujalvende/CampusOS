import { useRef, useState } from 'react'
import { Download, Upload, RotateCcw, HardDrive, Clock } from 'lucide-react'
import { pickData, STORAGE_KEY, useCampus } from '@/stores/campus'
import { useMe, useTitle } from '@/lib/hooks'
import { ROLE_LABEL } from '@/types'
import { SCHEMA_VERSION } from '@/types'
import { download } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Confirm, Label, Meter, Mono, PageHeader, Panel, Segmented } from '@/components/ui'
import type { Theme } from '@/lib/theme'
import { DemoClockSheet } from '@/components/DemoClock'
import { useNavigate } from 'react-router-dom'

export default function Settings() {
  useTitle('Settings')
  const me = useMe()
  const nav = useNavigate()
  const data = useCampus()
  const file = useRef<HTMLInputElement>(null)
  const [reset, setReset] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const [clock, setClock] = useState(false)
  const [tick, setTick] = useState(0)
  void tick
  let bytes = 0
  try { bytes = (localStorage.getItem(STORAGE_KEY) ?? '').length * 2 } catch { /* blocked */ }
  const quota = 5 * 1024 * 1024
  const photos = data.tickets.filter((t) => t.photo || t.resolutionPhoto).length

  const exp = () => { download(`campusos-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json', JSON.stringify({ app: 'campusos', version: SCHEMA_VERSION, exportedAt: Date.now(), data: pickData(data) }, null, 2)); toast.success('Backup downloaded.') }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader index="07" section="Settings" title="Settings & data" sub="Everything lives in this browser's localStorage." />
      <div className="flex flex-col gap-5">
        <Panel label="Account" title="Demo persona"><p className="text-sm">{me.fullName} · {ROLE_LABEL[me.role]} · <Mono>{me.rollOrStaffId}</Mono></p><Button className="mt-3" onClick={() => nav('/welcome')}>Switch persona</Button></Panel>

        <Panel label="Preferences" title="Display & time">
          <div className="mb-3">
            <Label className="mb-1.5">Theme</Label>
            <Segmented<Theme>
              label="Theme"
              value={data.prefs.theme}
              onChange={data.setTheme}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
              ]}
            />
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-ink" checked={data.prefs.use24h} onChange={(e) => data.setUse24h(e.target.checked)} />Use 24-hour time</label>
          <Button className="mt-2" onClick={() => setClock(true)}><Clock size={16} />Open demo clock</Button>
        </Panel>

        <Panel label="Storage" title="Local storage status" action={<HardDrive size={18} />}>
          <div className="flex justify-between text-sm"><span>{(bytes / 1024).toFixed(1)} KB used</span><span className="text-mute">of ~5 MB browser limit</span></div>
          <div className="mt-2"><Meter value={bytes / quota} tone={bytes / quota > 0.8 ? 'bad' : bytes / quota > 0.5 ? 'warn' : 'ok'} /></div>
          <p className="mt-2 text-xs text-mute">{photos} of 12 photo slots used. Photos are compressed to small JPEGs. If storage fills up, CampusOS warns you and keeps running. Clearing site data erases this demo.</p>
          <Button size="sm" className="mt-2" onClick={() => setTick((t) => t + 1)}>Refresh</Button>
        </Panel>

        <Panel label="Backup" title="Export, import, reset">
          <div className="flex flex-wrap gap-2">
            <Button onClick={exp}><Download size={16} />Export backup (JSON)</Button>
            <Button onClick={() => file.current?.click()}><Upload size={16} />Import backup</Button>
            <Button variant="danger" onClick={() => setReset(true)}><RotateCcw size={16} />Reset demo data</Button>
          </div>
          <input ref={file} type="file" accept="application/json,.json" aria-label="Choose backup file" className="sr-only" tabIndex={-1} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPending(await f.text()) }} />
          <p className="mt-3 text-xs text-mute">Imports are validated before anything is replaced. Never import files you do not trust. Backups contain only demo data, no passwords.</p>
        </Panel>

        <Panel label="Honest limits" title="About this prototype">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-3">
            <li>Data is local to one browser and origin. There is no cross-device sync or real multi-user concurrency. Other tabs on this browser update on a best-effort basis.</li>
            <li>Demo personas replace sign-in. Role checks demonstrate the UX and are not a security boundary.</li>
            <li>Conflict checks run client-side in a single step. They are not database transactions.</li>
            <li>QR passes are plain demo identifiers, not signed credentials. The map is a schematic, not a survey.</li>
          </ul>
          <Label className="mt-4">CampusOS · schema v{SCHEMA_VERSION}</Label>
        </Panel>
      </div>
      <Confirm open={reset} danger title="Reset demo data?" body="All holds, tickets, RSVPs, relocations and settings in this browser will be replaced with the original sample data." confirmLabel="Reset everything" onClose={() => setReset(false)} onConfirm={() => { data.reset(); toast.success('Demo data reset.'); nav('/welcome') }} />
      <Confirm open={pending !== null} title="Replace data with this backup?" body="The file will be validated first. If valid, it replaces everything currently stored in this browser." confirmLabel="Import" onClose={() => setPending(null)} onConfirm={() => { const r = data.importBackup(pending!); r.ok ? toast.success('Backup imported.') : toast.error(r.error) }} />
      <DemoClockSheet open={clock} onClose={() => setClock(false)} />
    </div>
  )
}
