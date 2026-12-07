import { Award, Heart, ShoppingBag, Coins, Sparkles, XCircle } from 'lucide-react'
import { useGiveBack } from '@/stores/giveback'
import { useMe, useNow } from '@/lib/hooks'
import { fmtDateTime } from '@/lib/time'
import { cn } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Chip, EmptyState, Label, Meter, Mono, Panel } from '@/components/ui'

export default function GiveBackContributions() {
  const me = useMe()
  const now = useNow(30_000)
  const { donations, purchases, moneyContributions, cancelReservation } = useGiveBack()

  const myDonations = donations.filter((d) => d.donorId === me.id)
  const myPurchases = purchases.filter((p) => p.buyerId === me.id)
  const myMoney = moneyContributions.filter((m) => m.donorId === me.id)

  const totalMoney = myMoney.reduce((a, b) => a + b.amount, 0)
  const completedActions = myDonations.length + myPurchases.filter((p) => p.status === 'completed').length + myMoney.length

  const badges = [
    { id: 'first', name: 'First Donation', desc: 'Submitted your first item or monetary contribution', earned: myDonations.length + myMoney.length >= 1 },
    { id: 'campus', name: 'Campus Contributor', desc: '2+ GiveBack contributions or purchases', earned: completedActions >= 2 },
    { id: 'kind', name: 'Kind Heart', desc: 'Made a direct monetary contribution to the Education Fund', earned: myMoney.length >= 1 },
    { id: 'edu', name: 'Education Supporter', desc: 'Contributed ₹100+ (simulated) towards learning supplies', earned: totalMoney >= 100 || myDonations.some((d) => d.status === 'sold') },
    { id: 'eco', name: 'Environment Hero', desc: 'Donated or reused a usable campus item', earned: myDonations.length >= 1 || myPurchases.some((p) => p.status === 'completed') },
  ]

  const earnedCount = badges.filter((b) => b.earned).length

  return (
    <div className="flex flex-col gap-6">
      <section className="dark-surface relative overflow-hidden rounded-md border border-ink bg-ink p-5 text-paper">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.07]" aria-hidden />
        <div className="relative z-10 grid gap-4 sm:grid-cols-4">
          <div>
            <Label className="text-lime">Items Donated</Label>
            <p className="mt-1 font-display text-3xl font-bold">{myDonations.length}</p>
          </div>
          <div>
            <Label className="text-lime">Items Purchased / Held</Label>
            <p className="mt-1 font-display text-3xl font-bold">{myPurchases.filter((p) => p.status !== 'cancelled').length}</p>
          </div>
          <div>
            <Label className="text-lime">Money Contributed</Label>
            <p className="mt-1 font-display text-3xl font-bold">₹{totalMoney}</p>
            <p className="text-[11px] text-paper/60">Simulated</p>
          </div>
          <div>
            <Label className="text-lime">Badges Earned</Label>
            <p className="mt-1 font-display text-3xl font-bold">{earnedCount} / {badges.length}</p>
          </div>
        </div>
      </section>

      {/* Badges & Milestones */}
      <Panel label="Milestones" title="Earned Badges" action={<Chip tone="lime">{earnedCount} unlocked</Chip>}>
        <div className="mb-4 max-w-md">
          <div className="mb-1 flex justify-between text-xs">
            <span>Contribution milestone ({completedActions}/5 actions)</span>
            <Mono>{Math.min(100, Math.round((completedActions / 5) * 100))}%</Mono>
          </div>
          <Meter value={Math.min(1, completedActions / 5)} tone="ok" />
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {badges.map((b) => (
            <li
              key={b.id}
              className={cn(
                'flex flex-col gap-1.5 rounded-md border p-3.5 transition-all',
                b.earned ? 'border-ink bg-lime/25' : 'border-line bg-paper-2 opacity-60',
              )}
            >
              <div className="flex items-center justify-between">
                <Award size={18} className={b.earned ? 'text-[#bc6266]' : 'text-mute'} />
                <Chip tone={b.earned ? 'ok' : 'neutral'}>{b.earned ? 'Earned' : 'Locked'}</Chip>
              </div>
              <p className="font-display text-sm font-bold">{b.name}</p>
              <p className="text-xs text-ink-3">{b.desc}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Donated Items */}
        <Panel label="Your items" title={`Donated Items (${myDonations.length})`}>
          {myDonations.length === 0 ? (
            <EmptyState title="No donated items" body="Items you donate in the Donate tab will appear here." />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {myDonations.map((d) => (
                <li key={d.id} className="rounded-md border border-line bg-paper p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{d.name}</span>
                    <Chip tone={d.status === 'sold' || d.status === 'listed' ? 'ok' : d.status === 'rejected' ? 'bad' : 'warn'}>{d.status}</Chip>
                  </div>
                  <p className="mt-1 text-xs text-mute">{d.category} · {d.condition}{d.approvedPrice !== undefined ? ` · ₹${d.approvedPrice}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Purchased / Reserved Items */}
        <Panel label="Marketplace" title={`Purchases & Holds (${myPurchases.length})`}>
          {myPurchases.length === 0 ? (
            <EmptyState title="No purchases yet" body="Reserve or purchase affordable items from the GiveBack Marketplace." />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {myPurchases.map((p) => (
                <li key={p.id} className="rounded-md border border-line bg-paper p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{p.itemName}</span>
                    <Chip tone={p.status === 'completed' ? 'ok' : p.status === 'reserved' ? 'warn' : 'neutral'}>{p.status}</Chip>
                  </div>
                  <p className="mt-1 font-mono text-xs text-mute">{p.refCode} · ₹{p.amount} (simulated)</p>
                  {p.status === 'reserved' && (
                    <Button
                      size="sm"
                      variant="danger"
                      className="mt-2"
                      onClick={() => {
                        const r = cancelReservation(p.id, me, now)
                        if (r.ok) toast.info('Reservation cancelled and item restored.')
                        else toast.error(r.error)
                      }}
                    >
                      <XCircle size={13} />Cancel Reservation
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Money Contributed */}
        <Panel label="Private view" title={`Money Contributed (₹${totalMoney})`}>
          {myMoney.length === 0 ? (
            <EmptyState title="No monetary gifts" body="Support children's education with a simulated ₹10–₹100 contribution." />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {myMoney.map((m) => (
                <li key={m.id} className="rounded-md border border-line bg-paper p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Mono className="font-semibold">₹{m.amount}</Mono>
                    <div className="flex gap-1.5">
                      {m.anonymous && <Chip tone="info">Anonymous</Chip>}
                      <Chip tone="ok">Recorded</Chip>
                    </div>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-mute">{m.refCode} · {fmtDateTime(m.createdAt)}</p>
                  {m.message && <p className="mt-1 text-xs text-ink-3">"{m.message}"</p>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <span className="hidden"><Heart /><ShoppingBag /><Coins /><Sparkles /></span>
    </div>
  )
}
