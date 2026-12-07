import { z } from 'zod'

export const LOFO_SCHEMA_VERSION = 1

export const LOFO_CATEGORIES = [
  'Electronics',
  'ID & Cards',
  'Books & Notes',
  'Keys & Wallets',
  'Accessories',
  'Bags & Bottles',
  'Other',
] as const
export type LofoCategory = (typeof LOFO_CATEGORIES)[number]

export const LOFO_LOCATIONS = [
  'Block A Lobby',
  'Room 104 (FYIT)',
  'Room 105 (SYIT)',
  'Room 106 (TYIT)',
  'Room 107 (SYCS)',
  'Room 108',
  'Room 109 (FYCS)',
  'Room 110 (TYCS)',
  'IT/CS Lab 1',
  'IT/CS Lab 2',
  'IT/CS Lab 3',
  'Electronics Lab',
  'Central Library',
  'Main Auditorium',
  'Sports Ground',
  'Canteen & Courtyard',
] as const

export const LofoStatusSchema = z.enum([
  'submitted',
  'under_review',
  'possible_match',
  'claim_pending',
  'disposal_review',
  'approved_for_marketplace',
  'listed',
  'sold',
  'resolved',
])
export type LofoStatus = z.infer<typeof LofoStatusSchema>

export const LOFO_STATUS_LABEL: Record<LofoStatus, string> = {
  submitted: 'Newly Found / Submitted',
  under_review: 'Under Review',
  possible_match: 'Possible Match',
  claim_pending: 'Claim Pending',
  disposal_review: 'Disposal Review',
  approved_for_marketplace: 'Approved for Marketplace',
  listed: 'Listed in GiveBack',
  sold: 'Sold (GiveBack)',
  resolved: 'Returned to Owner',
}

export const LofoTimelineSchema = z.object({
  at: z.number(),
  by: z.string(),
  text: z.string(),
})

export const LofoItemSchema = z.object({
  id: z.string(),
  kind: z.enum(['lost', 'found']),
  name: z.string(),
  category: z.enum(LOFO_CATEGORIES),
  description: z.string(),
  location: z.string(),
  date: z.string(),
  photo: z.string().nullable(),
  contact: z.string(),
  urgent: z.boolean().default(false),
  status: LofoStatusSchema,
  reporterId: z.string(),
  reporterName: z.string(),
  createdAt: z.number(),
  resolvedAt: z.number().optional(),
  reunitedWith: z.string().optional(),
  sensitiveCleared: z.boolean().optional(),
  disposalApprovedBy: z.string().optional(),
  disposalNote: z.string().optional(),
  timeline: z.array(LofoTimelineSchema),
})
export type LofoItem = z.infer<typeof LofoItemSchema>

export const LofoClaimSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  itemKind: z.enum(['lost', 'found']),
  itemName: z.string(),
  claimantId: z.string(),
  claimantName: z.string(),
  claimantRole: z.string(),
  proofText: z.string(),
  contact: z.string(),
  status: z.enum(['pending', 'approved', 'rejected', 'returned']),
  reviewedBy: z.string().optional(),
  reviewNote: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type LofoClaim = z.infer<typeof LofoClaimSchema>

export const LofoActivitySchema = z.object({
  id: z.string(),
  at: z.number(),
  actorId: z.string(),
  actorName: z.string(),
  type: z.enum(['report', 'claim', 'review', 'resolved', 'note']),
  summary: z.string(),
})
export type LofoActivity = z.infer<typeof LofoActivitySchema>

export const LofoNotificationSchema = z.object({
  id: z.string(),
  audience: z.string(),
  title: z.string(),
  body: z.string(),
  itemId: z.string(),
  at: z.number(),
  read: z.boolean().default(false),
})
export type LofoNotification = z.infer<typeof LofoNotificationSchema>

export const LofoDataSchema = z.object({
  schemaVersion: z.number(),
  lostReports: z.array(LofoItemSchema),
  foundReports: z.array(LofoItemSchema),
  claimRequests: z.array(LofoClaimSchema),
  activity: z.array(LofoActivitySchema),
  notifications: z.array(LofoNotificationSchema),
})
export type LofoData = z.infer<typeof LofoDataSchema>
