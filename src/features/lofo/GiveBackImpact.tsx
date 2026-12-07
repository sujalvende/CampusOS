import { Leaf, GraduationCap, Coins, PackageCheck, HeartHandshake } from 'lucide-react'
import { useGiveBack } from '@/stores/giveback'
import { fmtDateTime } from '@/lib/time'
import { Chip, Label, Meter, Mono, Panel } from '@/components/ui'

export default function GiveBackImpact() {
  const { listings, donations, purchases, ledger, disbursements } = useGiveBack()

  const totalRaised = ledger.filter((e) => e.amount > 0).reduce((a, b) => a + b.amount, 0)
  const totalDisbursed = ledger.filter((e) => e.amount < 0).reduce((a, b) => a + Math.abs(b.amount), 0)
  const availableBalance = totalRaised - totalDisbursed

  const completedSales = purchases.filter((p) => p.status === 'completed').length
  const itemsReused = listings.filter((l) => l.status === 'sold').length
  const studentDonations = donations.length
  const recordedBeneficiaries = disbursements.reduce((a, b) => a + b.beneficiariesCount, 0)
  const suppliesDistributed = disbursements.reduce((a, b) => a + b.suppliesDistributed, 0)

  const nextMilestone = totalRaised < 500 ? 500 : totalRaised < 1000 ? 1000 : 2500

  return (
    <div className="flex flex-col gap-6">
      {/* Mission Banner */}
      <section className="dark-surface relative overflow-hidden rounded-md border border-ink bg-ink p-6 text-paper">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.07]" aria-hidden />
        <div className="relative z-10 max-w-3xl">
          <Label className="text-lime">LOFO GiveBack · Our Impact (Simulated Ledger)</Label>
          <h2 className="mt-2 font-display text-2xl font-bold leading-snug sm:text-4xl">
            &ldquo;One person&apos;s unused belongings can become another person&apos;s opportunity to learn.&rdquo;
          </h2>
          <p className="mt-2 text-sm text-paper/75">
            Every figure below is computed directly from recorded GiveBack prototype transactions, item sales, and verified disbursements.
          </p>
        </div>
      </section>

      {/* Core Impact Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { icon: Coins, label: 'Total Amount Raised', value: `₹${totalRaised}`, sub: `Available fund balance: ₹${availableBalance} · Disbursed: ₹${totalDisbursed}` },
          { icon: PackageCheck, label: 'Items Reused & Sales', value: `${itemsReused}`, sub: `${completedSales} completed sales · ${studentDonations} student donations` },
          { icon: GraduationCap, label: 'Recorded Beneficiaries', value: `${recordedBeneficiaries}`, sub: `${suppliesDistributed} educational supplies recorded across ${disbursements.length} disbursement${disbursements.length === 1 ? '' : 's'}` },
        ].map((c) => (
          <Panel key={c.label} className="transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0_var(--color-ink)]">
            <div className="flex items-start justify-between">
              <div>
                <Label>{c.label}</Label>
                <p className="mt-1 font-display text-4xl font-bold">{c.value}</p>
              </div>
              <c.icon size={22} className="text-[#d27d54]" />
            </div>
            <p className="mt-2 text-xs text-mute">{c.sub}</p>
          </Panel>
        ))}
      </div>

      {/* Milestones & Environmental Reuse */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel label="Milestones" title="Education Fund Progress">
          <div className="mb-2 flex justify-between text-sm">
            <span>Raised towards ₹{nextMilestone} campus goal</span>
            <Mono className="font-semibold">₹{totalRaised} / ₹{nextMilestone}</Mono>
          </div>
          <Meter value={Math.min(1, totalRaised / nextMilestone)} tone="ok" />
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-md border border-line bg-paper p-3">
              <Label>Environmental Reuse</Label>
              <p className="mt-1 flex items-center gap-1.5 font-display text-xl font-bold text-ok"><Leaf size={16} />{itemsReused} items</p>
              <p className="mt-0.5 text-mute">Kept in active student circulation instead of waste.</p>
            </div>
            <div className="rounded-md border border-line bg-paper p-3">
              <Label>Community Gifts</Label>
              <p className="mt-1 flex items-center gap-1.5 font-display text-xl font-bold text-[#bc6266]"><HeartHandshake size={16} />{studentDonations} donated</p>
              <p className="mt-0.5 text-mute">Voluntarily shared by CampusOS students &amp; staff.</p>
            </div>
          </div>
        </Panel>

        <Panel label="Verified Distributions" title="Recorded Disbursements & Stories">
          {disbursements.length === 0 ? (
            <p className="text-sm text-mute">No disbursements recorded yet. Only verified distributions are counted.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {disbursements.map((d) => (
                <li key={d.id} className="rounded-md border border-line bg-paper p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-base font-bold">{d.title}</span>
                    <Chip tone="ok">₹{d.amount} · {d.beneficiariesCount} students</Chip>
                  </div>
                  <p className="mt-1 text-xs text-ink-3">{d.recipient} · {d.suppliesDistributed} supplies distributed</p>
                  {d.notes && <p className="mt-1 text-xs text-mute">{d.notes}</p>}
                  <p className="mt-1 font-mono text-[10px] text-mute">{d.refCode} · Approved by {d.approvedBy} · {fmtDateTime(d.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Central Education Donation Ledger */}
      <Panel label="Transparent Accounting (Simulated)" title="Education Donation Ledger">
        <ul className="divide-y divide-line">
          {ledger.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
              <Mono className="w-28 shrink-0 text-xs font-semibold">{e.refCode}</Mono>
              <div className="min-w-0 basis-full flex-1 sm:basis-auto">
                <p className="font-medium">{e.description}</p>
                <p className="text-xs text-mute">{e.actorName} · {fmtDateTime(e.at)}</p>
              </div>
              <Chip tone={e.amount >= 0 ? 'ok' : 'info'}>
                {e.amount >= 0 ? `+₹${e.amount}` : `-₹${Math.abs(e.amount)}`}
              </Chip>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
