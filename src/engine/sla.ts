import type { Priority } from './types'

// Impact x urgency matrix. Rows are impact, columns are urgency. This is the simulator's own policy,
// built on the common ITSM approach of deriving priority from both values.
const MATRIX: Priority[][] = [[1, 2, 3], [2, 3, 3], [3, 3, 4]]
export const priorityFor = (impact: 1 | 2 | 3, urgency: 1 | 2 | 3): Priority => MATRIX[impact - 1][urgency - 1]

export const IMPACT = { 1: 'The whole site or company, or all customers', 2: 'A team, a shared service, or a safety or data risk', 3: 'One person' } as const
export const URGENCY = { 1: 'Work is stopped, or damage is growing right now', 2: 'Needed today, some work is possible', 3: 'Can wait until tomorrow or later without harm' } as const

export const SLA: Record<Priority, { label: string; respondMin: number; resolveMin: number }> = {
  1: { label: 'Critical', respondMin: 15, resolveMin: 120 }, 2: { label: 'High', respondMin: 30, resolveMin: 240 },
  3: { label: 'Medium', respondMin: 120, resolveMin: 480 }, 4: { label: 'Low', respondMin: 240, resolveMin: 1440 },
}
