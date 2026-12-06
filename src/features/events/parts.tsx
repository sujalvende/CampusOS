import type { NoticeCategory } from '@/types'
import { Chip } from '@/components/ui'

export const CAT_STYLE: Record<NoticeCategory, { tone: 'info' | 'bad' | 'ok' | 'warn' | 'lime'; bar: string }> = {
  academic: { tone: 'info', bar: 'bg-ink-3' },
  event: { tone: 'lime', bar: 'bg-lime-d' },
  urgent: { tone: 'bad', bar: 'bg-bad' },
  sports: { tone: 'ok', bar: 'bg-ok' },
  administrative: { tone: 'warn', bar: 'bg-warn' },
}
export const CatChip = ({ c }: { c: NoticeCategory }) => <Chip tone={CAT_STYLE[c].tone}>{c}</Chip>
export const CATS: NoticeCategory[] = ['academic', 'event', 'urgent', 'sports', 'administrative']
