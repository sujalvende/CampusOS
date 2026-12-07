import { useMemo, useState } from 'react'
import { Search, Eye, ShoppingBag, Tag, Sparkles, CheckCircle2, XCircle } from 'lucide-react'
import { GIVEBACK_CATEGORIES, type MarketplaceListing } from '@/types/giveback'
import { useGiveBack } from '@/stores/giveback'
import { useMe, useNow } from '@/lib/hooks'
import { fmtDateTime } from '@/lib/time'
import { cn } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Chip, EmptyState, Input, Label, Mono, Panel, Select, Sheet } from '@/components/ui'

export default function GiveBackMarketplace() {
  const me = useMe()
  const now = useNow(30_000)
  const { listings, purchases, reserveListing, cancelReservation } = useGiveBack()

  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [priceBand, setPriceBand] = useState<'all' | 'under100' | '100to250' | 'over250'>('all')
  const [sort, setSort] = useState<'available' | 'newest' | 'price_asc' | 'price_desc'>('available')
  const [detail, setDetail] = useState<MarketplaceListing | null>(null)

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return listings
      .filter((l) => l.status !== 'withdrawn')
      .filter((l) => !s || `${l.name} ${l.description} ${l.category} ${l.condition}`.toLowerCase().includes(s))
      .filter((l) => cat === 'all' || l.category === cat)
      .filter((l) => {
        if (priceBand === 'under100') return l.price < 100
        if (priceBand === '100to250') return l.price >= 100 && l.price <= 250
        if (priceBand === 'over250') return l.price > 250
        return true
      })
      .sort((a, b) => {
        if (sort === 'available') {
          const rank = (st: MarketplaceListing['status']) => (st === 'listed' ? 0 : st === 'reserved' ? 1 : 2)
          return rank(a.status) - rank(b.status) || b.approvedAt - a.approvedAt
        }
        if (sort === 'price_asc') return a.price - b.price
        if (sort === 'price_desc') return b.price - a.price
        return b.approvedAt - a.approvedAt
      })
  }, [listings, q, cat, priceBand, sort])

  const myActiveOrderFor = (listingId: string) =>
    purchases.find((p) => p.listingId === listingId && p.buyerId === me.id && p.status === 'reserved')

  const handleReserve = (l: MarketplaceListing) => {
    const r = reserveListing(l.id, me, now)
    if (r.ok) {
      toast.success(`Reserved "${l.name}" (${r.data}). Simulated transaction — confirm handover with Admin.`)
      setDetail(null)
    } else {
      toast.error(r.error)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Panel className="border-[#d27d54]/40 bg-[#f7e5dc]/50 dark:bg-paper-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Label className="text-[#bc6266]">Circular Campus Store · Simulated</Label>
            <h2 className="font-display text-2xl font-bold">GiveBack Marketplace</h2>
            <p className="mt-1 text-sm text-ink-3">
              Affordable student donations &amp; legally cleared unclaimed belongings. 100% of simulated net proceeds go to the Education Fund.
            </p>
          </div>
          <Chip tone="lime">{listings.filter((l) => l.status === 'listed').length} available</Chip>
        </div>
      </Panel>

      {/* Filters */}
      <div className="rounded-md border border-line bg-white/60 p-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <Input aria-label="Search marketplace" className="pl-9" placeholder="Search textbooks, calculators, bags..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select aria-label="Filter by category" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">All categories</option>
            {GIVEBACK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Select aria-label="Filter by price" value={priceBand} onChange={(e) => setPriceBand(e.target.value as typeof priceBand)}>
            <option value="all">Any price</option>
            <option value="under100">Under ₹100</option>
            <option value="100to250">₹100 – ₹250</option>
            <option value="over250">Above ₹250</option>
          </Select>
          <Select aria-label="Sort listings" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="available">Available first</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No marketplace items match" body="Try clearing your search or price filters.">
          <Button onClick={() => { setQ(''); setCat('all'); setPriceBand('all') }}>Clear filters</Button>
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((l) => {
            const discount = l.referencePrice && l.referencePrice > l.price
              ? Math.round(((l.referencePrice - l.price) / l.referencePrice) * 100)
              : null
            const myOrder = myActiveOrderFor(l.id)
            return (
              <li
                key={l.id}
                className="group flex flex-col overflow-hidden rounded-md border border-ink bg-white/75 transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0_var(--color-ink)]"
              >
                <div className="relative h-44 overflow-hidden border-b border-ink bg-[#f7e5dc]">
                  {l.photo && (
                    <img
                      src={l.photo}
                      alt={l.name}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <Chip tone={l.status === 'listed' ? 'ok' : l.status === 'reserved' ? 'warn' : 'neutral'}>
                      {l.status}
                    </Chip>
                    {discount && <Chip tone="lime">{discount}% off</Chip>}
                  </div>
                  <div className="absolute bottom-2.5 left-3">
                    <span className="rounded-sm border border-ink bg-paper/95 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                      {l.source === 'student_donation' ? 'Student Donation' : 'Authorised Unclaimed'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Label>{l.category} · {l.condition}</Label>
                      <h3 className="mt-0.5 font-display text-lg font-bold leading-snug">{l.name}</h3>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-xl font-bold text-[#bc6266]">₹{l.price}</p>
                      {l.referencePrice && (
                        <p className="font-mono text-[11px] text-mute line-through">₹{l.referencePrice}</p>
                      )}
                    </div>
                  </div>
                  <p className="line-clamp-2 text-xs text-ink-3">{l.description}</p>

                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    <Button className="flex-1" onClick={() => setDetail(l)}><Eye size={14} />View Details</Button>
                    {l.status === 'listed' ? (
                      <button
                        onClick={() => handleReserve(l)}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-ink bg-[#d27d54] px-3 text-sm font-semibold text-white transition-all hover:bg-[#bc6266] active:scale-[0.98]"
                      >
                        <ShoppingBag size={14} />Reserve
                      </button>
                    ) : myOrder ? (
                      <Button
                        variant="danger"
                        className="flex-1"
                        onClick={() => {
                          const r = cancelReservation(myOrder.id, me, now)
                          if (r.ok) toast.info('Reservation cancelled and item restored to marketplace.')
                          else toast.error(r.error)
                        }}
                      >
                        <XCircle size={14} />Cancel Hold
                      </Button>
                    ) : (
                      <Button disabled className="flex-1">{l.status === 'reserved' ? 'Reserved' : 'Sold'}</Button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {detail && (
        <Sheet open onClose={() => setDetail(null)} title={detail.name} wide>
          <div className="flex flex-col gap-4">
            {detail.photo && (
              <div className="overflow-hidden rounded-md border border-ink bg-[#f7e5dc]">
                <img src={detail.photo} alt={detail.name} className="max-h-72 w-full object-cover" />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={detail.status === 'listed' ? 'ok' : detail.status === 'reserved' ? 'warn' : 'neutral'}>{detail.status}</Chip>
              <Chip tone="neutral">{detail.category}</Chip>
              <Chip tone="info">{detail.condition}</Chip>
              <Chip tone="lime">{detail.source === 'student_donation' ? 'Student Donation' : 'Authorised Unclaimed Item'}</Chip>
            </div>
            <div className="flex items-baseline gap-3">
              <p className="font-mono text-3xl font-bold text-[#bc6266]">₹{detail.price}</p>
              {detail.referencePrice && (
                <p className="font-mono text-sm text-mute line-through">Ref. ₹{detail.referencePrice}</p>
              )}
              <span className="text-xs text-mute">(Simulated campus price · 100% to Education Fund)</span>
            </div>
            <p className="text-sm leading-relaxed text-ink-3">{detail.description}</p>
            <div className="rounded-md border border-line bg-paper-2 p-3 text-xs text-ink-3">
              <p className="flex items-center gap-1.5 font-semibold text-ink"><Tag size={13} />Provenance &amp; Approval</p>
              <p className="mt-1">{detail.donorOrOwnerNote ?? 'Approved for GiveBack Marketplace'}</p>
              <p className="mt-1 text-mute">Approved by {detail.approvedBy} · {fmtDateTime(detail.approvedAt)}</p>
            </div>
            {detail.status === 'reserved' && (
              <p className="rounded-md border border-warn bg-warn-bg p-3 text-xs">
                Currently reserved by <b>{detail.reservedByName}</b>. Awaiting simulated payment &amp; handover confirmation at the Block A desk.
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
              <Button onClick={() => setDetail(null)}>Close</Button>
              {detail.status === 'listed' && (
                <button
                  onClick={() => handleReserve(detail)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-ink bg-[#d27d54] px-5 text-sm font-semibold text-white hover:bg-[#bc6266]"
                >
                  <CheckCircle2 size={16} />Reserve Item (Simulated)
                </button>
              )}
            </div>
          </div>
        </Sheet>
      )}
    </div>
  )
}
