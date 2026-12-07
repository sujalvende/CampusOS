import { useState } from 'react'
import { Check, X, Download, ShieldAlert, HeartHandshake, Coins, Gavel } from 'lucide-react'
import { GIVEBACK_CATEGORIES, ITEM_CONDITIONS, type GiveBackCategory, type ItemCondition } from '@/types/giveback'
import { SENSITIVE_LOFO_CATEGORIES, useGiveBack } from '@/stores/giveback'
import { useLofo } from '@/stores/lofo'
import { useMe, useNow } from '@/lib/hooks'
import { fmtDateTime } from '@/lib/time'
import { download, toCsv } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Chip, EmptyState, Field, Input, Label, Mono, Panel, Select } from '@/components/ui'

export default function GiveBackAdmin() {
  const me = useMe()
  const now = useNow(30_000)
  const gb = useGiveBack()
  const lofo = useLofo()

  const {
    policy, listings, donations, purchases, ledger, audit,
    reviewDonation, authorizeUnclaimedForMarketplace, confirmSaleHandover,
    recordDisbursement, setHoldingPeriodDays,
  } = gb

  const [daysInput, setDaysInput] = useState(String(policy.holdingPeriodDays))
  const [donPrices, setDonPrices] = useState<Record<string, string>>({})
  const [donRefs, setDonRefs] = useState<Record<string, string>>({})
  const [donNotes, setDonNotes] = useState<Record<string, string>>({})

  // Unclaimed disposal state
  const [dispPrice, setDispPrice] = useState<Record<string, string>>({})
  const [dispCat, setDispCat] = useState<Record<string, GiveBackCategory>>({})
  const [dispCond, setDispCond] = useState<Record<string, ItemCondition>>({})
  const [dispNote, setDispNote] = useState<Record<string, string>>({})

  // Disbursement form
  const [dTitle, setDTitle] = useState('')
  const [dRecip, setDRecip] = useState('')
  const [dAmt, setDAmt] = useState('')
  const [dBen, setDBen] = useState('')
  const [dSup, setDSup] = useState('')
  const [dNotes, setDNotes] = useState('')

  const pendingDonations = donations.filter((d) => d.status === 'submitted' || d.status === 'under_review')
  const reservedOrders = purchases.filter((p) => p.status === 'reserved')
  const eligibleUnclaimed = lofo.foundReports.filter(
    (f) => f.status !== 'resolved' && f.status !== 'listed' && f.status !== 'sold' && f.status !== 'claim_pending',
  )

  const totalRaised = ledger.filter((e) => e.amount > 0).reduce((a, b) => a + b.amount, 0)
  const totalOut = ledger.filter((e) => e.amount < 0).reduce((a, b) => a + Math.abs(b.amount), 0)
  const balance = totalRaised - totalOut

  return (
    <div className="flex flex-col gap-5">
      {/* Policy & Fund Summary */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-6" label="Institutional Policy" title="Unclaimed Disposal Safeguards">
          <p className="text-xs leading-relaxed text-ink-3">
            Unclaimed found items <b>never</b> move to the marketplace automatically when a timer expires or when an owner is silent. Documented administrative review and owner-outreach compliance are mandatory. Sensitive items (IDs, cards, keys) are barred unless explicitly cleared.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div className="w-40">
              <Field label="Holding period (days)">
                {(id) => <Input id={id} type="number" min={7} max={365} value={daysInput} onChange={(e) => setDaysInput(e.target.value)} />}
              </Field>
            </div>
            <Button onClick={() => {
              const r = setHoldingPeriodDays(Number(daysInput), me, now)
              if (r.ok) toast.success(`Holding period updated to ${daysInput} days.`)
              else toast.error(r.error)
            }}>Update Policy</Button>
          </div>
        </Panel>

        <Panel className="lg:col-span-6" label="Education Fund (Simulated)" title="Financial Summary & Exports">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-md border border-line bg-paper p-2.5"><Label>Raised</Label><p className="font-display text-2xl font-bold">₹{totalRaised}</p></div>
            <div className="rounded-md border border-line bg-paper p-2.5"><Label>Disbursed</Label><p className="font-display text-2xl font-bold">₹{totalOut}</p></div>
            <div className="rounded-md border border-line bg-lime/30 p-2.5"><Label>Available</Label><p className="font-display text-2xl font-bold">₹{balance}</p></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => download('giveback-ledger.csv', 'text/csv', toCsv(ledger.map((e) => ({ ref: e.refCode, kind: e.kind, amount: e.amount, description: e.description, actor: e.actorName, at: fmtDateTime(e.at) }))))}><Download size={14} />Ledger CSV</Button>
            <Button size="sm" onClick={() => download('giveback-inventory.csv', 'text/csv', toCsv(listings.map((l) => ({ id: l.id, name: l.name, category: l.category, condition: l.condition, price: l.price, source: l.source, status: l.status }))))}><Download size={14} />Inventory CSV</Button>
          </div>
        </Panel>
      </div>

      {/* Pending Voluntary Donations */}
      <Panel label="Student Donations" title={`Pending Donation Reviews (${pendingDonations.length})`}>
        {pendingDonations.length === 0 ? (
          <EmptyState title="No pending donations" body="New voluntary student donations will appear here for pricing and approval." />
        ) : (
          <ul className="flex flex-col gap-3">
            {pendingDonations.map((d) => (
              <li key={d.id} className="rounded-md border border-ink bg-paper p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-lg font-bold">{d.name}</p>
                    <p className="text-xs text-mute">By {d.donorName} · {d.category} · {d.condition}{d.suggestedValue ? ` · Suggested ₹${d.suggestedValue}` : ''}</p>
                    <p className="mt-1 text-sm text-ink-3">{d.description}</p>
                  </div>
                  <Chip tone="warn">{d.status}</Chip>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-4">
                  <Input type="number" min={0} placeholder={`Price ₹ (e.g. ${d.suggestedValue ?? 100})`} value={donPrices[d.id] ?? String(d.suggestedValue ?? 100)} onChange={(e) => setDonPrices((p) => ({ ...p, [d.id]: e.target.value }))} />
                  <Input type="number" min={0} placeholder="Ref MRP ₹ (optional)" value={donRefs[d.id] ?? ''} onChange={(e) => setDonRefs((p) => ({ ...p, [d.id]: e.target.value }))} />
                  <Input placeholder="Review note (optional)" value={donNotes[d.id] ?? ''} onChange={(e) => setDonNotes((p) => ({ ...p, [d.id]: e.target.value }))} className="sm:col-span-2" />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" onClick={() => {
                    const price = Number(donPrices[d.id] ?? d.suggestedValue ?? 100)
                    const refP = Number(donRefs[d.id])
                    const r = reviewDonation(d.id, 'approved', price, Number.isFinite(refP) && refP > 0 ? refP : undefined, donNotes[d.id] ?? '', me, now)
                    if (r.ok) toast.success(`"${d.name}" approved and listed at ₹${price}.`)
                    else toast.error(r.error)
                  }}><Check size={14} />Approve &amp; List</Button>
                  <Button size="sm" variant="danger" onClick={() => {
                    const r = reviewDonation(d.id, 'rejected', 0, undefined, donNotes[d.id] ?? '', me, now)
                    if (r.ok) toast.info(`"${d.name}" rejected.`)
                    else toast.error(r.error)
                  }}><X size={14} />Reject</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* Confirm Reserved Sales & Handovers */}
      <Panel label="Marketplace Sales" title={`Reserved Handovers (${reservedOrders.length})`}>
        {reservedOrders.length === 0 ? (
          <EmptyState title="No pending handovers" body="When a student reserves an item in GiveBack Marketplace, confirm payment & handover here." />
        ) : (
          <ul className="divide-y divide-line">
            {reservedOrders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <Mono className="font-semibold">{o.refCode}</Mono> · <b>{o.itemName}</b>
                  <p className="text-xs text-mute">Buyer: {o.buyerName} · Simulated ₹{o.amount}</p>
                </div>
                <Button size="sm" variant="primary" onClick={() => {
                  const r = confirmSaleHandover(o.id, me, now)
                  if (r.ok) toast.success(`Handover ${o.refCode} confirmed. ₹${o.amount} credited to Education Fund.`)
                  else toast.error(r.error)
                }}><HeartHandshake size={14} />Confirm Payment &amp; Handover</Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* Unclaimed Item Disposal Review */}
      <Panel label="Authorised Disposal" title={`Unclaimed Found Items (${eligibleUnclaimed.length})`}>
        {eligibleUnclaimed.length === 0 ? (
          <EmptyState title="No unclaimed items in review" body="Found items awaiting owner outreach or disposal review appear here." />
        ) : (
          <ul className="flex flex-col gap-3">
            {eligibleUnclaimed.map((f) => {
              const sensitive = SENSITIVE_LOFO_CATEGORIES.has(f.category)
              const ageDays = Math.floor((now - f.createdAt) / (24 * 3_600_000))
              return (
                <li key={f.id} className="rounded-md border border-line bg-paper p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold">{f.name}</p>
                      <p className="text-xs text-mute">{f.category} · Found at {f.location} ({f.date}) · Held {Math.max(0, ageDays)}d (Policy: {policy.holdingPeriodDays}d)</p>
                    </div>
                    <div className="flex gap-1.5">
                      {sensitive && <Chip tone="bad"><ShieldAlert size={11} />Sensitive</Chip>}
                      <Chip tone="info">{f.status}</Chip>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    <Select aria-label="GiveBack category" value={dispCat[f.id] ?? 'Educational Supplies'} onChange={(e) => setDispCat((p) => ({ ...p, [f.id]: e.target.value as GiveBackCategory }))}>
                      {GIVEBACK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </Select>
                    <Select aria-label="Condition" value={dispCond[f.id] ?? 'Good'} onChange={(e) => setDispCond((p) => ({ ...p, [f.id]: e.target.value as ItemCondition }))}>
                      {ITEM_CONDITIONS.map((c) => <option key={c}>{c}</option>)}
                    </Select>
                    <Input type="number" min={0} placeholder="Price ₹ (e.g. 150)" value={dispPrice[f.id] ?? '150'} onChange={(e) => setDispPrice((p) => ({ ...p, [f.id]: e.target.value }))} />
                    <Input placeholder={sensitive ? 'Type "cleared" + policy justification' : 'Documented disposal approval note'} value={dispNote[f.id] ?? ''} onChange={(e) => setDispNote((p) => ({ ...p, [f.id]: e.target.value }))} />
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => {
                      const r = lofo.setItemStatus(f.id, 'found', 'disposal_review', me, now)
                      if (r.ok) toast.info(`"${f.name}" moved to Disposal Review.`)
                    }}><Gavel size={14} />Mark Disposal Review</Button>
                    <Button size="sm" variant="primary" onClick={() => {
                      const r = authorizeUnclaimedForMarketplace(
                        f,
                        Number(dispPrice[f.id] ?? 150),
                        undefined,
                        dispCat[f.id] ?? 'Educational Supplies',
                        dispCond[f.id] ?? 'Good',
                        dispNote[f.id] ?? '',
                        me,
                        now,
                      )
                      if (r.ok) {
                        lofo.setItemStatus(f.id, 'found', 'listed', me, now)
                        toast.success(`"${f.name}" authorised and listed in GiveBack Marketplace.`)
                      } else {
                        toast.error(r.error)
                      }
                    }}><Check size={14} />Authorise &amp; List in GiveBack</Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>

      {/* Record Educational Disbursement */}
      <Panel label="Disbursements (Simulated)" title="Record Educational Disbursement">
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()
            const r = recordDisbursement(
              {
                title: dTitle,
                recipient: dRecip,
                amount: Number(dAmt),
                beneficiariesCount: Number(dBen || 0),
                suppliesDistributed: Number(dSup || 0),
                notes: dNotes,
              },
              me,
              now,
            )
            if (r.ok) {
              toast.success(`Simulated disbursement ${r.data} recorded. Impact stats updated.`)
              setDTitle(''); setDRecip(''); setDAmt(''); setDBen(''); setDSup(''); setDNotes('')
            } else {
              toast.error(r.error)
            }
          }}
        >
          <Field label="Drive / Title">{(id) => <Input id={id} value={dTitle} onChange={(e) => setDTitle(e.target.value)} placeholder="e.g. Notebook Distribution Drive" />}</Field>
          <Field label="Recipient">{(id) => <Input id={id} value={dRecip} onChange={(e) => setDRecip(e.target.value)} placeholder="e.g. Zilla Parishad Primary School" />}</Field>
          <Field label={`Amount ₹ (max ₹${balance})`}>{(id) => <Input id={id} type="number" min={1} value={dAmt} onChange={(e) => setDAmt(e.target.value)} placeholder="150" />}</Field>
          <Field label="Verified beneficiaries">{(id) => <Input id={id} type="number" min={0} value={dBen} onChange={(e) => setDBen(e.target.value)} placeholder="10" />}</Field>
          <Field label="Supplies distributed">{(id) => <Input id={id} type="number" min={0} value={dSup} onChange={(e) => setDSup(e.target.value)} placeholder="20" />}</Field>
          <Field label="Notes">{(id) => <Input id={id} value={dNotes} onChange={(e) => setDNotes(e.target.value)} placeholder="Details of distribution" />}</Field>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <Button type="submit" variant="primary"><Coins size={15} />Record Simulated Disbursement</Button>
          </div>
        </form>
      </Panel>

      {/* Audit History */}
      <Panel label="Governance" title="GiveBack Audit Trail">
        <ul className="divide-y divide-line">
          {audit.slice(0, 12).map((a) => (
            <li key={a.id} className="flex flex-col gap-1 py-2 text-xs sm:flex-row sm:gap-4">
              <Mono className="w-44 shrink-0 text-mute">{fmtDateTime(a.at)}</Mono>
              <span>{a.summary}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
