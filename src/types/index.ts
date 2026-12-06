import { z } from 'zod'

export const SCHEMA_VERSION = 4

export const DIVISIONS = ['FYIT A', 'FYIT B', 'SYIT A', 'SYIT B', 'TYIT A', 'TYIT B', 'FYCS', 'SYCS', 'TYCS'] as const
export type Division = (typeof DIVISIONS)[number]

export const RoleSchema = z.enum(['student', 'faculty', 'club_lead', 'admin', 'maintenance'])
export type Role = z.infer<typeof RoleSchema>
export const ROLE_LABEL: Record<Role, string> = {
  student: 'Student',
  faculty: 'Faculty',
  club_lead: 'Club Lead',
  admin: 'Administrator',
  maintenance: 'Maintenance',
}

export const NoticeCategorySchema = z.enum(['academic', 'event', 'urgent', 'sports', 'administrative'])
export type NoticeCategory = z.infer<typeof NoticeCategorySchema>
export const MaintenanceCategorySchema = z.enum(['it_equipment', 'electrical', 'housekeeping', 'plumbing', 'infrastructure'])
export type MaintenanceCategory = z.infer<typeof MaintenanceCategorySchema>
export const CATEGORY_LABEL: Record<MaintenanceCategory, string> = {
  it_equipment: 'IT equipment',
  electrical: 'Electrical',
  housekeeping: 'Housekeeping',
  plumbing: 'Plumbing',
  infrastructure: 'Infrastructure',
}
export const TicketStatusSchema = z.enum(['submitted', 'assigned', 'in_progress', 'resolved'])
export type TicketStatus = z.infer<typeof TicketStatusSchema>
export const TICKET_STATUSES: TicketStatus[] = ['submitted', 'assigned', 'in_progress', 'resolved']
export const PrioritySchema = z.enum(['low', 'medium', 'high', 'urgent'])
export type Priority = z.infer<typeof PrioritySchema>
export const ApprovalSchema = z.enum(['pending', 'approved', 'rejected'])
export type Approval = z.infer<typeof ApprovalSchema>
export const AttendanceStatusSchema = z.enum(['present', 'absent', 'excused'])
export type AttendanceStatus = z.infer<typeof AttendanceStatusSchema>
export type RoomStatus = 'available' | 'occupied' | 'reserved' | 'maintenance'

export const UserSchema = z.object({
  id: z.string(),
  email: z.string(),
  fullName: z.string(),
  role: RoleSchema,
  department: z.string(),
  rollOrStaffId: z.string(),
  synthetic: z.boolean().optional(),
  createdAt: z.number(),
})
export type User = z.infer<typeof UserSchema>

export const RoomSchema = z.object({
  id: z.string(),
  building: z.string(),
  floor: z.number(),
  number: z.string(),
  capacity: z.number(),
  hasProjector: z.boolean(),
  hasWhiteboard: z.boolean(),
  outOfService: z.boolean(),
  node: z.string(),
})
export type Room = z.infer<typeof RoomSchema>

export const SlotSchema = z.object({
  id: z.string(),
  courseCode: z.string(),
  courseName: z.string(),
  section: z.string(),
  facultyId: z.string(),
  roomId: z.string(),
  originalRoomId: z.string(),
  dayOfWeek: z.number(),
  startTime: z.string(),
  endTime: z.string(),
  status: z.enum(['scheduled', 'cancelled', 'relocated']),
  students: z.number(),
  needsProjector: z.boolean(),
  enrolledIds: z.array(z.string()),
  facultyName: z.string().optional(),
  slotKind: z.enum(['lecture', 'lab', 'practical', 'project']).optional(),
  relocationReason: z.string().optional(),
})
export type Slot = z.infer<typeof SlotSchema>

export const BookingSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  userId: z.string(),
  start: z.number(),
  end: z.number(),
  purpose: z.string(),
  status: z.enum(['approved', 'cancelled']),
  createdAt: z.number(),
})
export type Booking = z.infer<typeof BookingSchema>

export const NoticeSchema = z.object({
  id: z.string(),
  kind: z.enum(['notice', 'event']),
  authorId: z.string(),
  title: z.string(),
  content: z.string(),
  category: NoticeCategorySchema,
  start: z.number().nullable(),
  end: z.number().nullable(),
  roomId: z.string().nullable(),
  maxCapacity: z.number(),
  preRegistered: z.number(),
  approval: ApprovalSchema,
  createdAt: z.number(),
  demo: z.boolean().optional(),
})
export type Notice = z.infer<typeof NoticeSchema>

export const RsvpSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  userId: z.string(),
  status: z.enum(['confirmed', 'waitlisted', 'cancelled']),
  seat: z.number().nullable(),
  qrPayload: z.string(),
  checkedIn: z.boolean(),
  createdAt: z.number(),
})
export type Rsvp = z.infer<typeof RsvpSchema>

const TimelineSchema = z.object({ at: z.number(), by: z.string(), text: z.string() })
export const TicketSchema = z.object({
  id: z.string(),
  code: z.string(),
  reporterId: z.string(),
  roomId: z.string(),
  category: MaintenanceCategorySchema,
  priority: PrioritySchema,
  description: z.string(),
  photo: z.string().nullable(),
  status: TicketStatusSchema,
  assignee: z.string().nullable(),
  slaDeadline: z.number(),
  resolutionPhoto: z.string().nullable(),
  resolvedAt: z.number().nullable(),
  createdAt: z.number(),
  blocksRoom: z.boolean(),
  timeline: z.array(TimelineSchema),
  demo: z.boolean().optional(),
})
export type Ticket = z.infer<typeof TicketSchema>

export const NotificationSchema = z.object({
  id: z.string(),
  audience: z.string(),
  title: z.string(),
  body: z.string(),
  link: z.string(),
  at: z.number(),
})
export type AppNotification = z.infer<typeof NotificationSchema>

export const ActivitySchema = z.object({
  id: z.string(),
  at: z.number(),
  actorId: z.string(),
  type: z.string(),
  summary: z.string(),
})
export type Activity = z.infer<typeof ActivitySchema>

export const AttendanceRecordSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  courseCode: z.string(),
  courseName: z.string(),
  division: z.string(),
  date: z.string(),
  slotId: z.string().optional(),
  status: AttendanceStatusSchema,
  markedBy: z.string(),
  at: z.number(),
})
export type AttendanceRecord = z.infer<typeof AttendanceRecordSchema>

export const DataSchema = z.object({
  schemaVersion: z.number(),
  currentUserId: z.string().nullable(),
  users: z.array(UserSchema),
  rooms: z.array(RoomSchema),
  slots: z.array(SlotSchema),
  bookings: z.array(BookingSchema),
  notices: z.array(NoticeSchema),
  rsvps: z.array(RsvpSchema),
  tickets: z.array(TicketSchema),
  notifications: z.array(NotificationSchema),
  readNotifs: z.array(z.string()),
  activity: z.array(ActivitySchema),
  attendance: z.array(AttendanceRecordSchema).default([]),
  clock: z.object({ mode: z.enum(['preview', 'real']), offsetMs: z.number() }),
  saved: z.object({ rooms: z.array(z.string()), slots: z.array(z.string()), events: z.array(z.string()) }),
  recent: z.array(z.object({ kind: z.string(), id: z.string(), label: z.string(), link: z.string() })),
  prefs: z.object({ use24h: z.boolean(), theme: z.enum(['light', 'dark', 'system']).default('light') }),
  ticketSeq: z.number(),
})
export type Data = z.infer<typeof DataSchema>

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }
export const ok = <T,>(data: T): Result<T> => ({ ok: true, data })
export const fail = (error: string): Result<never> => ({ ok: false, error })

export type Action =
  | 'quickHold' | 'swapRoom' | 'resolveTicket' | 'manageTickets' | 'createEvent'
  | 'approveEvents' | 'rsvp' | 'admin' | 'reportIssue' | 'markAttendance'
const PERMS: Record<Action, Role[]> = {
  quickHold: ['student', 'faculty', 'club_lead', 'admin'],
  swapRoom: ['faculty', 'admin'],
  resolveTicket: ['maintenance', 'admin'],
  manageTickets: ['maintenance', 'admin'],
  createEvent: ['club_lead', 'admin'],
  approveEvents: ['admin'],
  rsvp: ['student', 'faculty', 'club_lead'],
  admin: ['admin'],
  reportIssue: ['student', 'faculty', 'club_lead', 'admin', 'maintenance'],
  markAttendance: ['faculty', 'admin'],
}
export const can = (role: Role, a: Action) => PERMS[a].includes(role)
