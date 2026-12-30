import type { Priority } from './types'

// Impact x urgency matrix. Rows are impact, columns are urgency. This is the simulator's own policy,
// built on the common ITSM approach of deriving priority from both values.
const MATRIX: Priority[][] = [[1, 2, 3], [2, 3, 4], [3, 4, 4]]
export const priorityFor = (impact: 1 | 2 | 3, urgency: 1 | 2 | 3): Priority => MATRIX[impact - 1][urgency - 1]

export const IMPACT = { 1: 'Whole site, many people, or a serious security risk', 2: 'A team, or one person who cannot work', 3: 'One person who can still work' } as const
export const URGENCY = { 1: 'Work is stopped or damage is growing now', 2: 'Needed today', 3: 'Can wait or has a workaround' } as const

export const SLA: Record<Priority, { label: string; respondMin: number; resolveMin: number }> = {
  1: { label: 'Critical', respondMin: 15, resolveMin: 120 }, 2: { label: 'High', respondMin: 30, resolveMin: 240 },
  3: { label: 'Medium', respondMin: 120, resolveMin: 480 }, 4: { label: 'Low', respondMin: 240, resolveMin: 1440 },
}
