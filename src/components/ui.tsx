import { type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, CheckCircle2, AlertTriangle, Info } from 'lucide-react'
import { cn } from '@/lib/util'
import { useToast } from '@/stores/toast'
import type { RoomStatus } from '@/types'

type Variant = 'primary' | 'dark' | 'ghost' | 'danger' | 'outline'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-lime text-ink border-ink hover:bg-lime-d active:translate-y-px',
  dark: 'bg-ink text-paper border-ink hover:bg-ink-3 dark-surface',
  ghost: 'bg-transparent text-ink border-transparent hover:bg-paper-2',
  outline: 'bg-transparent text-ink border-line hover:border-ink hover:bg-white/60',
  danger: 'bg-bad text-white border-bad hover:brightness-95',
}
export function Button({ variant = 'outline', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      {...p}
      className={cn(
        'inline-flex items-center justify-center gap-2 border font-medium rounded-md transition-colors select-none disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap',
        size === 'sm' ? 'min-h-9 px-3 text-sm' : size === 'lg' ? 'min-h-12 px-6 text-base' : 'min-h-11 px-4 text-sm',
        VARIANTS[variant], className,
      )}
    />
  )
}

export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('font-mono tabular text-[0.92em]', className)}>{children}</span>
}

export const STATUS_STYLE: Record<RoomStatus, { label: string; dot: string; chip: string }> = {
  available: { label: 'Available', dot: 'bg-ok', chip: 'bg-ok-bg text-ok' },
  reserved: { label: 'Reserved', dot: 'bg-warn', chip: 'bg-warn-bg text-[#8a5a00]' },
  occupied: { label: 'Occupied', dot: 'bg-bad', chip: 'bg-bad-bg text-bad' },
  maintenance: { label: 'Maintenance', dot: 'bg-ink', chip: 'bg-ink text-lime' },
}
export function Chip({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'ok' | 'warn' | 'bad' | 'ink' | 'lime' | 'info'; className?: string }) {
  const t = { neutral: 'bg-paper-2 text-ink-3', ok: 'bg-ok-bg text-ok', warn: 'bg-warn-bg text-[#8a5a00]', bad: 'bg-bad-bg text-bad', ink: 'bg-ink text-lime', lime: 'bg-lime text-ink', info: 'bg-info-bg text-ink-3' }[tone]
  return <span className={cn('inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider font-mono', t, className)}>{children}</span>
}
export function StatusChip({ status }: { status: RoomStatus }) {
  const s = STATUS_STYLE[status]
  return <span className={cn('inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider font-mono', s.chip)}><span className={cn('size-1.5 rounded-full', s.dot)} />{s.label}</span>
}

/** Small architectural label: "02 / ROOMS" */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('font-mono text-[11px] uppercase tracking-[0.14em] text-mute', className)}>{children}</p>
}

export function PageHeader({ index, section, title, children, sub }: { index: string; section: string; title: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-ink pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <Label><span className="text-ink">{index}</span> / {section}</Label>
        <h1 className="mt-1 text-3xl font-bold leading-none sm:text-4xl">{title}</h1>
        {sub && <p className="mt-2 max-w-xl text-sm text-mute">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}

export function Panel({ title, label, action, children, className, dark }: { title?: string; label?: string; action?: ReactNode; children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <section className={cn('border', dark ? 'dark-surface border-ink bg-ink text-paper' : 'border-line bg-white/55', 'rounded-md', className)}>
      {(title || action) && (
        <div className={cn('flex items-center justify-between gap-3 border-b px-4 py-3', dark ? 'border-ink-3' : 'border-line')}>
          <div>
            {label && <Label className={dark ? 'text-lime' : ''}>{label}</Label>}
            <h2 className="text-base font-semibold">{title}</h2>
          </div>
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  )
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: ReactNode }>; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full overflow-x-auto no-scrollbar rounded-md border border-ink bg-paper p-0.5">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn('min-h-10 shrink-0 rounded-[5px] px-3.5 text-sm font-medium transition-colors', value === o.value ? 'bg-ink text-lime' : 'text-ink-3 hover:bg-paper-2')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

const fieldCls = 'min-h-11 w-full rounded-md border border-line bg-white px-3 text-sm text-ink placeholder:text-mute/70 focus:border-ink disabled:bg-paper-2 disabled:text-mute'
export function Field({ label, hint, children, error }: { label: string; hint?: string; error?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{label}</label>
      {children(id)}
      {hint && !error && <p className="text-xs text-mute">{hint}</p>}
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
    </div>
  )
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cn(fieldCls, p.className)} />
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cn(fieldCls, 'pr-8', p.className)} />
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cn(fieldCls, 'min-h-24 py-2.5', p.className)} />

/** Dialog on desktop, bottom sheet on mobile. */
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const prev = useRef<Element | null>(null)
  useEffect(() => {
    if (!open) return
    prev.current = document.activeElement
    const el = ref.current
    el?.querySelector<HTMLElement>('[data-autofocus], input, select, textarea, button:not([data-close])')?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
      if (e.key === 'Tab' && el) {
        const f = [...el.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')]
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', key)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; (prev.current as HTMLElement | null)?.focus?.() }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-ink/55" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title}
        className={cn('enter relative max-h-[90dvh] w-full overflow-y-auto rounded-t-xl border border-ink bg-paper shadow-2xl sm:rounded-lg', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-paper px-5 py-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button data-close onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-md hover:bg-paper-2"><X size={20} /></button>
        </div>
        <div className="p-5 pb-safe">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function Confirm({ open, title, body, confirmLabel, onConfirm, onClose, danger }: { open: boolean; title: string; body: string; confirmLabel: string; onConfirm: () => void; onClose: () => void; danger?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-sm text-ink-3">{body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Keep it</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose() }}>{confirmLabel}</Button>
      </div>
    </Sheet>
  )
}

export function Toaster() {
  const { toasts, dismiss } = useToast()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} role="status" className="enter dark-surface pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-md border border-ink bg-ink px-4 py-3 text-sm text-paper shadow-xl">
          {t.kind === 'success' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-lime" /> : t.kind === 'error' ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#ff8a75]" /> : <Info size={18} className="mt-0.5 shrink-0 text-lime" />}
          <p className="flex-1">{t.text}</p>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="-m-2 grid size-10 place-items-center text-paper/70 hover:text-paper"><X size={16} /></button>
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-md border border-dashed border-line px-6 py-10 text-center">
      <svg width="88" height="64" viewBox="0 0 88 64" fill="none" aria-hidden>
        <rect x="6" y="14" width="76" height="44" stroke="#171C1F" strokeWidth="1.5" />
        <path d="M6 30h76M34 14v44" stroke="#D8D6CE" />
        <rect x="40" y="36" width="36" height="16" fill="#C8F169" stroke="#171C1F" strokeWidth="1.5" />
        <path d="M16 6h56" stroke="#171C1F" strokeWidth="1.5" strokeDasharray="3 4" />
      </svg>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-mute">{children ? body : body}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

export function CampusMark({ size = 32, dark }: { size?: number; dark?: boolean }) {
  const c = dark ? '#F4F2EB' : '#171C1F'
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect x="1.5" y="1.5" width="29" height="29" stroke={c} strokeWidth="1.5" />
      <path d="M1.5 16h13V1.5M16 30.5V22h14.5" stroke={c} strokeWidth="1.5" />
      <path d="M6 26l6-6 5 3 8-9" stroke="#C8F169" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="25" cy="14" r="2.5" fill="#C8F169" stroke={c} strokeWidth="1.2" />
    </svg>
  )
}

export function Meter({ value, tone }: { value: number; tone: 'ok' | 'warn' | 'bad' }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full transition-all duration-700', tone === 'ok' ? 'bg-ok' : tone === 'warn' ? 'bg-warn' : 'bg-bad')} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  )
}
