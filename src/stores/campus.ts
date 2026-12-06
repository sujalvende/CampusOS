import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  type AttendanceStatus, type Data, type Result, type Role, type Notice, type Ticket, type TicketStatus, type MaintenanceCategory,
  type Priority, type Room, type User, DataSchema, SCHEMA_VERSION, can, fail, ok, ROLE_LABEL,
} from '@/types'
import { createSeed } from '@/data/seed'
import { HOUR, MIN, dow, fmtTime, overlaps, setUse24h, slotInterval } from '@/lib/time'
import { applyTheme, type Theme } from '@/lib/theme'
import { uid } from '@/lib/util'
import { activeHoldFor, relocationCandidates, roomState } from '@/services/rooms'
import { allocated, confirmedFor, myRsvp, nextSeat, qrPayloadFor, seatsLeft, waitlistFor } from '@/services/events'
import { AUTO_ROUTE, SLA_MS } from '@/services/tickets'
import { toast } from './toast'

export const STORAGE_KEY = 'campusos.v1'
const CHANNEL = 'campusos-sync'

export interface Actions {
  setUser: (id: string | null) => void
  setUserRole: (id: string, role: Role) => Result
  setClock: (mode: 'preview' | 'real', offsetMs: number) => void
  setUse24h: (v: boolean) => void
  setTheme: (theme: Theme) => void
  quickHold: (roomId: string) => Result<string>
  reserveRoom: (roomId: string, start: number, end: number, purpose: string) => Result<string>
  cancelBooking: (id: string) => Result
  relocate: (slotId: string, roomId: string, reason: string) => Result
  revertRelocation: (slotId: string) => Result
  createTicket: (i: { roomId: string; category: MaintenanceCategory; priority: Priority; description: string; photo: string | null; blocksRoom: boolean }) => Result<Ticket>
  updateTicket: (id: string, patch: { status?: TicketStatus; assignee?: string | null }) => Result
  commentTicket: (id: string, text: string) => Result
  resolveTicket: (id: string, photo: string, note: string) => Result
  saveNotice: (i: Omit<Notice, 'id' | 'authorId' | 'approval' | 'createdAt' | 'preRegistered'> & { id?: string }) => Result<Notice>
  deleteNotice: (id: string) => Result
  setApproval: (id: string, approval: 'approved' | 'rejected') => Result
  rsvp: (eventId: string) => Result<{ id: string; waitlisted: boolean }>
  cancelRsvp: (id: string) => Result
  checkIn: (id: string) => void
  markAttendance: (i: { studentId: string; courseCode: string; courseName: string; division: string; date: string; slotId?: string; status: AttendanceStatus }) => Result
  toggleSaved: (kind: 'rooms' | 'slots' | 'events', id: string) => void
  addRecent: (kind: string, id: string, label: string, link: string) => void
  markRead: (id: string) => void
  markAllRead: () => void
  updateRoom: (id: string, patch: Partial<Pick<Room, 'capacity' | 'hasProjector' | 'hasWhiteboard' | 'outOfService'>>) => void
  importBackup: (json: string) => Result
  reset: () => void
  nowMs: () => number
  me: () => User
}
export type Store = Data & Actions

const dataKeys = Object.keys(DataSchema.shape) as Array<keyof Data>
export const pickData = (s: Data): Data => Object.fromEntries(dataKeys.map((k) => [k, s[k]])) as unknown as Data

let recovered = false
export const wasRecovered = () => recovered

export const useCampus = create<Store>()(
  persist(
    (set, get) => {
      /** Run a mutation against a clone of the data; commit only if it returns ok. */
      const tx = <T,>(fn: (d: Data, ctx: { now: number; me: User }) => Result<T>): Result<T> => {
        const s = get()
        const d = structuredClone(pickData(s))
        const now = Date.now() + d.clock.offsetMs
        const me = d.users.find((u) => u.id === d.currentUserId)
        if (!me) return fail('Choose a demo persona first.')
        const r = fn(d, { now, me })
        if (r.ok) set(d)
        return r
      }
      const log = (d: Data, actor: User, type: string, summary: string, now: number) => {
        d.activity.unshift({ id: uid('a'), at: now, actorId: actor.id, type, summary })
        d.activity = d.activity.slice(0, 80)
      }
      const notify = (d: Data, audience: string, title: string, body: string, link: string, now: number) => {
        d.notifications.unshift({ id: uid('nt'), audience, title, body, link, at: now })
        d.notifications = d.notifications.slice(0, 60)
      }
      const room = (d: Data, id: string) => d.rooms.find((r) => r.id === id)

      return {
        ...createSeed(),
        nowMs: () => Date.now() + get().clock.offsetMs,
        me: () => get().users.find((u) => u.id === get().currentUserId) ?? get().users[0],

        setUser: (id) => set({ currentUserId: id }),
        setUserRole: (id, role) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'admin')) return fail('Only administrators can change roles.')
            const u = d.users.find((x) => x.id === id)
            if (!u) return fail('User not found.')
            u.role = role
            log(d, me, 'user', `${me.fullName} changed ${u.fullName} to ${ROLE_LABEL[role]}`, now)
            return ok(undefined)
          }),
        setClock: (mode, offsetMs) => set({ clock: { mode, offsetMs } }),
        setUse24h: (v) => { setUse24h(v); set((s) => ({ prefs: { ...s.prefs, use24h: v } })) },
        setTheme: (theme) => { applyTheme(theme); set((s) => ({ prefs: { ...s.prefs, theme } })) },

        quickHold: (roomId) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'quickHold')) return fail(`${ROLE_LABEL[me.role]} accounts cannot place room holds.`)
            const r = room(d, roomId)
            if (!r) return fail('Room not found.')
            const mine = activeHoldFor(d, me.id, now)
            if (mine) return fail(`You already hold ${room(d, mine.roomId)?.number}. Cancel it before holding another room.`)
            const st = roomState(d, r, now, now + HOUR)
            if (st.status === 'maintenance') return fail(`${r.number} is under maintenance.`)
            if (st.status !== 'available') {
              return fail(`${r.number} is ${st.status === 'occupied' ? 'in use' : 'reserved'} until ${fmtTime(st.freeAt!)}${st.conflict ? ` (${st.conflict.label})` : ''}. No hold created.`)
            }
            const b = { id: uid('b'), roomId, userId: me.id, start: now, end: now + HOUR, purpose: 'Quick Hold - study / meeting', status: 'approved' as const, createdAt: now }
            d.bookings.unshift(b)
            log(d, me, 'booking', `${me.fullName} placed a 60-minute hold on ${r.number}`, now)
            return ok(b.id)
          }),
        reserveRoom: (roomId, start, end, purpose) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'quickHold')) return fail(`${ROLE_LABEL[me.role]} accounts cannot reserve rooms.`)
            const r = room(d, roomId)
            if (!r) return fail('Room not found.')
            if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return fail('Choose a valid time window.')
            const st = roomState(d, r, start, end)
            if (st.status === 'maintenance') return fail(`${r.number} is under maintenance.`)
            if (st.status !== 'available') {
              return fail(`${r.number} is ${st.status === 'occupied' ? 'in use' : 'reserved'} during that window${st.conflict ? ` (${st.conflict.label})` : ''}.`)
            }
            const cleanPurpose = purpose.trim() || 'Room reservation'
            const b = { id: uid('b'), roomId, userId: me.id, start, end, purpose: cleanPurpose, status: 'approved' as const, createdAt: now }
            d.bookings.unshift(b)
            log(d, me, 'booking', `${me.fullName} reserved ${r.number} (${fmtTime(start)}–${fmtTime(end)})`, now)
            return ok(b.id)
          }),
        cancelBooking: (id) =>
          tx((d, { me, now }) => {
            const b = d.bookings.find((x) => x.id === id)
            if (!b) return fail('Booking not found.')
            if (b.userId !== me.id && !can(me.role, 'admin')) return fail('You can only cancel your own holds.')
            b.status = 'cancelled'
            log(d, me, 'booking', `${me.fullName} released ${room(d, b.roomId)?.number}`, now)
            return ok(undefined)
          }),

        relocate: (slotId, roomId, reason) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'swapRoom')) return fail('Only faculty and administrators can relocate classes.')
            const s = d.slots.find((x) => x.id === slotId)
            const to = room(d, roomId)
            if (!s || !to) return fail('Class or room not found.')
            if (me.role === 'faculty' && s.facultyId !== me.id) return fail('You can only relocate your own classes.')
            const cand = relocationCandidates(d, s, now).find((c) => c.room.id === roomId)
            if (!cand || !cand.ok) return fail(`${to.number} is not suitable: ${cand?.reason ?? 'unknown'}.`)
            if (!reason.trim()) return fail('Please give a reason for the relocation.')
            const from = room(d, s.roomId)!
            s.roomId = to.id
            s.status = 'relocated'
            s.relocationReason = reason.trim()
            log(d, me, 'swap', `${me.fullName} moved ${s.courseCode} ${from.number} to ${to.number} at ${fmtTime(now)}. Reason: ${reason.trim()}`, now)
            notify(d, 'student', `ROOM CHANGED: ${s.courseCode} is now in ${to.number}`, `Moved from ${from.number}. ${reason.trim()}`, '/timetable', now)
            return ok(undefined)
          }),
        revertRelocation: (slotId) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'swapRoom')) return fail('Not permitted.')
            const s = d.slots.find((x) => x.id === slotId)
            if (!s) return fail('Class not found.')
            const back = room(d, s.originalRoomId)!
            const here = room(d, s.roomId)!
            const c = relocationCandidates(d, { ...s, roomId: here.id }, now).find((x) => x.room.id === back.id)
            if (c && !c.ok) return fail(`${back.number} is no longer free: ${c.reason}.`)
            s.roomId = back.id
            s.status = 'scheduled'
            delete s.relocationReason
            log(d, me, 'swap', `${me.fullName} moved ${s.courseCode} back to ${back.number}`, now)
            notify(d, 'student', `${s.courseCode} is back in ${back.number}`, 'The relocation was reverted.', '/timetable', now)
            return ok(undefined)
          }),

        createTicket: (i) =>
          tx((d, { me, now }) => {
            const r = room(d, i.roomId)
            if (!r) return fail('Room not found.')
            if (i.description.trim().length < 10) return fail('Describe the issue in at least 10 characters.')
            if (i.photo && d.tickets.filter((t) => t.photo || t.resolutionPhoto).length >= 12) return fail('Photo storage limit reached (12). Submit without a photo or reset demo data.')
            d.ticketSeq += 1
            const auto = AUTO_ROUTE[i.category] ?? null
            const t: Ticket = {
              id: uid('t'), code: `MNT-${d.ticketSeq}`, reporterId: me.id, roomId: i.roomId, category: i.category, priority: i.priority,
              description: i.description.trim(), photo: i.photo, status: auto ? 'assigned' : 'submitted', assignee: auto, slaDeadline: now + SLA_MS,
              resolutionPhoto: null, resolvedAt: null, createdAt: now, blocksRoom: i.blocksRoom,
              timeline: [{ at: now, by: me.fullName, text: 'Reported issue' }, ...(auto ? [{ at: now, by: 'System', text: `Auto-routed to ${auto}` }] : [])],
            }
            d.tickets.unshift(t)
            log(d, me, 'ticket', `${me.fullName} reported ${t.code} in ${r.number}`, now)
            notify(d, 'maintenance', `New ticket ${t.code}`, `${r.number}: ${t.description.slice(0, 70)}`, `/facilities/ticket/${t.id}`, now)
            return ok(t)
          }),
        updateTicket: (id, patch) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'manageTickets')) return fail('Only maintenance staff and administrators can update tickets.')
            const t = d.tickets.find((x) => x.id === id)
            if (!t) return fail('Ticket not found.')
            if (t.status === 'resolved') return fail('Resolved tickets are closed.')
            if (patch.status === 'resolved') return fail('Use the resolve action with a proof photo.')
            if (patch.assignee !== undefined && patch.assignee !== t.assignee) {
              t.assignee = patch.assignee
              if (patch.assignee && t.status === 'submitted') t.status = 'assigned'
              t.timeline.push({ at: now, by: me.fullName, text: patch.assignee ? `Assigned to ${patch.assignee}` : 'Unassigned' })
              if (patch.assignee === 'Suresh Patil') notify(d, 'u_suresh', `${t.code} is assigned to you`, t.description.slice(0, 80), `/facilities/ticket/${t.id}`, now)
            }
            if (patch.status && patch.status !== t.status) {
              if (patch.status !== 'submitted' && !t.assignee) return fail('Assign the ticket before moving it forward.')
              t.status = patch.status
              t.timeline.push({ at: now, by: me.fullName, text: `Status changed to ${patch.status.replace('_', ' ')}` })
              notify(d, t.reporterId, `${t.code} is ${patch.status.replace('_', ' ')}`, 'Your maintenance report was updated.', `/facilities/ticket/${t.id}`, now)
            }
            log(d, me, 'ticket', `${me.fullName} updated ${t.code}`, now)
            return ok(undefined)
          }),
        commentTicket: (id, text) =>
          tx((d, { me, now }) => {
            const t = d.tickets.find((x) => x.id === id)
            if (!t) return fail('Ticket not found.')
            if (!text.trim()) return fail('Write a comment first.')
            t.timeline.push({ at: now, by: me.fullName, text: `Comment: ${text.trim()}` })
            return ok(undefined)
          }),
        resolveTicket: (id, photo, note) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'resolveTicket')) return fail('Only maintenance staff and administrators can resolve tickets. Faculty cannot.')
            const t = d.tickets.find((x) => x.id === id)
            if (!t) return fail('Ticket not found.')
            if (!photo) return fail('Attach a resolution proof photo first.')
            t.status = 'resolved'
            t.resolvedAt = now
            t.resolutionPhoto = photo
            t.timeline.push({ at: now, by: me.fullName, text: `Resolved${note.trim() ? `: ${note.trim()}` : ''}` })
            const r = room(d, t.roomId)!
            const still = d.tickets.filter((x) => x.roomId === t.roomId && x.status !== 'resolved' && x.blocksRoom).length
            log(d, me, 'ticket', `${me.fullName} resolved ${t.code}${t.blocksRoom ? (still ? ` (${r.number} still blocked by ${still} other issue${still > 1 ? 's' : ''})` : ` and released ${r.number}`) : ''}`, now)
            notify(d, t.reporterId, `${t.code} resolved`, `${r.number} issue fixed.`, `/facilities/ticket/${t.id}`, now)
            return ok(undefined)
          }),

        saveNotice: (i) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'createEvent')) return fail('Only club leads and administrators can publish.')
            if (i.title.trim().length < 4) return fail('Title needs at least 4 characters.')
            if (i.content.trim().length < 10) return fail('Add a little more detail.')
            if (i.kind === 'event') {
              if (!i.start || !i.end || i.end <= i.start) return fail('Choose a valid start and end time.')
              if (i.maxCapacity < 1) return fail('Capacity must be at least 1.')
              const venue = room(d, i.roomId ?? '')
              if (!venue) return fail('Choose a venue.')
              if (i.maxCapacity > venue.capacity) return fail(`${venue.number} holds only ${venue.capacity}.`)
            }
            const existing = i.id ? d.notices.find((n) => n.id === i.id) : undefined
            if (existing) {
              if (existing.authorId !== me.id && !can(me.role, 'admin')) return fail('You can only edit your own items.')
              if (i.kind === 'event' && i.maxCapacity < allocated(d, existing)) return fail(`Capacity cannot drop below the ${allocated(d, existing)} seats already allocated.`)
              Object.assign(existing, { title: i.title.trim(), content: i.content.trim(), category: i.category, start: i.start, end: i.end, roomId: i.roomId, maxCapacity: i.maxCapacity })
              log(d, me, 'notice', `${me.fullName} edited "${existing.title}"`, now)
              return ok(existing)
            }
            const n: Notice = {
              id: uid('n'), kind: i.kind, authorId: me.id, title: i.title.trim(), content: i.content.trim(), category: i.category,
              start: i.start, end: i.end, roomId: i.roomId, maxCapacity: i.kind === 'event' ? i.maxCapacity : 0, preRegistered: 0,
              approval: me.role === 'admin' ? 'approved' : 'pending', createdAt: now,
            }
            d.notices.unshift(n)
            log(d, me, 'notice', `${me.fullName} submitted "${n.title}"${n.approval === 'pending' ? ' for approval' : ''}`, now)
            if (n.approval === 'pending') notify(d, 'admin', `Approval needed: ${n.title}`, `By ${me.fullName}`, '/admin', now)
            return ok(n)
          }),
        deleteNotice: (id) =>
          tx((d, { me, now }) => {
            const n = d.notices.find((x) => x.id === id)
            if (!n) return fail('Not found.')
            if (n.authorId !== me.id && !can(me.role, 'admin')) return fail('You can only delete your own items.')
            d.notices = d.notices.filter((x) => x.id !== id)
            d.rsvps = d.rsvps.filter((r) => r.eventId !== id)
            log(d, me, 'notice', `${me.fullName} deleted "${n.title}"`, now)
            return ok(undefined)
          }),
        setApproval: (id, approval) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'approveEvents')) return fail('Only administrators can approve.')
            const n = d.notices.find((x) => x.id === id)
            if (!n) return fail('Not found.')
            n.approval = approval
            log(d, me, 'notice', `${me.fullName} ${approval} "${n.title}"`, now)
            notify(d, n.authorId, `"${n.title}" was ${approval}`, 'Decision from the administrator.', `/events/${n.id}`, now)
            if (approval === 'approved') notify(d, 'all', n.title, n.kind === 'event' ? 'New event open for RSVP.' : 'New notice.', `/events/${n.id}`, now)
            return ok(undefined)
          }),

        rsvp: (eventId) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'rsvp')) return fail(`${ROLE_LABEL[me.role]} accounts cannot RSVP in this demo.`)
            const n = d.notices.find((x) => x.id === eventId)
            if (!n || n.kind !== 'event') return fail('Event not found.')
            if (n.approval !== 'approved') return fail('This event is not open for RSVP.')
            if (n.end && n.end < now) return fail('This event has already ended.')
            if (myRsvp(d, eventId, me.id)) return fail('You already have an RSVP for this event.')
            const seat = seatsLeft(d, n) > 0 ? nextSeat(d, n) : null
            const id = uid('rsvp')
            d.rsvps.push({ id, eventId, userId: me.id, status: seat ? 'confirmed' : 'waitlisted', seat, qrPayload: qrPayloadFor(id, me.id, eventId, now), checkedIn: false, createdAt: now })
            log(d, me, 'rsvp', `${me.fullName} ${seat ? `reserved seat ${seat} for` : 'joined the waitlist for'} "${n.title}"`, now)
            return ok({ id, waitlisted: !seat })
          }),
        cancelRsvp: (id) =>
          tx((d, { me, now }) => {
            const r = d.rsvps.find((x) => x.id === id)
            if (!r) return fail('RSVP not found.')
            if (r.userId !== me.id && !can(me.role, 'admin')) return fail('Not your RSVP.')
            const wasConfirmed = r.status === 'confirmed'
            const seat = r.seat
            r.status = 'cancelled'
            r.seat = null
            const n = d.notices.find((x) => x.id === r.eventId)!
            if (wasConfirmed) {
              const next = waitlistFor(d, n.id)[0]
              if (next) {
                next.status = 'confirmed'
                next.seat = seat
                notify(d, next.userId, `You're in: ${n.title}`, `A seat opened up. Your seat is ${seat}.`, `/events/pass/${next.id}`, now)
                log(d, me, 'rsvp', `Waitlist promoted for "${n.title}"`, now)
              }
            }
            log(d, me, 'rsvp', `RSVP cancelled for "${n.title}"`, now)
            return ok(undefined)
          }),
        checkIn: (id) => set((s) => ({ rsvps: s.rsvps.map((r) => (r.id === id ? { ...r, checkedIn: !r.checkedIn } : r)) })),
        markAttendance: (i) =>
          tx((d, { me, now }) => {
            if (!can(me.role, 'markAttendance')) return fail('Only faculty and administrators can mark attendance.')
            const existing = d.attendance.find((a) => a.studentId === i.studentId && a.courseCode === i.courseCode && a.date === i.date)
            if (existing) {
              existing.status = i.status
              existing.markedBy = me.fullName
              existing.at = now
            } else {
              d.attendance.unshift({
                id: uid('att'),
                studentId: i.studentId,
                courseCode: i.courseCode,
                courseName: i.courseName,
                division: i.division,
                date: i.date,
                slotId: i.slotId,
                status: i.status,
                markedBy: me.fullName,
                at: now,
              })
            }
            log(d, me, 'attendance', `${me.fullName} marked ${i.courseCode} (${i.date}) as ${i.status}`, now)
            return ok(undefined)
          }),

        toggleSaved: (kind, id) =>
          set((s) => ({ saved: { ...s.saved, [kind]: s.saved[kind].includes(id) ? s.saved[kind].filter((x) => x !== id) : [...s.saved[kind], id] } })),
        addRecent: (kind, id, label, link) =>
          set((s) => (s.recent[0]?.id === id ? s : { recent: [{ kind, id, label, link }, ...s.recent.filter((r) => r.id !== id)].slice(0, 6) })),
        markRead: (id) => set((s) => (s.readNotifs.includes(id) ? s : { readNotifs: [...s.readNotifs, id] })),
        markAllRead: () => set((s) => ({ readNotifs: s.notifications.map((n) => n.id) })),
        updateRoom: (id, patch) => set((s) => ({ rooms: s.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)) })),

        importBackup: (json) => {
          try {
            const parsed = JSON.parse(json) as { app?: string; data?: unknown }
            if (parsed.app !== 'campusos' || !parsed.data) return fail('This file is not a CampusOS backup.')
            const r = DataSchema.safeParse(parsed.data)
            if (!r.success) return fail(`Backup failed validation: ${r.error.issues[0]?.path.join('.') || 'root'} - ${r.error.issues[0]?.message}`)
            if (r.data.schemaVersion !== SCHEMA_VERSION) return fail(`Unsupported schema version ${r.data.schemaVersion}.`)
            set(r.data)
            setUse24h(r.data.prefs.use24h)
            applyTheme(r.data.prefs.theme ?? 'light')
            return ok(undefined)
          } catch {
            return fail('That file is not valid JSON.')
          }
        },
        reset: () => { const s = createSeed(); applyTheme(s.prefs.theme); set(s) },
      }
    },
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => ({
        getItem: (k) => { try { return localStorage.getItem(k) } catch { return null } },
        setItem: (k, v) => {
          try { localStorage.setItem(k, v) } catch { toast.error('Browser storage is full or blocked. Recent changes may not persist. Export a backup or reset demo data in Settings.') }
        },
        removeItem: (k) => { try { localStorage.removeItem(k) } catch { /* ignore */ } },
      })),
      partialize: (s) => pickData(s),
      migrate: (p) => p as Data,
      merge: (persisted, current) => {
        if (!persisted) return current
        const r = DataSchema.safeParse(persisted)
        if (!r.success || r.data.schemaVersion !== SCHEMA_VERSION) {
          recovered = true
          return current
        }
        return { ...current, ...r.data }
      },
      onRehydrateStorage: () => (s) => { if (s) { setUse24h(s.prefs.use24h); applyTheme(s.prefs.theme ?? 'light') } },
    },
  ),
)

// Best-effort cross-tab sync (same browser + origin only).
if (typeof window !== 'undefined') {
  let remote = false
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null
  const pull = () => {
    remote = true
    Promise.resolve(useCampus.persist.rehydrate()).finally(() => { remote = false })
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  useCampus.subscribe(() => {
    if (remote) return
    clearTimeout(timer)
    timer = setTimeout(() => bc?.postMessage('changed'), 60)
  })
  bc?.addEventListener('message', pull)
  window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY && e.newValue) pull() })
}

