import type { Priority, Scenario } from '../engine/types'
import { priorityFor, SLA } from '../engine/sla'

// A timed mock shift: tickets arrive over time, the clock runs ten times faster than real time,
// and the order in which the learner picks tickets up is scored. Pure functions, seeded, testable.

export type ShiftLength = 15 | 30 | 45
export type ShiftLevel = 'tier1' | 'mixed'
/** `replied` is when the user first heard from the learner. Taking a ticket without a word isn't a response. */
export interface ShiftTicket { id: string; arrives: number; taken?: number; replied?: number; closed?: number; score?: number; escalated?: boolean }
/** How fast the office clock runs. `open` has no closing time and no time targets, for people who need as long as they need. */
export type Pace = 'normal' | 'relaxed' | 'open'
export const RATE: Record<Pace, number> = { normal: 1, relaxed: 0.5, open: 1 }
/** `elapsed` counts shift seconds, `extra` is time the learner added. A saved shift from an older version has no pace. */
export interface Shift { v: 1; seed: number; length: ShiftLength; level: ShiftLevel; elapsed: number; tickets: ShiftTicket[]; ended: boolean; pace?: Pace; extra?: number }
export const paceOf = (s: Shift): Pace => (s.pace && s.pace in RATE ? s.pace : 'normal')
/** Real seconds until the shift ends, or null if it has no time limit. */
export const secondsLeft = (s: Shift): number | null => (paceOf(s) === 'open' ? null : Math.max(0, (s.length * 60 + (s.extra ?? 0) - s.elapsed) / RATE[paceOf(s)]))

/** One real second is ten simulated seconds, so one simulated minute lasts six real seconds. */
export const SPEED = 10
export const TICKETS: Record<ShiftLength, number> = { 15: 3, 30: 5, 45: 7 }
const simMin = (min: number) => (min * 60) / SPEED

export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export function shuffle<T>(xs: readonly T[], seed: number): T[] {
  const r = rng(seed); const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
export const hash = (s: string): number => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

export const prio = (sc: Scenario): Priority => priorityFor(sc.impact, sc.urgency)

/** Picks a workload with a spread of priorities and no two tickets from the same user. `recent` ids are used only if nothing else fits. */
export function createShift(all: Scenario[], length: ShiftLength, level: ShiftLevel, seed: number, recent: string[] = [], pace: Pace = 'normal'): Shift {
  const n = TICKETS[length]
  const pool = shuffle(all.filter((s) => (level === 'tier1' ? s.tier === 1 && s.difficulty <= 3 : s.difficulty <= 4)), seed)
  pool.sort((a, b) => Number(recent.includes(a.id)) - Number(recent.includes(b.id)))
  const picked: Scenario[] = []
  const take = (ok: (s: Scenario) => boolean) => {
    const s = pool.find((x) => !picked.includes(x) && ok(x) && !picked.some((p) => p.user === x.user) && picked.filter((p) => p.category === x.category).length < 2) ?? pool.find((x) => !picked.includes(x) && ok(x))
    if (s) picked.push(s)
  }
  take((s) => prio(s) <= 2)
  take((s) => prio(s) === 4)
  while (picked.length < n) { const before = picked.length; take(() => true); if (picked.length === before) break }
  // The most important ticket arrives second, shortly after the first, so the learner has to notice it.
  const top = picked.reduce((a, b) => (prio(b) < prio(a) ? b : a))
  const rest = shuffle(picked.filter((x) => x !== top), seed + 1)
  const order = [rest[0], top, ...rest.slice(1)].filter(Boolean)
  const span = length * 60 * 0.55
  const tickets = order.map((s, i) => ({ id: s.id, arrives: i === 0 ? 0 : i === 1 ? 20 : Math.round((span * (i - 1)) / Math.max(1, order.length - 2)) }))
  return { v: 1, seed, length, level, elapsed: 0, tickets, ended: false, pace, extra: 0 }
}

export const arrived = (s: Shift): ShiftTicket[] => s.tickets.filter((t) => t.arrives <= s.elapsed)
export const isOver = (s: Shift): boolean => s.ended || secondsLeft(s) === 0 || s.tickets.every((t) => t.closed !== undefined)
export const simClock = (elapsed: number): string => { const m = 8 * 60 + Math.floor((elapsed * SPEED) / 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }

/** Real seconds from arrival within which the user must get a first reply, and the ticket must be closed. */
export const targets = (p: Priority) => ({ respond: simMin(SLA[p].respondMin), resolve: simMin(SLA[p].resolveMin) })

export interface TicketResult { ticket: ShiftTicket; priority: Priority; responded: 'met' | 'missed' | 'open'; resolved: 'met' | 'missed' | 'open' }
export function ticketResult(s: Shift, t: ShiftTicket, sc: Scenario): TicketResult {
  const p = prio(sc); const g = targets(p)
  const state = (at: number | undefined, limit: number) => (at !== undefined ? (at - t.arrives <= limit ? 'met' : 'missed') : s.elapsed - t.arrives > limit ? 'missed' : 'open')
  return { ticket: t, priority: p, responded: state(t.replied, g.respond), resolved: state(t.closed, g.resolve) }
}

/** Closing about 60% of the planned tickets well is a full result. Fewer than that lowers the quality score. */
export const expectedClosed = (s: Shift): number => Math.max(1, Math.round(s.tickets.length * 0.6))
/** True if the learner stopped the shift while there was still time and work left. */
export const endedEarly = (s: Shift): boolean => secondsLeft(s) !== 0 && s.tickets.some((t) => t.closed === undefined)

export interface ShiftScore { closed: number; expected: number; total: number; quality: number; sla: number; slaMet: number; triage: number; score: number; results: TicketResult[]; inversions: { took: string; over: string }[] }

export function scoreShift(s: Shift, byId: (id: string) => Scenario | undefined): ShiftScore {
  const seenT = arrived(s).filter((t) => byId(t.id))
  const results = seenT.map((t) => ticketResult(s, t, byId(t.id) as Scenario))
  const done = seenT.filter((t) => t.closed !== undefined)
  // An untouched ticket at the end of the shift is a handover, not a failure, unless its target has passed.
  const checks = results.flatMap((r) => [r.responded, r.resolved]).filter((x) => x !== 'open')
  const slaMet = results.filter((r) => r.responded !== 'missed' && r.resolved !== 'missed').length
  const sla = checks.length ? Math.round((checks.filter((x) => x === 'met').length / checks.length) * 100) : 0
  // Triage: whenever a ticket was picked up, was something more important already waiting?
  const taken = seenT.filter((t) => t.taken !== undefined).sort((a, b) => (a.taken as number) - (b.taken as number))
  const inversions: ShiftScore['inversions'] = []; let choices = 0; let good = 0
  for (const t of taken) {
    const waiting = seenT.filter((o) => o !== t && o.arrives <= (t.taken as number) && (o.taken === undefined || o.taken > (t.taken as number)))
    if (!waiting.length) continue
    const mine = prio(byId(t.id) as Scenario)
    const worst = waiting.map((o) => ({ o, p: prio(byId(o.id) as Scenario) })).sort((a, b) => a.p - b.p)[0]
    choices += 1
    if (worst.p < mine) inversions.push({ took: t.id, over: worst.o.id }); else good += 1
  }
  const triage = choices ? Math.round((good / choices) * 100) : taken.length ? 100 : 0
  const expected = expectedClosed(s)
  const quality = Math.round(done.reduce((n, t) => n + (t.score ?? 0), 0) / Math.max(done.length, expected))
  // Without a time limit, only the quality of the work and its order count.
  const score = Math.round(paceOf(s) === 'open' ? (quality * 2 + triage) / 3 : quality * 0.5 + sla * 0.25 + triage * 0.25)
  return { closed: done.length, expected, total: seenT.length, quality, sla, slaMet, triage, score, results, inversions }
}
