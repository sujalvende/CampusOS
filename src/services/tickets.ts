import type { Ticket, MaintenanceCategory } from '@/types'
import { HOUR, MIN } from '@/lib/time'

export const ASSIGNEES = ['IT Team', 'Electrical Crew', 'Housekeeping', 'Plumbing Crew', 'Civil Works', 'Suresh Patil']
export const AUTO_ROUTE: Partial<Record<MaintenanceCategory, string>> = {
  it_equipment: 'IT Team', electrical: 'Electrical Crew', plumbing: 'Plumbing Crew',
}
export const SLA_MS = 4 * HOUR
export type Sla = 'met' | 'missed' | 'ok' | 'risk' | 'overdue'
export function slaState(t: Ticket, now: number): { state: Sla; remaining: number } {
  if (t.status === 'resolved') return { state: (t.resolvedAt ?? now) <= t.slaDeadline ? 'met' : 'missed', remaining: 0 }
  const remaining = t.slaDeadline - now
  return { state: remaining < 0 ? 'overdue' : remaining < 60 * MIN ? 'risk' : 'ok', remaining }
}
export const SLA_LABEL: Record<Sla, string> = { met: 'SLA met', missed: 'SLA missed', ok: 'On track', risk: 'At risk', overdue: 'Overdue' }
