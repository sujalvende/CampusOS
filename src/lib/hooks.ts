import { useEffect, useState } from 'react'
import { useCampus } from '@/stores/campus'

/** Demo-clock-aware "now" that ticks every second. */
export function useNow(intervalMs = 1000) {
  const offset = useCampus((s) => s.clock.offsetMs)
  const [now, setNow] = useState(() => Date.now() + offset)
  useEffect(() => {
    setNow(Date.now() + offset)
    const t = setInterval(() => setNow(Date.now() + offset), intervalMs)
    return () => clearInterval(t)
  }, [offset, intervalMs])
  return now
}
export function useMe() {
  const id = useCampus((s) => s.currentUserId)
  const users = useCampus((s) => s.users)
  return users.find((u) => u.id === id) ?? users[0]
}
export function useTitle(t: string) {
  useEffect(() => { document.title = `${t} · CampusOS` }, [t])
}
export function useOnline() {
  const [on, set] = useState(navigator.onLine)
  useEffect(() => {
    const a = () => set(true), b = () => set(false)
    window.addEventListener('online', a); window.addEventListener('offline', b)
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b) }
  }, [])
  return on
}
