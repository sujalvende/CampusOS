export const MIN = 60_000
export const HOUR = 3_600_000
export const pad = (n: number) => String(n).padStart(2, '0')
export const hmToMin = (s: string) => {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + m
}
export const dow = (ms: number) => {
  const d = new Date(ms).getDay()
  return d === 0 ? 7 : d
}
export const startOfDay = (ms: number) => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
export const slotInterval = (startTime: string, endTime: string, dayMs: number) => {
  const s = startOfDay(dayMs)
  return { start: s + hmToMin(startTime) * MIN, end: s + hmToMin(endTime) * MIN }
}
export const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1
let use24 = true
export const setUse24h = (v: boolean) => { use24 = v }
export const fmtTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: !use24 })
export const fmtHM = (s: string) => {
  const [h, m] = s.split(':').map(Number)
  return fmtTime(new Date(2000, 0, 1, h, m).getTime())
}
export const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
export const fmtDateTime = (ms: number) => `${fmtDate(ms)}, ${fmtTime(ms)}`
export const mmss = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000))
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`
}
export const hhmmss = (ms: number) => {
  const t = Math.floor(Math.abs(ms) / 1000)
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`
}
export const rel = (ms: number, now: number) => {
  const d = Math.round((now - ms) / MIN)
  if (Math.abs(d) < 1) return 'just now'
  const a = Math.abs(d)
  const t = a < 60 ? `${a}m` : a < 1440 ? `${Math.floor(a / 60)}h` : `${Math.floor(a / 1440)}d`
  return d > 0 ? `${t} ago` : `in ${t}`
}
export const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const toLocalInput = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
