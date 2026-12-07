import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  LOFO_SCHEMA_VERSION,
  LofoDataSchema,
  type LofoCategory,
  type LofoClaim,
  type LofoData,
  type LofoItem,
  type LofoStatus,
} from '@/types/lofo'
import { createLofoSeed } from '@/data/lofoSeed'
import { findSmartMatches } from '@/services/lofoMatch'
import { can, fail, ok, type Result, type User } from '@/types'
import { uid } from '@/lib/util'
import { toast } from './toast'

export const LOFO_STORAGE_KEY = 'campusos.lofo.v1'

interface SubmitReportInput {
  kind: 'lost' | 'found'
  name: string
  category: LofoCategory
  description: string
  location: string
  date: string
  photo: string | null
  contact: string
  urgent: boolean
}

interface LofoActions {
  submitReport: (input: SubmitReportInput, actor: User, now: number) => Result<{ item: LofoItem; matchCount: number }>
  editReport: (id: string, kind: 'lost' | 'found', patch: Partial<Pick<LofoItem, 'name' | 'category' | 'description' | 'location' | 'date' | 'contact' | 'urgent' | 'photo'>>, actor: User, now: number) => Result
  withdrawReport: (id: string, kind: 'lost' | 'found', actor: User, now: number) => Result
  removeInappropriateReport: (id: string, kind: 'lost' | 'found', reason: string, actor: User, now: number) => Result
  setItemStatus: (id: string, kind: 'lost' | 'found', status: LofoStatus, actor: User, now: number) => Result
  addIdentificationNote: (id: string, kind: 'lost' | 'found', note: string, actor: User, now: number) => Result
  submitClaim: (itemId: string, itemKind: 'lost' | 'found', proofText: string, contact: string, actor: User, now: number) => Result<LofoClaim>
  reviewClaim: (claimId: string, decision: 'approved' | 'rejected', note: string, actor: User, now: number) => Result
  markClaimReturned: (claimId: string, note: string, actor: User, now: number) => Result
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  resetLofo: () => void
}

export type LofoStore = LofoData & LofoActions

const dataKeys = Object.keys(LofoDataSchema.shape) as Array<keyof LofoData>
const pickLofo = (s: LofoData): LofoData => Object.fromEntries(dataKeys.map((k) => [k, s[k]])) as unknown as LofoData

const MAX_UPLOADED_PHOTOS = 20

export const useLofo = create<LofoStore>()(
  persist(
    (set, get) => {
      const tx = <T,>(fn: (d: LofoData) => Result<T>): Result<T> => {
        const d = structuredClone(pickLofo(get()))
        const r = fn(d)
        if (r.ok) set(d)
        return r
      }

      const findItem = (d: LofoData, id: string, kind?: 'lost' | 'found') => {
        if (kind === 'lost') return d.lostReports.find((x) => x.id === id)
        if (kind === 'found') return d.foundReports.find((x) => x.id === id)
        return d.foundReports.find((x) => x.id === id) ?? d.lostReports.find((x) => x.id === id)
      }

      return {
        ...createLofoSeed(),

        submitReport: (input, actor, now) =>
          tx((d) => {
            if (input.name.trim().length < 2) return fail('Enter an item name (at least 2 characters).')
            if (input.description.trim().length < 10) return fail('Describe the item in at least 10 characters.')
            if (!input.location.trim()) return fail('Select or enter a campus location.')
            if (!input.date) return fail('Select the date.')
            if (!input.contact.trim()) return fail('Provide contact details.')

            const uploadedCount = [...d.lostReports, ...d.foundReports].filter((x) => x.photo?.startsWith('data:image/jpeg')).length
            if (input.photo?.startsWith('data:image/jpeg') && uploadedCount >= MAX_UPLOADED_PHOTOS) {
              return fail('Local photo storage limit reached (20). Remove an old report or submit without a photo.')
            }

            const item: LofoItem = {
              id: uid(input.kind === 'lost' ? 'lf_l' : 'lf_f'),
              kind: input.kind,
              name: input.name.trim(),
              category: input.category,
              description: input.description.trim(),
              location: input.location.trim(),
              date: input.date,
              photo: input.photo,
              contact: input.contact.trim(),
              urgent: input.kind === 'lost' ? input.urgent : false,
              status: 'submitted',
              reporterId: actor.id,
              reporterName: actor.fullName,
              createdAt: now,
              timeline: [{ at: now, by: actor.fullName, text: `Submitted ${input.kind} item report (${input.location})` }],
            }

            const oppositePool = input.kind === 'lost' ? d.foundReports : d.lostReports
            const matches = findSmartMatches(item, oppositePool)
            if (matches.length > 0) {
              item.status = 'possible_match'
              item.timeline.push({
                at: now,
                by: 'LOFO Smart Match',
                text: `Detected ${matches.length} possible match${matches.length > 1 ? 'es' : ''}: ${matches[0].item.name}`,
              })
              d.notifications.unshift({
                id: uid('ln'),
                audience: 'all',
                title: `Possible match: ${item.name}`,
                body: `Matches "${matches[0].item.name}" (${matches[0].reasons[0] ?? 'similar details'}).`,
                itemId: item.id,
                at: now,
                read: false,
              })
            }

            if (input.kind === 'lost') d.lostReports.unshift(item)
            else d.foundReports.unshift(item)

            d.activity.unshift({
              id: uid('la'),
              at: now,
              actorId: actor.id,
              actorName: actor.fullName,
              type: 'report',
              summary: `${actor.fullName} reported ${input.kind} "${item.name}" at ${item.location}`,
            })
            d.activity = d.activity.slice(0, 80)
            d.notifications = d.notifications.slice(0, 50)
            return ok({ item, matchCount: matches.length })
          }),

        editReport: (id, kind, patch, actor, now) =>
          tx((d) => {
            const item = findItem(d, id, kind)
            if (!item) return fail('Report not found.')
            if (item.reporterId !== actor.id && !can(actor.role, 'admin')) return fail('You can only edit your own reports.')
            if (item.status === 'resolved') return fail('Resolved reports cannot be edited.')
            if (patch.name !== undefined && patch.name.trim().length < 2) return fail('Item name must be at least 2 characters.')
            if (patch.description !== undefined && patch.description.trim().length < 10) return fail('Description must be at least 10 characters.')

            Object.assign(item, {
              ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
              ...(patch.category !== undefined ? { category: patch.category } : {}),
              ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
              ...(patch.location !== undefined ? { location: patch.location.trim() } : {}),
              ...(patch.date !== undefined ? { date: patch.date } : {}),
              ...(patch.contact !== undefined ? { contact: patch.contact.trim() } : {}),
              ...(patch.urgent !== undefined ? { urgent: patch.urgent } : {}),
              ...(patch.photo !== undefined ? { photo: patch.photo } : {}),
            })
            item.timeline.push({ at: now, by: actor.fullName, text: 'Updated report details' })
            d.activity.unshift({
              id: uid('la'),
              at: now,
              actorId: actor.id,
              actorName: actor.fullName,
              type: 'report',
              summary: `${actor.fullName} updated "${item.name}"`,
            })
            return ok(undefined)
          }),

        withdrawReport: (id, kind, actor, now) =>
          tx((d) => {
            const item = findItem(d, id, kind)
            if (!item) return fail('Report not found.')
            if (item.reporterId !== actor.id && !can(actor.role, 'admin')) return fail('You can only withdraw your own reports.')
            if (item.status === 'resolved') return fail('Resolved reports cannot be withdrawn.')
            if (kind === 'lost') d.lostReports = d.lostReports.filter((x) => x.id !== id)
            else d.foundReports = d.foundReports.filter((x) => x.id !== id)
            d.claimRequests = d.claimRequests.filter((c) => c.itemId !== id)
            d.activity.unshift({
              id: uid('la'),
              at: now,
              actorId: actor.id,
              actorName: actor.fullName,
              type: 'report',
              summary: `${actor.fullName} withdrew "${item.name}"`,
            })
            return ok(undefined)
          }),

        removeInappropriateReport: (id, kind, reason, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can remove reports.')
            const item = findItem(d, id, kind)
            if (!item) return fail('Report not found.')
            if (kind === 'lost') d.lostReports = d.lostReports.filter((x) => x.id !== id)
            else d.foundReports = d.foundReports.filter((x) => x.id !== id)
            d.claimRequests = d.claimRequests.filter((c) => c.itemId !== id)
            d.activity.unshift({
              id: uid('la'),
              at: now,
              actorId: actor.id,
              actorName: actor.fullName,
              type: 'review',
              summary: `${actor.fullName} removed "${item.name}" (${reason.trim() || 'policy violation'})`,
            })
            return ok(undefined)
          }),

        setItemStatus: (id, kind, status, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can update report status.')
            const item = findItem(d, id, kind)
            if (!item) return fail('Report not found.')
            item.status = status
            if (status === 'resolved' && !item.resolvedAt) item.resolvedAt = now
            item.timeline.push({ at: now, by: actor.fullName, text: `Status updated to ${status.replace('_', ' ')}` })
            return ok(undefined)
          }),

        addIdentificationNote: (id, kind, note, actor, now) =>
          tx((d) => {
            if (!note.trim()) return fail('Enter a note first.')
            const item = findItem(d, id, kind)
            if (!item) return fail('Report not found.')
            item.timeline.push({ at: now, by: actor.fullName, text: `Note: ${note.trim()}` })
            d.activity.unshift({
              id: uid('la'),
              at: now,
              actorId: actor.id,
              actorName: actor.fullName,
              type: 'note',
              summary: `${actor.fullName} added a note on "${item.name}"`,
            })
            return ok(undefined)
          }),

        submitClaim: (itemId, itemKind, proofText, contact, actor, now) =>
          tx((d) => {
            if (proofText.trim().length < 10) return fail('Provide ownership/verification details (at least 10 characters).')
            if (!contact.trim()) return fail('Provide contact information.')
            const item = findItem(d, itemId, itemKind)
            if (!item) return fail('Item not found.')
            if (item.status === 'resolved') return fail('This item has already been returned.')
            const dup = d.claimRequests.find((c) => c.itemId === itemId && c.claimantId === actor.id && (c.status === 'pending' || c.status === 'approved'))
            if (dup) return fail('You already have an active claim for this item.')

            const claim: LofoClaim = {
              id: uid('lc'),
              itemId,
              itemKind,
              itemName: item.name,
              claimantId: actor.id,
              claimantName: actor.fullName,
              claimantRole: actor.role,
              proofText: proofText.trim(),
              contact: contact.trim(),
              status: 'pending',
              createdAt: now,
              updatedAt: now,
            }
            d.claimRequests.unshift(claim)
            item.status = 'claim_pending'
            item.timeline.push({ at: now, by: actor.fullName, text: 'Submitted claim request for administrative review' })
            d.activity.unshift({
              id: uid('la'),
              at: now,
              actorId: actor.id,
              actorName: actor.fullName,
              type: 'claim',
              summary: `${actor.fullName} submitted a claim for "${item.name}"`,
            })
            d.notifications.unshift({
              id: uid('ln'),
              audience: 'admin',
              title: `Claim awaiting review: ${item.name}`,
              body: `By ${actor.fullName} (${actor.role}).`,
              itemId: item.id,
              at: now,
              read: false,
            })
            return ok(claim)
          }),

        reviewClaim: (claimId, decision, note, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can review claims.')
            const claim = d.claimRequests.find((c) => c.id === claimId)
            if (!claim) return fail('Claim not found.')
            if (claim.status !== 'pending') return fail('This claim has already been reviewed.')

            claim.status = decision
            claim.reviewedBy = actor.fullName
            claim.reviewNote = note.trim() || undefined
            claim.updatedAt = now

            const item = findItem(d, claim.itemId, claim.itemKind)
            if (item) {
              item.timeline.push({
                at: now,
                by: actor.fullName,
                text: `Claim by ${claim.claimantName} ${decision}${note.trim() ? `: ${note.trim()}` : ''}`,
              })
              if (decision === 'rejected') {
                const otherPending = d.claimRequests.some((c) => c.itemId === item.id && c.id !== claim.id && c.status === 'pending')
                if (!otherPending) item.status = 'under_review'
              }
            }

            d.activity.unshift({
              id: uid('la'),
              at: now,
              actorId: actor.id,
              actorName: actor.fullName,
              type: 'review',
              summary: `${actor.fullName} ${decision} claim for "${claim.itemName}"`,
            })
            d.notifications.unshift({
              id: uid('ln'),
              audience: claim.claimantId,
              title: `Claim ${decision}: ${claim.itemName}`,
              body: decision === 'approved' ? 'Visit the Block A Lost & Found desk to collect your item.' : note.trim() || 'Verification details did not match.',
              itemId: claim.itemId,
              at: now,
              read: false,
            })
            return ok(undefined)
          }),

        markClaimReturned: (claimId, note, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can mark items as returned.')
            const claim = d.claimRequests.find((c) => c.id === claimId)
            if (!claim) return fail('Claim not found.')
            if (claim.status !== 'approved') return fail('Approve the claim before marking it returned.')

            claim.status = 'returned'
            claim.updatedAt = now
            if (note.trim()) claim.reviewNote = note.trim()

            const item = findItem(d, claim.itemId, claim.itemKind)
            if (item) {
              item.status = 'resolved'
              item.resolvedAt = now
              item.reunitedWith = claim.claimantName
              item.timeline.push({
                at: now,
                by: actor.fullName,
                text: `Marked returned and reunited with ${claim.claimantName}`,
              })
            }

            d.activity.unshift({
              id: uid('la'),
              at: now,
              actorId: actor.id,
              actorName: actor.fullName,
              type: 'resolved',
              summary: `"${claim.itemName}" marked returned to ${claim.claimantName}`,
            })
            return ok(undefined)
          }),

        markNotificationRead: (id) =>
          set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
        markAllNotificationsRead: () =>
          set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
        resetLofo: () => set(createLofoSeed()),
      }
    },
    {
      name: LOFO_STORAGE_KEY,
      version: LOFO_SCHEMA_VERSION,
      storage: createJSONStorage(() => ({
        getItem: (k) => { try { return localStorage.getItem(k) } catch { return null } },
        setItem: (k, v) => {
          try { localStorage.setItem(k, v) } catch { toast.error('Browser storage is full. Remove old LOFO photos or reset demo data.') }
        },
        removeItem: (k) => { try { localStorage.removeItem(k) } catch { /* ignore */ } },
      })),
      partialize: (s) => pickLofo(s),
      merge: (persisted, current) => {
        if (!persisted) return current
        const r = LofoDataSchema.safeParse(persisted)
        if (!r.success || r.data.schemaVersion !== LOFO_SCHEMA_VERSION) return current
        return { ...current, ...r.data }
      },
    },
  ),
)
