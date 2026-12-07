import { z } from 'zod'

export const GIVEBACK_SCHEMA_VERSION = 1

export const GIVEBACK_CATEGORIES = [
  'Textbooks',
  'Notebooks',
  'School Bags',
  'Stationery',
  'Calculators',
  'Educational Supplies',
  'Electronics',
  'Other Usable Items',
] as const
export type GiveBackCategory = (typeof GIVEBACK_CATEGORIES)[number]

export const ITEM_CONDITIONS = ['Like New', 'Gently Used', 'Good', 'Fair'] as const
export type ItemCondition = (typeof ITEM_CONDITIONS)[number]

export const ListingSourceSchema = z.enum(['student_donation', 'unclaimed_authorized'])
export type ListingSource = z.infer<typeof ListingSourceSchema>

export const ListingStatusSchema = z.enum(['listed', 'reserved', 'sold', 'withdrawn'])
export type ListingStatus = z.infer<typeof ListingStatusSchema>

export const MarketplaceListingSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(GIVEBACK_CATEGORIES),
  description: z.string(),
  condition: z.enum(ITEM_CONDITIONS),
  price: z.number().nonnegative(),
  referencePrice: z.number().positive().optional(),
  photo: z.string().nullable(),
  source: ListingSourceSchema,
  sourceRefId: z.string(), // donationId or lofoItemId
  donorOrOwnerNote: z.string().optional(),
  status: ListingStatusSchema,
  approvedBy: z.string(),
  approvedAt: z.number(),
  reservedById: z.string().optional(),
  reservedByName: z.string().optional(),
  reservedAt: z.number().optional(),
  soldAt: z.number().optional(),
})
export type MarketplaceListing = z.infer<typeof MarketplaceListingSchema>

export const DonationStatusSchema = z.enum(['submitted', 'under_review', 'approved', 'listed', 'sold', 'rejected'])
export type DonationStatus = z.infer<typeof DonationStatusSchema>

export const ItemDonationSchema = z.object({
  id: z.string(),
  donorId: z.string(),
  donorName: z.string(),
  name: z.string(),
  category: z.enum(GIVEBACK_CATEGORIES),
  description: z.string(),
  condition: z.enum(ITEM_CONDITIONS),
  photo: z.string().nullable(),
  suggestedValue: z.number().positive().optional(),
  ownershipConfirmed: z.boolean(),
  donationConsent: z.boolean(),
  status: DonationStatusSchema,
  approvedPrice: z.number().nonnegative().optional(),
  reviewedBy: z.string().optional(),
  reviewNote: z.string().optional(),
  listingId: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type ItemDonation = z.infer<typeof ItemDonationSchema>

export const PurchaseOrderSchema = z.object({
  id: z.string(),
  refCode: z.string(),
  listingId: z.string(),
  itemName: z.string(),
  buyerId: z.string(),
  buyerName: z.string(),
  amount: z.number().nonnegative(),
  status: z.enum(['reserved', 'completed', 'cancelled']),
  simulated: z.literal(true),
  confirmedBy: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type PurchaseOrder = z.infer<typeof PurchaseOrderSchema>

export const MoneyContributionSchema = z.object({
  id: z.string(),
  refCode: z.string(),
  donorId: z.string(),
  donorName: z.string(),
  anonymous: z.boolean(),
  amount: z.number().positive(),
  message: z.string().optional(),
  simulated: z.literal(true),
  createdAt: z.number(),
})
export type MoneyContribution = z.infer<typeof MoneyContributionSchema>

export const LedgerEntrySchema = z.object({
  id: z.string(),
  refCode: z.string(),
  kind: z.enum(['sale_proceeds', 'money_donation', 'refund', 'expense', 'disbursement']),
  amount: z.number(), // positive for inflows, negative for outflows
  description: z.string(),
  actorName: z.string(),
  relatedId: z.string().optional(),
  simulated: z.literal(true),
  at: z.number(),
})
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>

export const DisbursementSchema = z.object({
  id: z.string(),
  refCode: z.string(),
  title: z.string(),
  recipient: z.string(),
  amount: z.number().positive(),
  beneficiariesCount: z.number().int().nonnegative(),
  suppliesDistributed: z.number().int().nonnegative(),
  notes: z.string(),
  approvedBy: z.string(),
  simulated: z.literal(true),
  at: z.number(),
})
export type Disbursement = z.infer<typeof DisbursementSchema>

export const GiveBackAuditSchema = z.object({
  id: z.string(),
  at: z.number(),
  actorId: z.string(),
  actorName: z.string(),
  type: z.enum(['donation', 'disposal', 'listing', 'purchase', 'money', 'disbursement', 'policy']),
  summary: z.string(),
})
export type GiveBackAudit = z.infer<typeof GiveBackAuditSchema>

export const GiveBackDataSchema = z.object({
  schemaVersion: z.number(),
  policy: z.object({
    holdingPeriodDays: z.number().int().min(7).max(365),
    requireAdminApproval: z.literal(true),
  }),
  listings: z.array(MarketplaceListingSchema),
  donations: z.array(ItemDonationSchema),
  purchases: z.array(PurchaseOrderSchema),
  moneyContributions: z.array(MoneyContributionSchema),
  ledger: z.array(LedgerEntrySchema),
  disbursements: z.array(DisbursementSchema),
  audit: z.array(GiveBackAuditSchema),
})
export type GiveBackData = z.infer<typeof GiveBackDataSchema>
