import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Shell from '@/components/Shell'
import { Toaster } from '@/components/ui'
import { toast } from '@/stores/toast'
import { wasRecovered, useCampus } from '@/stores/campus'
import { applyTheme } from '@/lib/theme'
import Welcome from '@/features/Welcome'
import Dashboard from '@/features/dashboard/Dashboard'
import Rooms from '@/features/rooms/Rooms'
import Timetable from '@/features/timetable/Timetable'
import Attendance from '@/features/attendance/Attendance'
import Lofo from '@/features/lofo/Lofo'
import Facilities from '@/features/maintenance/Facilities'
import Report from '@/features/maintenance/Report'
import Scan from '@/features/maintenance/Scan'
import TicketDetail from '@/features/maintenance/TicketDetail'
import Events from '@/features/events/Events'
import EventDetail from '@/features/events/EventDetail'
import Pass from '@/features/events/Pass'
import CampusMap from '@/features/map/CampusMap'
import Admin from '@/features/admin/Admin'
import Settings from '@/features/settings/Settings'

export default function App() {
  const theme = useCampus((s) => s.prefs.theme)
  useEffect(() => {
    if (wasRecovered()) toast.info('Saved data was invalid or out of date, so the demo was reset to a clean state.')
  }, [])
  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/welcome" element={<Welcome />} />
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="rooms" element={<Rooms />} />
          <Route path="timetable" element={<Timetable />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="dashboard/lofo" element={<Lofo />} />
          <Route path="lofo" element={<Navigate to="/dashboard/lofo" replace />} />
          <Route path="facilities" element={<Facilities />} />
          <Route path="facilities/report" element={<Report />} />
          <Route path="facilities/scan" element={<Scan />} />
          <Route path="facilities/ticket/:id" element={<TicketDetail />} />
          <Route path="events" element={<Events />} />
          <Route path="events/pass/:id" element={<Pass />} />
          <Route path="events/:id" element={<EventDetail />} />
          <Route path="map" element={<CampusMap />} />
          <Route path="admin" element={<Admin />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
