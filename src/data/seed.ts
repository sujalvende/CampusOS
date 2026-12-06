import { type AttendanceRecord, type AttendanceStatus, type Data, SCHEMA_VERSION } from '@/types'
import { HOUR, MIN, pad, startOfDay } from '@/lib/time'
import { buildCollegeSlots } from './timetableData'

export const IDS = {
  aarav: 'u_aarav', meera: 'u_meera', rohan: 'u_rohan', suresh: 'u_suresh', admin: 'u_admin',
}

/** Monday of the current week at 10:15 – the seeded "CS-302 ongoing" moment. */
export function previewBase() {
  const d = new Date()
  const day = d.getDay() === 0 ? 7 : d.getDay()
  d.setDate(d.getDate() - (day - 1))
  d.setHours(10, 15, 0, 0)
  return d.getTime()
}

export function createSeed(): Data {
  const base = previewBase()
  const day0 = startOfDay(base)
  const at = (days: number, h: number, m = 0) => day0 + days * 24 * HOUR + h * HOUR + m * MIN
  const room = (id: string, building: string, floor: number, number: string, capacity: number, hasProjector: boolean, node: string) => ({
    id, building, floor, number, capacity, hasProjector, hasWhiteboard: true, outOfService: false, node,
  })
  const hist = (t: number, by: string, text: string) => ({ at: t, by, text })
  const dayStr = (offsetDays: number) => {
    const d = new Date(day0 + offsetDays * 24 * HOUR)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  const att = (idx: number, code: string, name: string, offsetDays: number, status: AttendanceStatus, markedBy: string): AttendanceRecord => ({
    id: `att_${idx}`,
    studentId: IDS.aarav,
    courseCode: code,
    courseName: name,
    division: 'SYIT B',
    date: dayStr(offsetDays),
    status,
    markedBy,
    at: day0 + offsetDays * 24 * HOUR + 10 * HOUR,
  })
  const attendance: AttendanceRecord[] = [
    att(1, 'AE', 'Applied Electronics', -14, 'present', 'Pramila'),
    att(2, 'AE', 'Applied Electronics', -12, 'present', 'Pramila'),
    att(3, 'AE', 'Applied Electronics', -11, 'present', 'Pramila'),
    att(4, 'AE', 'Applied Electronics', -7, 'absent', 'Pramila'),
    att(5, 'AE', 'Applied Electronics', -5, 'present', 'Pramila'),
    att(6, 'AE', 'Applied Electronics', -4, 'present', 'Pramila'),
    att(7, 'SE', 'Software Engineering', -12, 'present', 'Nibha'),
    att(8, 'SE', 'Software Engineering', -10, 'present', 'Nibha'),
    att(9, 'SE', 'Software Engineering', -5, 'present', 'Nibha'),
    att(10, 'SE', 'Software Engineering', -3, 'present', 'Nibha'),
    att(11, 'CN', 'Computer Networks', -14, 'present', 'Tejashree'),
    att(12, 'CN', 'Computer Networks', -13, 'absent', 'Tejashree'),
    att(13, 'CN', 'Computer Networks', -11, 'present', 'Tejashree'),
    att(14, 'CN', 'Computer Networks', -7, 'present', 'Tejashree'),
    att(15, 'CN', 'Computer Networks', -6, 'present', 'Tejashree'),
    att(16, 'CN', 'Computer Networks', -4, 'absent', 'Tejashree'),
    att(17, 'CJ', 'Core Java', -13, 'present', 'Neha'),
    att(18, 'CJ', 'Core Java', -11, 'present', 'Neha'),
    att(19, 'CJ', 'Core Java', -9, 'present', 'Neha'),
    att(20, 'CJ', 'Core Java', -6, 'present', 'Neha'),
    att(21, 'CJ', 'Core Java', -4, 'excused', 'Neha'),
    att(22, 'CJ', 'Core Java', -2, 'present', 'Neha'),
    att(23, 'CEP', 'Community Engagement Project', -14, 'present', 'Anwar'),
    att(24, 'CEP', 'Community Engagement Project', -12, 'present', 'Anwar'),
    att(25, 'CEP', 'Community Engagement Project', -7, 'present', 'Anwar'),
    att(26, 'CEP', 'Community Engagement Project', -5, 'present', 'Anwar'),
    att(27, 'EI', 'Environmental & IT', -12, 'absent', 'Bilal'),
    att(28, 'EI', 'Environmental & IT', -10, 'present', 'Bilal'),
    att(29, 'EI', 'Environmental & IT', -5, 'absent', 'Bilal'),
    att(30, 'EI', 'Environmental & IT', -3, 'present', 'Bilal'),
    att(31, 'EI', 'Environmental & IT', -1, 'present', 'Bilal'),
    att(32, 'CG', 'Computer Graphics', -13, 'present', 'Umar'),
    att(33, 'CG', 'Computer Graphics', -10, 'present', 'Umar'),
    att(34, 'CG', 'Computer Graphics', -6, 'absent', 'Umar'),
    att(35, 'CG', 'Computer Graphics', -3, 'present', 'Umar'),
    att(36, 'CC', 'Co-Curricular / Cloud Computing', -14, 'present', 'Neha'),
    att(37, 'CC', 'Co-Curricular / Cloud Computing', -11, 'present', 'Neha'),
    att(38, 'CC', 'Co-Curricular / Cloud Computing', -7, 'present', 'Neha'),
    att(39, 'CC', 'Co-Curricular / Cloud Computing', -4, 'present', 'Neha'),
    att(40, 'HRMM', 'Human Resource Management', -10, 'present', 'Farheen'),
    att(41, 'HRMM', 'Human Resource Management', -3, 'absent', 'Farheen'),
    att(42, 'HRMM', 'Human Resource Management', -1, 'absent', 'Farheen'),
    att(43, 'ENGLISH', 'English Communication', -9, 'present', 'Shaoli'),
    att(44, 'ENGLISH', 'English Communication', -2, 'present', 'Shaoli'),
  ]

  return {
    schemaVersion: SCHEMA_VERSION,
    currentUserId: null,
    users: [
      { id: IDS.aarav, email: 'sujal.vende@campus.edu', fullName: 'Sujal Vende', role: 'student', department: 'Information Technology · SYIT B', rollOrStaffId: 'SYIT-B-01', createdAt: base },
      { id: IDS.meera, email: 'vidula.kulkarni@campus.edu', fullName: 'Prof. Vidula Kulkarni', role: 'faculty', department: 'IT & CS (Department Head)', rollOrStaffId: 'HOD-IT-101', createdAt: base },
      { id: IDS.rohan, email: 'rohan.hack@campus.edu', fullName: 'Rohan Kulkarni', role: 'club_lead', department: 'Information Technology', rollOrStaffId: 'IT2024-112', createdAt: base },
      { id: IDS.suresh, email: 'suresh.maint@campus.edu', fullName: 'Suresh Patil', role: 'maintenance', department: 'Facilities & Estate', rollOrStaffId: 'MNT-8801', createdAt: base },
      { id: IDS.admin, email: 'principal.rose@campus.edu', fullName: 'Principal Rose', role: 'admin', department: 'Principal Office', rollOrStaffId: 'PRIN-0001', createdAt: base },
    ],
    rooms: [
      room('r_104', 'Block A', 1, '104', 65, true, 'N_A_104'),
      room('r_105', 'Block A', 1, '105', 65, true, 'N_A_105'),
      room('r_106', 'Block A', 1, '106', 65, true, 'N_A_106'),
      room('r_107', 'Block A', 2, '107', 65, true, 'N_A_107'),
      room('r_108', 'Block A', 2, '108', 65, true, 'N_A_108'),
      room('r_109', 'Block A', 2, '109', 65, true, 'N_A_109'),
      room('r_110', 'Block A', 2, '110', 65, true, 'N_A_110'),
      room('r_607', 'Block A', 3, '607', 60, true, 'N_A_607'),
      room('r_g6', 'Block A', 1, 'G6', 80, true, 'N_A_G6'),
      room('r_lab1', 'Block B', 1, 'Lab 1', 40, true, 'N_B_LAB1'),
      room('r_lab2', 'Block B', 1, 'Lab 2', 40, true, 'N_B_LAB2'),
      room('r_lab3', 'Block B', 2, 'Lab 3', 40, true, 'N_B_LAB3'),
      room('r_elec', 'Block B', 2, 'Elec Lab', 35, true, 'N_B_ELEC'),
      { ...room('r_sports', 'Central', 1, 'Sports Ground', 150, false, 'N_SPORTS'), hasWhiteboard: false },
      room('r_a102', 'Block A', 1, 'A-102', 60, true, 'N_A_102'),
      room('r_a204', 'Block A', 2, 'A-204', 120, true, 'N_A_204'),
      { ...room('r_a301', 'Block A', 3, 'A-301', 40, false, 'N_A_301') },
      room('r_b105', 'Block B', 1, 'B-105', 80, true, 'N_B_105'),
      room('r_aud', 'Central', 1, 'Main Auditorium', 500, true, 'N_AUD'),
      room('r_lib', 'Library', 2, 'Central Library Seminar Hall', 50, true, 'N_LIB_SEM'),
    ],
    slots: buildCollegeSlots(IDS.aarav, IDS.meera),
    bookings: [
      { id: 'b_demo1', roomId: 'r_lib', userId: IDS.rohan, start: base + 45 * MIN, end: base + 105 * MIN, purpose: 'Hackathon planning (demo booking)', status: 'approved', createdAt: base - HOUR },
    ],
    notices: [
      { id: 'n_summit', kind: 'event', authorId: IDS.rohan, title: 'AI & Robotics Campus Summit', content: 'A full-day summit with keynotes, live robotics demos and a student poster session. Entry is by QR pass at the north doors of the Main Auditorium.', category: 'event', start: at(3, 10), end: at(3, 16), roomId: 'r_aud', maxCapacity: 500, preRegistered: 312, approval: 'approved', createdAt: base - 30 * HOUR, demo: true },
      { id: 'n_hack', kind: 'event', authorId: IDS.rohan, title: 'HackNite: 24-hour Build Sprint', content: 'Teams of up to four build something useful for campus life in 24 hours. Snacks, mentors and power strips provided. Seats are limited, so a waitlist runs if the room fills.', category: 'event', start: at(5, 18), end: at(6, 18), roomId: 'r_lib', maxCapacity: 40, preRegistered: 39, approval: 'approved', createdAt: base - 20 * HOUR, demo: true },
      { id: 'n_open', kind: 'event', authorId: IDS.rohan, title: 'Open Mic Evening', content: 'An informal evening of music, poetry and stand-up in Block B. Awaiting administrator approval.', category: 'event', start: at(8, 17), end: at(8, 19), roomId: 'r_b105', maxCapacity: 80, preRegistered: 0, approval: 'pending', createdAt: base - 2 * HOUR, demo: true },
      { id: 'n_water', kind: 'notice', authorId: IDS.admin, title: 'Water supply interruption in Block B', content: 'Plumbing maintenance will interrupt water in Block B washrooms between 14:00 and 16:00 today. Use Block A facilities on Floor 1 in the meantime.', category: 'urgent', start: null, end: null, roomId: null, maxCapacity: 0, preRegistered: 0, approval: 'approved', createdAt: base - 40 * MIN, demo: true },
      { id: 'n_midsem', kind: 'notice', authorId: IDS.admin, title: 'Mid-semester examination timetable released', content: 'The Computer Science mid-semester timetable is final. Examinations begin the week after next. Carry your ID card; seating plans go up 24 hours ahead.', category: 'academic', start: null, end: null, roomId: null, maxCapacity: 0, preRegistered: 0, approval: 'approved', createdAt: base - 26 * HOUR, demo: true },
      { id: 'n_lib', kind: 'notice', authorId: IDS.admin, title: 'Library extends hours during exam fortnight', content: 'The Central Library will stay open until 23:00 on weekdays. The seminar hall remains bookable for group study.', category: 'administrative', start: null, end: null, roomId: null, maxCapacity: 0, preRegistered: 0, approval: 'approved', createdAt: base - 50 * HOUR, demo: true },
      { id: 'n_cricket', kind: 'notice', authorId: IDS.rohan, title: 'Inter-department cricket trials', content: 'Trials on the main ground this Saturday, 07:00. Bring your own kit; registration closes Friday noon.', category: 'sports', start: null, end: null, roomId: null, maxCapacity: 0, preRegistered: 0, approval: 'approved', createdAt: base - 8 * HOUR, demo: true },
    ],
    rsvps: [],
    tickets: [
      { id: 't_9821', code: 'MNT-9821', reporterId: IDS.meera, roomId: 'r_a301', category: 'it_equipment', priority: 'high', description: 'Smart board does not power on and the ceiling speaker crackles. Room cannot be used for teaching.', photo: null, status: 'in_progress', assignee: 'IT Team', slaDeadline: base - 170 * MIN + 4 * HOUR, resolutionPhoto: null, resolvedAt: null, createdAt: base - 170 * MIN, blocksRoom: true, demo: true,
        timeline: [hist(base - 170 * MIN, 'Prof. Vidula Kulkarni', 'Reported issue'), hist(base - 169 * MIN, 'System', 'Auto-routed to IT Team'), hist(base - 90 * MIN, 'Suresh Patil', 'Started work: diagnosing power supply')] },
      { id: 't_9818', code: 'MNT-9818', reporterId: IDS.aarav, roomId: 'r_b105', category: 'electrical', priority: 'medium', description: 'Two tube lights at the back of the lab flicker constantly.', photo: null, status: 'submitted', assignee: null, slaDeadline: base - 20 * MIN + 4 * HOUR, resolutionPhoto: null, resolvedAt: null, createdAt: base - 20 * MIN, blocksRoom: false, demo: true,
        timeline: [hist(base - 20 * MIN, 'Sujal Vende', 'Reported issue')] },
      { id: 't_9810', code: 'MNT-9810', reporterId: IDS.rohan, roomId: 'r_lib', category: 'plumbing', priority: 'urgent', description: 'Water dripping from the ceiling near the rear door of the seminar hall.', photo: null, status: 'assigned', assignee: 'Suresh Patil', slaDeadline: base - 5 * HOUR + 4 * HOUR, resolutionPhoto: null, resolvedAt: null, createdAt: base - 5 * HOUR, blocksRoom: false, demo: true,
        timeline: [hist(base - 5 * HOUR, 'Rohan Kulkarni', 'Reported issue'), hist(base - 290 * MIN, 'Principal Rose', 'Assigned to Suresh Patil')] },
      { id: 't_9799', code: 'MNT-9799', reporterId: IDS.meera, roomId: 'r_a204', category: 'housekeeping', priority: 'low', description: 'Whiteboard markers and duster missing.', photo: null, status: 'resolved', assignee: 'Housekeeping', slaDeadline: base - 26 * HOUR + 4 * HOUR, resolutionPhoto: null, resolvedAt: base - 24 * HOUR, createdAt: base - 26 * HOUR, blocksRoom: false, demo: true,
        timeline: [hist(base - 26 * HOUR, 'Prof. Vidula Kulkarni', 'Reported issue'), hist(base - 24 * HOUR, 'Suresh Patil', 'Resolved')] },
    ],
    notifications: [
      { id: 'nt1', audience: 'all', title: 'Water supply interruption in Block B', body: 'Urgent notice from Administration.', link: '/events/n_water', at: base - 40 * MIN },
      { id: 'nt2', audience: IDS.suresh, title: 'MNT-9810 is assigned to you', body: 'Urgent plumbing issue in the Library Seminar Hall.', link: '/facilities/ticket/t_9810', at: base - 290 * MIN },
      { id: 'nt3', audience: 'admin', title: 'Event awaiting approval', body: 'Open Mic Evening by Rohan Kulkarni.', link: '/admin', at: base - 2 * HOUR },
    ],
    readNotifs: [],
    activity: [
      { id: 'a1', at: base - 170 * MIN, actorId: IDS.meera, type: 'ticket', summary: 'Prof. Vidula Kulkarni reported MNT-9821 in A-301' },
      { id: 'a2', at: base - 20 * MIN, actorId: IDS.aarav, type: 'ticket', summary: 'Sujal Vende reported MNT-9818 in B-105' },
    ],
    attendance,
    clock: { mode: 'preview', offsetMs: base - Date.now() },
    saved: { rooms: [], slots: [], events: [] },
    recent: [],
    prefs: { use24h: true, theme: 'light' },
    ticketSeq: 9821,
  }
}
