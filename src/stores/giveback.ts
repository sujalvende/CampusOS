import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  GIVEBACK_SCHEMA_VERSION,
  GiveBackDataSchema,
  type GiveBackCategory,
  type GiveBackData,
  type ItemCondition,
  type ItemDonation,
  type MarketplaceListing,
} from '@/types/giveback'
import type { LofoItem } from '@/types/lofo'
import { createGiveBackSeed } from '@/data/givebackSeed'
import { can, fail, ok, type Result, type User } from '@/types'
import { uid } from '@/lib/util'
import { toast } from './toast'

export const GIVEBACK_STORAGE_KEY = 'campusos.giveback.v1'

export const SENSITIVE_LOFO_CATEGORIES = new Set(['ID & Cards', 'Keys & Wallets'])

interface SubmitDonationInput {
  name: string
  category: GiveBackCategory
  description: string
  condition: ItemCondition
  photo: string | null
  suggestedValue?: number
  ownershipConfirmed: boolean
  donationConsent: boolean
}

interface GiveBackActions {
  submitDonation: (input: SubmitDonationInput, actor: User, now: number) => Result<ItemDonation>
  reviewDonation: (donationId: string, decision: 'approved' | 'rejected', price: number, referencePrice: number | undefined, note: string, actor: User, now: number) => Result
  authorizeUnclaimedForMarketplace: (
    item: LofoItem,
    price: number,
    referencePrice: number | undefined,
    category: GiveBackCategory,
    condition: ItemCondition,
    clearanceNote: string,
    actor: User,
    now: number,
  ) => Result<MarketplaceListing>
  reserveListing: (listingId: string, actor: User, now: number) => Result<string>
  cancelReservation: (orderId: string, actor: User, now: number) => Result
  confirmSaleHandover: (orderId: string, actor: User, now: number) => Result
  donateMoney: (amount: number, anonymous: boolean, donorName: string, message: string, actor: User, now: number) => Result<string>
  recordDisbursement: (i: { title: string; recipient: string; amount: number; beneficiariesCount: number; suppliesDistributed: number; notes: string }, actor: User, now: number) => Result<string>
  setHoldingPeriodDays: (days: number, actor: User, now: number) => Result
  resetGiveBack: () => void
}

export type GiveBackStore = GiveBackData & GiveBackActions

const dataKeys = Object.keys(GiveBackDataSchema.shape) as Array<keyof GiveBackData>
const pickGiveBack = (s: GiveBackData): GiveBackData => Object.fromEntries(dataKeys.map((k) => [k, s[k]])) as unknown as GiveBackData

const ref = (prefix: string) => `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`

export const useGiveBack = create<GiveBackStore>()(
  persist(
    (set, get) => {
      const tx = <T,>(fn: (d: GiveBackData) => Result<T>): Result<T> => {
        const d = structuredClone(pickGiveBack(get()))
        const r = fn(d)
        if (r.ok) set(d)
        return r
      }

      const log = (d: GiveBackData, actor: User, type: GiveBackData['audit'][number]['type'], summary: string, now: number) => {
        d.audit.unshift({ id: uid('gb_a'), at: now, actorId: actor.id, actorName: actor.fullName, type, summary })
        d.audit = d.audit.slice(0, 100)
      }

      return {
        ...createGiveBackSeed(),

        submitDonation: (input, actor, now) =>
          tx((d) => {
            if (input.name.trim().length < 2) return fail('Enter an item name (at least 2 characters).')
            if (input.description.trim().length < 10) return fail('Describe the item in at least 10 characters.')
            if (!input.ownershipConfirmed) return fail('Confirm that you are the rightful owner of this item.')
            if (!input.donationConsent) return fail('Confirm voluntary donation consent.')

            const donation: ItemDonation = {
              id: uid('gb_d'),
              donorId: actor.id,
              donorName: actor.fullName,
              name: input.name.trim(),
              category: input.category,
              description: input.description.trim(),
              condition: input.condition,
              photo: input.photo,
              suggestedValue: input.suggestedValue && input.suggestedValue > 0 ? input.suggestedValue : undefined,
              ownershipConfirmed: true,
              donationConsent: true,
              status: 'submitted',
              createdAt: now,
              updatedAt: now,
            }
            d.donations.unshift(donation)
            log(d, actor, 'donation', `${actor.fullName} submitted voluntary donation "${donation.name}"`, now)
            return ok(donation)
          }),

        reviewDonation: (donationId, decision, price, referencePrice, note, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can review donations.')
            const don = d.donations.find((x) => x.id === donationId)
            if (!don) return fail('Donation not found.')
            if (don.status !== 'submitted' && don.status !== 'under_review') return fail('Donation already reviewed.')

            don.reviewedBy = actor.fullName
            don.reviewNote = note.trim() || undefined
            don.updatedAt = now

            if (decision === 'rejected') {
              don.status = 'rejected'
              log(d, actor, 'donation', `${actor.fullName} rejected donation "${don.name}"`, now)
              return ok(undefined)
            }

            if (!Number.isFinite(price) || price < 0) return fail('Enter a valid selling price (0 or more).')

            const listing: MarketplaceListing = {
              id: uid('gb_l'),
              name: don.name,
              category: don.category,
              description: don.description,
              condition: don.condition,
              price: Math.round(price),
              referencePrice: referencePrice && referencePrice > price ? Math.round(referencePrice) : undefined,
              photo: don.photo,
              source: 'student_donation',
              sourceRefId: don.id,
              donorOrOwnerNote: `Voluntarily donated by ${don.donorName}`,
              status: 'listed',
              approvedBy: actor.fullName,
              approvedAt: now,
            }
            d.listings.unshift(listing)
            don.status = 'listed'
            don.approvedPrice = listing.price
            don.listingId = listing.id
            log(d, actor, 'listing', `${actor.fullName} approved & listed "${don.name}" at ₹${listing.price}`, now)
            return ok(undefined)
          }),

        authorizeUnclaimedForMarketplace: (item, price, referencePrice, category, condition, clearanceNote, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can authorize unclaimed item disposal.')
            if (item.kind !== 'found') return fail('Only found items can enter the unclaimed disposal workflow.')
            if (item.status === 'resolved' || item.status === 'listed' || item.status === 'sold') {
              return fail('This item is already resolved or listed.')
            }
            if (!clearanceNote.trim() || clearanceNote.trim().length < 8) {
              return fail('Document administrative disposal approval & outreach compliance (at least 8 characters).')
            }
            if (SENSITIVE_LOFO_CATEGORIES.has(item.category) && !clearanceNote.toLowerCase().includes('cleared')) {
              return fail('Sensitive items (IDs, cards, keys) are barred from resale unless explicitly documented as "cleared" after policy review.')
            }
            if (!Number.isFinite(price) || price < 0) return fail('Enter a valid selling price.')

            const existing = d.listings.find((l) => l.source === 'unclaimed_authorized' && l.sourceRefId === item.id)
            if (existing) return fail('This unclaimed item is already listed in GiveBack.')

            const listing: MarketplaceListing = {
              id: uid('gb_l'),
              name: item.name,
              category,
              description: item.description,
              condition,
              price: Math.round(price),
              referencePrice: referencePrice && referencePrice > price ? Math.round(referencePrice) : undefined,
              photo: item.photo,
              source: 'unclaimed_authorized',
              sourceRefId: item.id,
              donorOrOwnerNote: `Authorized unclaimed item (${d.policy.holdingPeriodDays}-day policy · ${clearanceNote.trim()})`,
              status: 'listed',
              approvedBy: actor.fullName,
              approvedAt: now,
            }
            d.listings.unshift(listing)
            log(d, actor, 'disposal', `${actor.fullName} authorized unclaimed "${item.name}" for GiveBack at ₹${listing.price}`, now)
            return ok(listing)
          }),

        reserveListing: (listingId, actor, now) =>
          tx((d) => {
            const listing = d.listings.find((l) => l.id === listingId)
            if (!listing) return fail('Listing not found.')
            if (listing.status !== 'listed') return fail('This item is no longer available.')

            listing.status = 'reserved'
            listing.reservedById = actor.id
            listing.reservedByName = actor.fullName
            listing.reservedAt = now

            const refCode = ref('GB-SALE')
            d.purchases.unshift({
              id: uid('gb_p'),
              refCode,
              listingId: listing.id,
              itemName: listing.name,
              buyerId: actor.id,
              buyerName: actor.fullName,
              amount: listing.price,
              status: 'reserved',
              simulated: true,
              createdAt: now,
              updatedAt: now,
            })
            log(d, actor, 'purchase', `${actor.fullName} reserved "${listing.name}" (${refCode} · simulated ₹${listing.price})`, now)
            return ok(refCode)
          }),

        cancelReservation: (orderId, actor, now) =>
          tx((d) => {
            const order = d.purchases.find((p) => p.id === orderId)
            if (!order) return fail('Reservation not found.')
            if (order.buyerId !== actor.id && !can(actor.role, 'admin')) return fail('You can only cancel your own reservation.')
            if (order.status !== 'reserved') return fail('Only active reservations can be cancelled.')

            order.status = 'cancelled'
            order.updatedAt = now

            const listing = d.listings.find((l) => l.id === order.listingId)
            if (listing && listing.status === 'reserved') {
              listing.status = 'listed'
              delete listing.reservedById
              delete listing.reservedByName
              delete listing.reservedAt
            }
            log(d, actor, 'purchase', `${actor.fullName} cancelled reservation ${order.refCode} (inventory restored)`, now)
            return ok(undefined)
          }),

        confirmSaleHandover: (orderId, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can confirm sales and handovers.')
            const order = d.purchases.find((p) => p.id === orderId)
            if (!order) return fail('Order not found.')
            if (order.status !== 'reserved') return fail('Order is not in reserved state.')

            const listing = d.listings.find((l) => l.id === order.listingId)
            if (!listing) return fail('Listing not found.')

            order.status = 'completed'
            order.confirmedBy = actor.fullName
            order.updatedAt = now

            listing.status = 'sold'
            listing.soldAt = now

            if (listing.source === 'student_donation') {
              const don = d.donations.find((x) => x.id === listing.sourceRefId)
              if (don) { don.status = 'sold'; don.updatedAt = now }
            }

            d.ledger.unshift({
              id: uid('gb_led'),
              refCode: order.refCode,
              kind: 'sale_proceeds',
              amount: order.amount,
              description: `Simulated sale proceeds: ${listing.name}`,
              actorName: actor.fullName,
              relatedId: order.id,
              simulated: true,
              at: now,
            })
            log(d, actor, 'purchase', `${actor.fullName} confirmed handover ${order.refCode} (₹${order.amount} credited to Education Fund)`, now)
            return ok(undefined)
          }),

        donateMoney: (amount, anonymous, donorName, message, actor, now) =>
          tx((d) => {
            if (!Number.isFinite(amount) || amount < 1) return fail('Enter a valid amount of at least ₹1.')
            if (amount > 100_000) return fail('Simulated demo contributions are capped at ₹1,00,000.')
            const cleanAmount = Math.round(amount)
            const refCode = ref('GB-DON')
            const display = anonymous ? 'Anonymous Donor' : (donorName.trim() || actor.fullName)

            d.moneyContributions.unshift({
              id: uid('gb_m'),
              refCode,
              donorId: actor.id,
              donorName: display,
              anonymous,
              amount: cleanAmount,
              message: message.trim() || undefined,
              simulated: true,
              createdAt: now,
            })
            d.ledger.unshift({
              id: uid('gb_led'),
              refCode,
              kind: 'money_donation',
              amount: cleanAmount,
              description: `Simulated contribution (${display})`,
              actorName: display,
              relatedId: refCode,
              simulated: true,
              at: now,
            })
            log(d, actor, 'money', `${display} made a simulated contribution of ₹${cleanAmount} (${refCode})`, now)
            return ok(refCode)
          }),

        recordDisbursement: (i, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can record disbursements.')
            if (i.title.trim().length < 3) return fail('Enter a disbursement title.')
            if (!i.recipient.trim()) return fail('Enter the recipient name.')
            if (!Number.isFinite(i.amount) || i.amount <= 0) return fail('Enter a valid disbursement amount.')
            const balance = d.ledger.reduce((acc, e) => acc + e.amount, 0)
            if (i.amount > balance) return fail(`Insufficient fund balance (available ₹${balance}).`)

            const refCode = ref('GB-DISB')
            const disId = uid('gb_dis')
            d.disbursements.unshift({
              id: disId,
              refCode,
              title: i.title.trim(),
              recipient: i.recipient.trim(),
              amount: Math.round(i.amount),
              beneficiariesCount: Math.max(0, Math.round(i.beneficiariesCount)),
              suppliesDistributed: Math.max(0, Math.round(i.suppliesDistributed)),
              notes: i.notes.trim(),
              approvedBy: actor.fullName,
              simulated: true,
              at: now,
            })
            d.ledger.unshift({
              id: uid('gb_led'),
              refCode,
              kind: 'disbursement',
              amount: -Math.round(i.amount),
              description: `Disbursement: ${i.title.trim()} (${i.beneficiariesCount} beneficiaries)`,
              actorName: actor.fullName,
              relatedId: disId,
              simulated: true,
              at: now,
            })
            log(d, actor, 'disbursement', `${actor.fullName} recorded simulated disbursement ${refCode} (₹${Math.round(i.amount)})`, now)
            return ok(refCode)
          }),

        setHoldingPeriodDays: (days, actor, now) =>
          tx((d) => {
            if (!can(actor.role, 'admin')) return fail('Only administrators can update institutional policy.')
            if (!Number.isFinite(days) || days < 7 || days > 365) return fail('Holding period must be between 7 and 365 days.')
            d.policy.holdingPeriodDays = Math.round(days)
            log(d, actor, 'policy', `${actor.fullName} set unclaimed holding period to ${d.policy.holdingPeriodDays} days`, now)
            return ok(undefined)
          }),

        resetGiveBack: () => set(createGiveBackSeed()),
      }
    },
    {
      name: GIVEBACK_STORAGE_KEY,
      version: GIVEBACK_SCHEMA_VERSION,
      storage: createJSONStorage(() => ({
        getItem: (k) => { try { return localStorage.getItem(k) } catch { return null } },
        setItem: (k, v) => {
          try { localStorage.setItem(k, v) } catch { toast.error('Browser storage is full. Export or reset demo data in Settings.') }
        },
        removeItem: (k) => { try { localStorage.removeItem(k) } catch { /* ignore */ } },
      })),
      partialize: (s) => pickGiveBack(s),
      merge: (persisted, current) => {
        if (!persisted) return current
        const r = GiveBackDataSchema.safeParse(persisted)
        if (!r.success || r.data.schemaVersion !== GIVEBACK_SCHEMA_VERSION) return current
        return { ...current, ...r.data }
      },
    },
  ),
)
