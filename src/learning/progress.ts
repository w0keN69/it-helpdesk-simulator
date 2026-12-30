import type { Category, Scenario, SkillId } from '../engine/types'
import type { Dim, Score, Understanding } from '../engine/scoring'
import type { Mode } from '../engine/session'

// Learner progress. One versioned object in localStorage, exportable as JSON.

export interface Attempt { scenarioId: string; at: number; mode: Mode; total: number; dims: Record<Dim, number>; understanding: Understanding; recallRight: boolean; hints: number; wrong: string[]; seconds: number }
export interface Card { id: string; due: number; interval: number; ease: number; reps: number; lapses: number }
export interface ShiftResult { at: number; length: number; closed: number; total: number; slaMet: number; triage: number; score: number; /** Ended by the learner before the time was up and with tickets open. */ early?: boolean }
export interface Progress {
  v: 1
  attempts: Attempt[]
  mastery: Partial<Record<SkillId, { p: number; n: number; last: number }>>
  cards: Record<string, Card>
  reviews: { at: number; right: boolean }[]
  shifts: ShiftResult[]
  interview: Record<string, { rating: number; at: number }>
  settings: { dailyTarget: number; theme: 'system' | 'light' | 'dark' }
}

export const DAY = 86_400_000
export const emptyProgress = (): Progress => ({ v: 1, attempts: [], mastery: {}, cards: {}, reviews: [], shifts: [], interview: {}, settings: { dailyTarget: 2, theme: 'system' } })

const UNDERSTANDING_FACTOR: Record<Understanding, number> = { solid: 1, partial: 0.7, lucky: 0.35, missed: 0.2 }
/** A second run soon after reading the debrief shows memory, not skill. It is kept in the history, but can't raise mastery or count on the roadmap. */
export const TOO_SOON = 12 * 3_600_000

/**
 * Mastery is a 0 to 1 estimate per skill. Each attempt pulls it toward the evidence from that attempt.
 * Diagnosis dominates, lucky guesses count for little, and harder tickets can raise the ceiling further.
 */
export function updateMastery(prev: number | undefined, n: number, sc: Scenario, s: Score, mode: Mode, tooSoon = false): number {
  const earned = ((s.dims.diagnosis.score * 0.6 + s.total * 0.4) / 100) * UNDERSTANDING_FACTOR[s.understanding]
  const rate = n < 2 ? 0.5 : 0.3
  const before = prev ?? 0
  if (earned < before) return Math.max(0, before + (earned - before) * rate * 0.6)
  // An easy or guided ticket can only show so much, however well it went. That limit never pulls a higher estimate down.
  const evidence = Math.min(0.62 + sc.difficulty * 0.09, earned * (mode === 'guided' ? 0.8 : 1))
  return evidence > before && !tooSoon ? Math.min(1, before + (evidence - before) * rate) : before
}

/** SM-2 style scheduling with day-level intervals. quality: 0 wrong, 1 hard, 2 good, 3 easy. */
export function schedule(card: Card | undefined, id: string, quality: 0 | 1 | 2 | 3, now: number): Card {
  const c = card ?? { id, due: now, interval: 0, ease: 2.3, reps: 0, lapses: 0 }
  if (quality === 0) return { ...c, reps: 0, lapses: c.lapses + 1, interval: 0, ease: Math.max(1.4, c.ease - 0.2), due: now + 10 * 60_000 }
  const ease = Math.max(1.4, Math.min(2.8, c.ease + (quality === 1 ? -0.15 : quality === 3 ? 0.1 : 0)))
  const interval = c.reps === 0 ? (quality === 3 ? 3 : 1) : c.reps === 1 ? (quality === 1 ? 2 : 4) : Math.round(c.interval * (quality === 1 ? 1.2 : ease))
  return { ...c, ease, interval, reps: c.reps + 1, due: startOfDay(now) + interval * DAY }
}

export const startOfDay = (t: number): number => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }

export function recordAttempt(p: Progress, sc: Scenario, s: Score, meta: { mode: Mode; recallRight: boolean; hints: number; wrong: string[]; seconds: number }, now: number): Progress {
  const next = structuredClone(p)
  const tooSoon = p.attempts.some((a) => a.scenarioId === sc.id && now - a.at < TOO_SOON)
  next.attempts.push({ scenarioId: sc.id, at: now, mode: meta.mode, total: s.total, dims: Object.fromEntries(Object.entries(s.dims).map(([k, v]) => [k, v.score])) as Record<Dim, number>, understanding: s.understanding, recallRight: meta.recallRight, hints: meta.hints, wrong: meta.wrong, seconds: meta.seconds })
  if (next.attempts.length > 1000) next.attempts.shift()
  for (const k of sc.skills) {
    const m = next.mastery[k]
    next.mastery[k] = { p: updateMastery(m?.p, m?.n ?? 0, sc, s, meta.mode, tooSoon), n: (m?.n ?? 0) + 1, last: now }
  }
  const id = `sc:${sc.id}`
  const card = next.cards[id]
  // Answering early proves little, so only a due question moves on to a longer interval. A wrong answer always counts.
  if (!card || card.due <= now || !meta.recallRight) next.cards[id] = schedule(card, id, meta.recallRight ? (s.understanding === 'solid' ? 2 : 1) : 0, now)
  return next
}

const proves = (a: Attempt): boolean => a.understanding === 'solid' || a.understanding === 'partial'
/** The attempt that says most about each ticket: one that shows understanding beats a higher score without it. Runs right after a debrief are left out. */
export function bestAttempts(p: Progress): Map<string, Attempt> {
  const best = new Map<string, Attempt>(); const last = new Map<string, number>()
  for (const a of p.attempts) {
    const soon = a.at - (last.get(a.scenarioId) ?? -Infinity) < TOO_SOON; last.set(a.scenarioId, a.at)
    const b = best.get(a.scenarioId)
    if (!b || (!soon && (Number(proves(a)) - Number(proves(b)) || a.total - b.total) > 0)) best.set(a.scenarioId, a)
  }
  return best
}
/** Closed well: 70% or more, with the right cause and not on a guess. */
export const isSound = (a: Attempt | undefined): boolean => a !== undefined && a.total >= 70 && proves(a)

/** Mastery fades slowly without practice, which brings old skills back into the plan. */
export function currentMastery(p: Progress, k: SkillId, now: number): number {
  const m = p.mastery[k]
  if (!m) return 0
  const days = Math.max(0, (now - m.last) / DAY - 7)
  return m.p * Math.exp(-days / (60 + m.n * 25))
}

export interface Pick { scenario: Scenario; why: string }

/**
 * Adaptive selection. Prefers the weakest skills at a difficulty just above current mastery,
 * then resurfaces tickets that went badly or were guessed.
 */
export function recommend(p: Progress, all: Scenario[], now: number, opts: { category?: Category; count?: number } = {}): Pick[] {
  const pool = opts.category ? all.filter((s) => s.category === opts.category) : all
  const last = new Map<string, Attempt>()
  for (const a of p.attempts) last.set(a.scenarioId, a)
  const attemptsN = p.attempts.length
  const recentCats = p.attempts.slice(-2).map((a) => all.find((s) => s.id === a.scenarioId)?.category)
  const ranked = pool.map((sc) => {
    const m = sc.skills.reduce((n, k) => n + currentMastery(p, k, now), 0) / sc.skills.length
    const ideal = 1 + m * 4.2
    const a = last.get(sc.id)
    const days = a ? (now - a.at) / DAY : Infinity
    let s = (1 - m) * 40 - Math.abs(sc.difficulty - ideal) * 14
    let why = m === 0 ? 'New skill at your level' : `Builds on ${Math.round(m * 100)}% mastery`
    if (a) {
      if (a.understanding === 'missed' && days > 0.5) { s += 24; why = 'You closed this one with the wrong cause. Find the real one' }
      else if (a.understanding === 'lucky' && days > 0.5) { s += 24; why = 'You closed this one on a guess. Prove it this time' }
      else if (a.total < 70 && days > 0.5) { s += 18; why = `You scored ${a.total}%. A second run will stick better` }
      else s -= days < 3 ? 80 : days < 14 ? 45 : 20
    }
    if (attemptsN < 6 && (sc.category === 'windows' || sc.category === 'networking')) s += 12
    if (sc.tier === 2 && m < 0.35) s -= 18
    if (recentCats.length === 2 && recentCats.every((c) => c === sc.category) && !opts.category) s -= 10
    return { scenario: sc, why, s }
  })
  return ranked.sort((x, y) => y.s - x.s || x.scenario.id.localeCompare(y.scenario.id)).slice(0, opts.count ?? 3).map(({ scenario, why }) => ({ scenario, why }))
}

export const dueCards = (p: Progress, now: number): Card[] => Object.values(p.cards).filter((c) => c.due <= now).sort((a, b) => a.due - b.due)

export function streak(p: Progress, now: number): number {
  const days = new Set([...p.attempts.map((a) => startOfDay(a.at)), ...p.reviews.map((r) => startOfDay(r.at))])
  let n = 0; let d = startOfDay(now)
  if (!days.has(d)) d = startOfDay(d - DAY / 2)
  while (days.has(d)) { n += 1; d = startOfDay(d - DAY / 2) }
  return n
}

export const todayCount = (p: Progress, now: number): number => p.attempts.filter((a) => a.at >= startOfDay(now)).length

export function weakSpots(p: Progress): { cause: string; scenarioId: string; at: number }[] {
  return p.attempts.flatMap((a) => a.wrong.map((cause) => ({ cause, scenarioId: a.scenarioId, at: a.at }))).slice(-40).reverse()
}

// Persistence -------------------------------------------------------------

const KEY = 'helpdesk-sim.progress'

const num = (v: unknown, lo: number, hi: number, dflt: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt)
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRec) : [])
const DIM_IDS: Dim[] = ['diagnosis', 'efficiency', 'communication', 'security', 'documentation']

/** Rebuilds a Progress object field by field, so a damaged or hostile file can never crash the app. */
export function sanitise(raw: unknown): Progress | null {
  if (!isRec(raw) || raw.v !== 1) return null
  const out = emptyProgress()
  out.attempts = list(raw.attempts).filter((a) => typeof a.scenarioId === 'string').slice(-1000).map((a) => ({
    scenarioId: String(a.scenarioId), at: num(a.at, 0, 8e15, 0), mode: a.mode === 'guided' || a.mode === 'shift' ? a.mode : 'practice', total: num(a.total, 0, 100, 0),
    dims: Object.fromEntries(DIM_IDS.map((d) => [d, num(isRec(a.dims) ? a.dims[d] : 0, 0, 100, 0)])) as Record<Dim, number>,
    understanding: a.understanding === 'solid' || a.understanding === 'lucky' || a.understanding === 'missed' ? a.understanding : 'partial', recallRight: a.recallRight === true, hints: num(a.hints, 0, 3, 0),
    wrong: Array.isArray(a.wrong) ? a.wrong.filter((x): x is string => typeof x === 'string').slice(0, 10) : [], seconds: num(a.seconds, 0, 1e6, 0),
  }))
  if (isRec(raw.mastery)) for (const [k, m] of Object.entries(raw.mastery)) if (isRec(m) && /^[a-z0-9-]+$/.test(k)) out.mastery[k as SkillId] = { p: num(m.p, 0, 1, 0), n: num(m.n, 0, 1e5, 0), last: num(m.last, 0, 8e15, 0) }
  if (isRec(raw.cards)) for (const [k, c] of Object.entries(raw.cards)) if (isRec(c) && /^[a-z]+:[\w-]+$/i.test(k)) out.cards[k] = { id: k, due: num(c.due, 0, 8e15, 0), interval: num(c.interval, 0, 3650, 0), ease: num(c.ease, 1.4, 2.8, 2.3), reps: num(c.reps, 0, 1000, 0), lapses: num(c.lapses, 0, 1000, 0) }
  out.reviews = list(raw.reviews).slice(-2000).map((r) => ({ at: num(r.at, 0, 8e15, 0), right: r.right === true }))
  out.shifts = list(raw.shifts).slice(-200).map((r) => ({ at: num(r.at, 0, 8e15, 0), length: num(r.length, 0, 600, 0), closed: num(r.closed, 0, 50, 0), total: num(r.total, 0, 50, 0), slaMet: num(r.slaMet, 0, 50, 0), triage: num(r.triage, 0, 100, 0), score: num(r.score, 0, 100, 0), ...(r.early === true ? { early: true } : {}) }))
  if (isRec(raw.interview)) for (const [k, r] of Object.entries(raw.interview)) if (isRec(r) && /^[\w-]+$/.test(k)) out.interview[k] = { rating: Math.round(num(r.rating, 0, 3, 0)), at: num(r.at, 0, 8e15, 0) }
  if (isRec(raw.settings)) out.settings = { dailyTarget: Math.round(num(raw.settings.dailyTarget, 1, 10, 2)), theme: raw.settings.theme === 'light' || raw.settings.theme === 'dark' ? raw.settings.theme : 'system' }
  return out
}

export function load(storage: Pick2 = localStorage): Progress {
  try { return sanitise(JSON.parse(storage.getItem(KEY) ?? 'null')) ?? emptyProgress() } catch { return emptyProgress() }
}
export function save(p: Progress, storage: Pick2 = localStorage): boolean {
  try { storage.setItem(KEY, JSON.stringify(p)); return true } catch { return false }
}
type Pick2 = { getItem(k: string): string | null; setItem(k: string, v: string): void }
