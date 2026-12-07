import { useState } from 'react'
import { HeartHandshake, Coins, CheckCircle2, Info } from 'lucide-react'
import { GIVEBACK_CATEGORIES, ITEM_CONDITIONS, type GiveBackCategory, type ItemCondition } from '@/types/giveback'
import { useGiveBack } from '@/stores/giveback'
import { useMe, useNow } from '@/lib/hooks'
import { givebackArtwork } from '@/data/givebackSeed'
import { fmtDateTime } from '@/lib/time'
import { cn } from '@/lib/util'
import { toast } from '@/stores/toast'
import { Button, Chip, Field, Input, Label, Mono, Panel, Select, Textarea } from '@/components/ui'
import { PhotoPicker } from '@/features/maintenance/parts'

const PRESET_AMOUNTS = [10, 20, 50, 100]

export default function GiveBackDonate() {
  const me = useMe()
  const now = useNow(30_000)
  const { moneyContributions, submitDonation, donateMoney } = useGiveBack()

  // Donate an Item state
  const [name, setName] = useState('')
  const [category, setCategory] = useState<GiveBackCategory>('Textbooks')
  const [condition, setCondition] = useState<ItemCondition>('Like New')
  const [description, setDescription] = useState('')
  const [suggestedValue, setSuggestedValue] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false)
  const [donationConsent, setDonationConsent] = useState(false)
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({})

  // Donate Money state
  const [amount, setAmount] = useState<number>(50)
  const [customAmount, setCustomAmount] = useState<string>('')
  const [anonymous, setAnonymous] = useState(false)
  const [donorName, setDonorName] = useState(me.fullName)
  const [message, setMessage] = useState('')
  const [lastRef, setLastRef] = useState<string | null>(null)

  const handleItemSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (name.trim().length < 2) errs.name = 'Enter an item name.'
    if (description.trim().length < 10) errs.description = 'Describe the item in at least 10 characters.'
    if (!ownershipConfirmed) errs.ownership = 'Please confirm ownership.'
    if (!donationConsent) errs.consent = 'Please confirm voluntary donation consent.'
    if (Object.keys(errs).length > 0) {
      setItemErrors(errs)
      return
    }
    setItemErrors({})
    const val = Number(suggestedValue)
    const r = submitDonation(
      {
        name,
        category,
        description,
        condition,
        photo: photo ?? givebackArtwork(category, name.trim()),
        suggestedValue: Number.isFinite(val) && val > 0 ? val : undefined,
        ownershipConfirmed,
        donationConsent,
      },
      me,
      now,
    )
    if (r.ok) {
      toast.success('Thank you! Your voluntary donation was submitted for admin review.')
      setName('')
      setDescription('')
      setSuggestedValue('')
      setPhoto(null)
      setOwnershipConfirmed(false)
      setDonationConsent(false)
    } else {
      toast.error(r.error)
    }
  }

  const effectiveAmount = customAmount.trim() ? Number(customAmount) : amount

  const handleMoneySubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const r = donateMoney(effectiveAmount, anonymous, donorName, message, me, now)
    if (r.ok) {
      setLastRef(r.data)
      toast.success(`Simulated contribution of ₹${Math.round(effectiveAmount)} recorded (${r.data}).`)
      setMessage('')
      setCustomAmount('')
    } else {
      toast.error(r.error)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* ================= DONATE AN ITEM ================= */}
      <div className="lg:col-span-7">
        <Panel label="Voluntary Item Donation" title="Donate an Item">
          <p className="mb-4 text-sm text-ink-3">
            Voluntarily donate usable textbooks, notebooks, calculators, or bags. Workflow: <Mono>Submitted → Under Review → Approved → Listed → Sold</Mono>.
          </p>
          <form onSubmit={handleItemSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="Item name" error={itemErrors.name}>
              {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Discrete Mathematics Textbook" />}
            </Field>
            <Field label="Category">
              {(id) => (
                <Select id={id} value={category} onChange={(e) => setCategory(e.target.value as GiveBackCategory)}>
                  {GIVEBACK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Item condition">
              {(id) => (
                <Select id={id} value={condition} onChange={(e) => setCondition(e.target.value as ItemCondition)}>
                  {ITEM_CONDITIONS.map((c) => <option key={c}>{c}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Suggested value ₹ (optional)">
              {(id) => <Input id={id} type="number" min={0} value={suggestedValue} onChange={(e) => setSuggestedValue(e.target.value)} placeholder="e.g. 150" />}
            </Field>
            <div className="sm:col-span-2">
              <Field label="Description" error={itemErrors.description}>
                {(id) => <Textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Edition, condition notes, included accessories..." />}
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Label className="mb-1.5">Photograph (optional, compressed)</Label>
              <PhotoPicker value={photo} onChange={setPhoto} label="Upload donation photo" />
            </div>
            <div className="sm:col-span-2 flex flex-col gap-2 rounded-md border border-line bg-paper-2 p-3">
              <label className="flex min-h-10 items-start gap-2.5 text-sm">
                <input type="checkbox" checked={ownershipConfirmed} onChange={(e) => setOwnershipConfirmed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-ink" />
                <span>I confirm that I am the rightful owner of this item (this is a voluntary donation, not a found belonging).</span>
              </label>
              {itemErrors.ownership && <p className="text-xs text-bad">{itemErrors.ownership}</p>}
              <label className="flex min-h-10 items-start gap-2.5 text-sm">
                <input type="checkbox" checked={donationConsent} onChange={(e) => setDonationConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-ink" />
                <span>I consent to GiveBack listing this item at an affordable price with proceeds directed to the Education Fund.</span>
              </label>
              {itemErrors.consent && <p className="text-xs text-bad">{itemErrors.consent}</p>}
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="inline-flex min-h-12 items-center gap-2 rounded-md border border-ink bg-[#d27d54] px-6 text-sm font-semibold text-white transition-all hover:bg-[#bc6266]"
              >
                <HeartHandshake size={16} />Submit Item Donation
              </button>
            </div>
          </form>
        </Panel>
      </div>

      {/* ================= DONATE MONEY ================= */}
      <div className="flex flex-col gap-5 lg:col-span-5">
        <Panel label="Education Fund · Simulated" title="Donate Money">
          <div className="mb-4 flex items-start gap-2 rounded-md border border-line bg-info-bg/50 p-3 text-xs text-ink-3">
            <Info size={15} className="mt-0.5 shrink-0" />
            <span>
              <b>Prototype notice:</b> Contributions are simulated in <Mono>localStorage</Mono>. No real money is transferred, no card/bank details are collected, and Section 80G tax benefits are not claimed.
            </span>
          </div>

          <form onSubmit={handleMoneySubmit} className="flex flex-col gap-4">
            <div>
              <Label className="mb-1.5">Select amount</Label>
              <div className="grid grid-cols-4 gap-2">
                {PRESET_AMOUNTS.map((p) => {
                  const active = !customAmount.trim() && amount === p
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => { setAmount(p); setCustomAmount('') }}
                      className={cn(
                        'min-h-11 rounded-md border font-mono text-sm font-semibold transition-all',
                        active ? 'border-ink bg-[#d27d54] text-white' : 'border-line bg-white hover:border-ink',
                      )}
                    >
                      ₹{p}
                    </button>
                  )
                })}
              </div>
            </div>

            <Field label="Or custom amount (₹)">
              {(id) => <Input id={id} type="number" min={1} max={100000} value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} placeholder="Enter custom ₹ amount" />}
            </Field>

            <label className="flex min-h-10 items-center gap-2.5 text-sm">
              <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="size-5 accent-ink" />
              <span>Donate anonymously (hide my name publicly)</span>
            </label>

            {!anonymous && (
              <Field label="Donor display name">
                {(id) => <Input id={id} value={donorName} onChange={(e) => setDonorName(e.target.value)} />}
              </Field>
            )}

            <Field label="Message (optional)">
              {(id) => <Input id={id} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Words of encouragement..." maxLength={140} />}
            </Field>

            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-ink bg-[#d27d54] px-5 text-sm font-semibold text-white transition-all hover:bg-[#bc6266]"
            >
              <Coins size={16} />Contribute ₹{Number.isFinite(effectiveAmount) && effectiveAmount > 0 ? Math.round(effectiveAmount) : 0} (Simulated)
            </button>
          </form>

          {lastRef && (
            <div className="mt-4 flex items-center gap-2.5 rounded-md border border-ok bg-ok-bg p-3 text-xs text-ok">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>Confirmed! Reference <Mono className="font-semibold">{lastRef}</Mono> added to the Education Donation Ledger.</span>
            </div>
          )}
        </Panel>

        <Panel label="Recent" title="Monetary Contributions">
          <ul className="divide-y divide-line">
            {moneyContributions.slice(0, 5).map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{m.anonymous ? 'Anonymous Donor' : m.donorName}</p>
                  {m.message && <p className="truncate text-xs text-mute">"{m.message}"</p>}
                  <p className="font-mono text-[10px] text-mute">{m.refCode} · {fmtDateTime(m.createdAt)}</p>
                </div>
                <Chip tone="ok">₹{m.amount}</Chip>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
