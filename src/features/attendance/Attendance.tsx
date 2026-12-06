import { useMemo, useState } from 'react'
import { Download, CheckCircle2, XCircle, Clock } from 'lucide-react'
import { useCampus } from '@/stores/campus'
import { useMe, useTitle } from '@/lib/hooks'
import { type AttendanceStatus } from '@/types'
import { download, toCsv } from '@/lib/util'
import { Button, Chip, EmptyState, Label, Meter, Mono, PageHeader, Segmented, Select } from '@/components/ui'

type Tab = 'classes' | 'log'

function toneFor(pct: number): 'ok' | 'warn' | 'bad' {
  if (pct >= 75) return 'ok'
  if (pct >= 70) return 'warn'
  return 'bad'
}

function neededFor75(attended: number, total: number) {
  if (total === 0 || attended / total >= 0.75) return 0
  return Math.ceil((0.75 * total - attended) / 0.25)
}

export default function Attendance() {
  useTitle('Attendance')
  const me = useMe()
  const { attendance } = useCampus()

  const [tab, setTab] = useState<Tab>('classes')
  const [courseFilter, setCourseFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all')

  const records = useMemo(
    () => attendance.filter((a) => a.studentId === me.id).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at),
    [attendance, me.id],
  )

  const summary = useMemo(() => {
    const present = records.filter((r) => r.status === 'present').length
    const excused = records.filter((r) => r.status === 'excused').length
    const absent = records.filter((r) => r.status === 'absent').length
    const total = records.length
    const attended = present + excused
    const pct = total ? Math.round((attended / total) * 1000) / 10 : 0
    return { present, excused, absent, total, attended, pct }
  }, [records])

  const byClass = useMemo(() => {
    const map = new Map<string, { code: string; name: string; present: number; excused: number; absent: number; total: number }>()
    for (const r of records) {
      const cur = map.get(r.courseCode) ?? { code: r.courseCode, name: r.courseName, present: 0, excused: 0, absent: 0, total: 0 }
      cur[r.status] += 1
      cur.total += 1
      map.set(r.courseCode, cur)
    }
    return [...map.values()]
      .map((c) => {
        const attended = c.present + c.excused
        const pct = c.total ? Math.round((attended / c.total) * 1000) / 10 : 0
        return { ...c, attended, pct, needed: neededFor75(attended, c.total) }
      })
      .sort((a, b) => a.pct - b.pct || a.code.localeCompare(b.code))
  }, [records])

  const filteredLog = useMemo(
    () => records.filter((r) => (courseFilter === 'all' || r.courseCode === courseFilter) && (statusFilter === 'all' || r.status === statusFilter)),
    [records, courseFilter, statusFilter],
  )

  const exportCsv = () =>
    download(
      'campusos-attendance.csv',
      'text/csv',
      toCsv(records.map((r) => ({ date: r.date, division: r.division, course: r.courseCode, subject: r.courseName, status: r.status, marked_by: r.markedBy }))),
    )

  if (me.role !== 'student') {
    return <EmptyState title="Students only" body="Attendance tracking is only available for student accounts. Switch to Sujal Vende (Student) to view attendance." />
  }

  const tone = toneFor(summary.pct)
  const overallNeeded = neededFor75(summary.attended, summary.total)

  return (
    <div>
      <PageHeader
        index="08"
        section="Attendance"
        title="Attendance tracker"
        sub={`${me.fullName} · ${me.department} · 75% minimum requirement.`}
      >
        <Button size="sm" onClick={exportCsv}><Download size={14} />CSV</Button>
      </PageHeader>

      {/* Total attendance hero */}
      <section className="dark-surface relative mb-6 overflow-hidden rounded-md border border-ink bg-ink p-5 text-paper">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.07]" aria-hidden />
        <div className="relative grid gap-5 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <Label className="text-lime">Total attendance</Label>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <p className="font-display text-5xl font-bold leading-none text-lime sm:text-6xl">{summary.pct}%</p>
              <Chip tone={tone}>{summary.pct >= 75 ? 'On track' : summary.pct >= 70 ? 'Borderline' : 'Below 75%'}</Chip>
            </div>
            <div className="mt-3 max-w-md"><Meter value={summary.pct / 100} tone={tone} /></div>
            <p className="mt-2 text-sm text-paper/75">
              {summary.attended} of {summary.total} sessions attended
              {overallNeeded > 0
                ? ` · Attend the next ${overallNeeded} consecutive class${overallNeeded > 1 ? 'es' : ''} to reach 75%.`
                : ' · Meeting the 75% attendance requirement.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md bg-ink-3 sm:grid-cols-4 lg:grid-cols-2">
            {[
              { l: 'Present', v: summary.present },
              { l: 'Absent', v: summary.absent },
              { l: 'Excused', v: summary.excused },
              { l: 'Total', v: summary.total },
            ].map((x) => (
              <div key={x.l} className="bg-ink-2 p-3">
                <Label className="text-lime">{x.l}</Label>
                <p className="mt-1 font-display text-2xl font-bold">{x.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented<Tab>
          label="Attendance view"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'classes', label: `By class (${byClass.length})` },
            { value: 'log', label: `Session log (${records.length})` },
          ]}
        />
      </div>

      {tab === 'classes' && (
        byClass.length === 0 ? (
          <EmptyState title="No attendance records" body="Attendance marked by faculty will appear here." />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {byClass.map((c) => {
              const ct = toneFor(c.pct)
              return (
                <li key={c.code} className="flex flex-col justify-between gap-3 rounded-md border border-ink bg-white/70 p-4 transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0_var(--color-ink)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Mono className="text-xs font-semibold text-mute">{c.code}</Mono>
                      <h3 className="truncate font-display text-lg font-semibold leading-snug">{c.name}</h3>
                    </div>
                    <Chip tone={ct}>{c.pct}%</Chip>
                  </div>
                  <Meter value={c.pct / 100} tone={ct} />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-3">
                    <span><b>{c.attended}</b>/{c.total} attended ({c.present}P · {c.absent}A{c.excused ? ` · ${c.excused}E` : ''})</span>
                    {c.needed > 0 ? <span className="font-medium text-bad">Need {c.needed} more</span> : <span className="text-ok">Safe</span>}
                  </div>
                  <button
                    onClick={() => { setCourseFilter(c.code); setTab('log') }}
                    className="mt-1 min-h-9 self-start text-xs font-medium underline underline-offset-4 hover:text-ink"
                  >
                    View {c.code} sessions
                  </button>
                </li>
              )
            })}
          </ul>
        )
      )}

      {tab === 'log' && (
        <div>
          <div className="mb-4 flex flex-wrap gap-2">
            <div className="w-44">
              <Select aria-label="Filter by class" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
                <option value="all">All classes</option>
                {byClass.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}
              </Select>
            </div>
            <div className="w-40">
              <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
                <option value="all">All statuses</option>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="excused">Excused</option>
              </Select>
            </div>
          </div>
          {filteredLog.length === 0 ? (
            <EmptyState title="No sessions match" body="Try clearing the class or status filter." />
          ) : (
            <ul className="divide-y divide-line rounded-md border border-ink bg-white/60">
              {filteredLog.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm transition-colors hover:bg-paper-2">
                  <Mono className="w-28 shrink-0 text-xs text-mute">{r.date}</Mono>
                  <div className="min-w-0 basis-full flex-1 sm:basis-auto">
                    <span className="font-semibold">{r.courseCode}</span> · {r.courseName}
                    <span className="block text-xs text-mute">Marked by {r.markedBy} · {r.division}</span>
                  </div>
                  <Chip tone={r.status === 'present' ? 'ok' : r.status === 'excused' ? 'warn' : 'bad'}>
                    {r.status === 'present' ? <CheckCircle2 size={11} /> : r.status === 'excused' ? <Clock size={11} /> : <XCircle size={11} />}
                    {r.status}
                  </Chip>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

    </div>
  )
}
