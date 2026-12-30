import { useSyncExternalStore } from 'react'
import type { Team } from '../engine/types'
import { startSession, step, type Mode, type Note, type Session, type Step } from '../engine/session'
import { score, type Score } from '../engine/scoring'
import { scenarioById, SCENARIOS } from '../scenarios'
import { emptyProgress, load, recordAttempt, sanitise, save, schedule, type Progress } from '../learning/progress'
import { baseWorld } from '../engine/baseWorld'
import { EMPLOYEES } from '../content/company'
import { hash, createShift, endedEarly, isOver, paceOf, RATE, scoreShift, type Pace, type Shift, type ShiftLength, type ShiftLevel } from '../learning/shift'
import type { ConsoleId } from '../engine/types'

// Application state. A tiny external store: plain data in, plain data out, saved to localStorage.
// Tickets live under a key: the scenario id for training, or `shift:<id>` for the running mock shift.

export interface Draft extends Note { root: string; impact: 0 | 1 | 2 | 3; urgency: 0 | 1 | 2 | 3; team: Team | '' }
export interface Page { c: ConsoleId | 'cmd' | 'kb'; n: string }
export interface OpenTicket { s: Session; draft: Draft; page: Page | null; at: number; recall: number | null; touched: number; form: string }
export interface Work { v: 1; tickets: Record<string, OpenTicket>; shift: Shift | null; paused: boolean }
export interface State { progress: Progress; work: Work; now: number; saveFailed: boolean }

const WORK_KEY = 'helpdesk-sim.work'
const KEEP = 12
const emptyWork = (): Work => ({ v: 1, tickets: {}, shift: null, paused: false })
export const emptyDraft = (): Draft => ({ symptom: '', cause: '', action: '', verify: '', root: '', impact: 0, urgency: 0, team: '' })

/** Describes what the engine expects of a saved ticket: every field of the simulated world, and the ids this ticket uses. */
const shapeOf = (v: unknown, path = ''): string[] => (Array.isArray(v) ? [`${path}[]`] : typeof v === 'object' && v !== null ? Object.entries(v).flatMap(([k, x]) => shapeOf(x, `${path}.${k}`)) : [`${path}:${typeof v}`])
let world: string | undefined
export function formOf(id: string): string {
  const sc = scenarioById(id); world ??= shapeOf(baseWorld(EMPLOYEES[0].id)).join()
  return sc ? hash([world, ...sc.causes.map((c) => c.id), ...(sc.actions ?? []).map((a) => a.id), sc.react?.length ?? 0, sc.hints.length, sc.recall.answer, ...sc.recall.options].join()).toString(36) : ''
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
/** Saved work is only reused if it has the shape this version writes. Anything else is dropped, never repaired. */
export function readWork(raw: string | null): Work {
  try {
    const w: unknown = JSON.parse(raw ?? 'null')
    if (!isObj(w) || w.v !== 1 || !isObj(w.tickets)) return emptyWork()
    const tickets: Work['tickets'] = {}
    for (const [k, t] of Object.entries(w.tickets)) {
      if (!isObj(t) || !isObj(t.s) || !isObj(t.draft)) continue
      const s = t.s as unknown as Session
      // A newer version may expect something that this ticket was saved without. It starts again rather than failing later.
      if (t.form !== formOf(s.scenarioId)) continue
      if (s.v !== 1 || !scenarioById(s.scenarioId) || !isObj(s.world) || !isObj((s.world as unknown as Record<string, unknown>).pc) || !Array.isArray(s.obs) || !Array.isArray(s.chat) || !Array.isArray(s.log) || !Array.isArray(s.theories)) continue
      tickets[k] = { ...(t as unknown as OpenTicket), draft: { ...emptyDraft(), ...(t.draft as Partial<Draft>) } }
    }
    const sh = w.shift as Shift | null
    const shift = sh && sh.v === 1 && Array.isArray(sh.tickets) && sh.tickets.every((t) => scenarioById(t.id)) ? sh : null
    return { v: 1, tickets, shift, paused: Boolean(w.paused) }
  } catch { return emptyWork() }
}

const storage = (): Storage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

let state: State = { progress: emptyProgress(), work: emptyWork(), now: Date.now(), saveFailed: false }
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | undefined

// What this window last wrote or read. Only changed parts are written, so two open windows don't overwrite each other's progress.
let stored: { progress?: Progress; work?: Work } = {}
export function flush(): void {
  clearTimeout(timer); timer = undefined
  const st = storage()
  if (!st) { if (!state.saveFailed) { state = { ...state, saveFailed: true }; listeners.forEach((l) => l()) } return }
  let ok = true
  if (stored.progress !== state.progress) { if (save(state.progress, st)) stored.progress = state.progress; else ok = false }
  if (stored.work !== state.work) { try { st.setItem(WORK_KEY, JSON.stringify(state.work)); stored.work = state.work } catch { ok = false } }
  if (ok === state.saveFailed) { state = { ...state, saveFailed: !ok }; listeners.forEach((l) => l()) }
}
function set(next: Partial<State>, urgent = false): void {
  state = { ...state, ...next, now: Date.now() }
  listeners.forEach((l) => l())
  if (urgent) flush()
  else timer ??= setTimeout(flush, 800)
}
/** Drops review questions of tickets that no longer exist, which could never be answered. */
const known = (p: Progress): Progress => ({ ...p, cards: Object.fromEntries(Object.entries(p.cards).filter(([k]) => scenarioById(k.slice(3)))) })
export function init(): void {
  const st = storage(); clearTimeout(timer); timer = undefined
  state = { progress: st ? known(load(st)) : emptyProgress(), work: readWork(st?.getItem(WORK_KEY) ?? null), now: Date.now(), saveFailed: !st }
  stored = { progress: state.progress, work: state.work }
  listeners.forEach((l) => l())
}
/** Another window saved something. Its progress is taken over. Its open tickets are too, unless this window has unsaved work of its own. */
export function adopt(key: string | null): void {
  const st = storage()
  if (!st || (key !== null && !key.startsWith('helpdesk-sim.'))) return
  if (key !== WORK_KEY) { const progress = known(load(st)); state = { ...state, progress }; stored.progress = progress }
  if (key !== 'helpdesk-sim.progress' && timer === undefined) { const w = readWork(st.getItem(WORK_KEY)); state = { ...state, work: w }; stored.work = w }
  listeners.forEach((l) => l())
}
/** Moves "now" on, so due questions, the streak and today's count are right in a window that stays open. */
export const refresh = (): void => { state = { ...state, now: Date.now() }; listeners.forEach((l) => l()) }
export const getState = (): State => state
export const useApp = (): State => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, getState, getState)

const setWork = (w: Partial<Work>, urgent = false) => set({ work: { ...state.work, ...w } }, urgent)
const setTicket = (key: string, t: Partial<OpenTicket>, urgent = false) => {
  const old = state.work.tickets[key]
  if (old) setWork({ tickets: { ...state.work.tickets, [key]: { ...old, ...t, touched: Date.now() } } }, urgent)
}
/** Keeps storage small: finished tickets beyond the newest few are dropped. Their results stay in the history. */
function prune(tickets: Work['tickets']): Work['tickets'] {
  const done = Object.entries(tickets).filter(([k, t]) => t.recall !== null && !k.startsWith('shift:')).sort((a, b) => b[1].touched - a[1].touched)
  const drop = new Set(done.slice(KEEP).map(([k]) => k))
  return Object.fromEntries(Object.entries(tickets).filter(([k]) => !drop.has(k)))
}

// Tickets ------------------------------------------------------------------

export const ticketKey = (id: string, inShift: boolean): string => (inShift ? `shift:${id}` : id)

export function openTicket(id: string, mode: Mode, fresh = false): void {
  const sc = scenarioById(id); const key = ticketKey(id, mode === 'shift')
  if (!sc || (state.work.tickets[key] && !fresh)) return
  const now = Date.now()
  let work: Work = { ...state.work, tickets: prune({ ...state.work.tickets, [key]: { s: startSession(sc, mode), draft: emptyDraft(), page: null, at: now, recall: null, touched: now, form: formOf(id) } }) }
  if (mode === 'shift' && work.shift) work = { ...work, shift: { ...work.shift, tickets: work.shift.tickets.map((t) => (t.id === id && t.taken === undefined ? { ...t, taken: work.shift?.elapsed } : t)) } }
  setWork(work, true)
}
export function discardTicket(key: string): void {
  const { [key]: _gone, ...rest } = state.work.tickets
  void _gone
  setWork({ tickets: rest }, true)
}

export function dispatch(key: string, st: Step): void {
  const t = state.work.tickets[key]; const sc = t && scenarioById(t.s.scenarioId)
  if (!t || !sc) return
  let s: Session
  try { s = step(sc, t.s, st) } catch (e) {
    // A gap in the simulation must be visible, not a button that seems dead.
    console.error(e); const text = 'The simulator could not do this. Your ticket is unchanged. Try it another way.'
    s = { ...t.s, runs: (t.s.runs ?? 0) + 1, last: { text, ok: false }, term: st.k === 'cmd' ? [...t.s.term, { cmd: st.line.slice(0, 400), out: text }] : t.s.term }
  }
  if (s === t.s) return
  setTicket(key, { s }, s.outcome !== t.s.outcome)
  if (key.startsWith('shift:') && state.work.shift && s.chat.length > t.s.chat.length) {
    const shift = state.work.shift
    if (shift.tickets.some((x) => x.id === sc.id && x.replied === undefined)) setWork({ shift: { ...shift, tickets: shift.tickets.map((x) => (x.id === sc.id ? { ...x, replied: shift.elapsed } : x)) } })
  }
  if (s.outcome && !t.s.outcome && key.startsWith('shift:') && state.work.shift) {
    const shift = state.work.shift; const total = score(sc, s).total
    setWork({ shift: { ...shift, tickets: shift.tickets.map((x) => (x.id === sc.id ? { ...x, closed: shift.elapsed, score: total, escalated: s.outcome?.type === 'escalated' } : x)) } }, true)
  }
}
export const setPage = (key: string, page: Page): void => setTicket(key, { page })
export const setDraft = (key: string, d: Partial<Draft>): void => { const t = state.work.tickets[key]; if (t) setTicket(key, { draft: { ...t.draft, ...d } }) }

/** Adds a closed ticket to the progress. Without a check answer it counts as unproven, and the question comes back in the review. */
function complete(p: Progress, t: OpenTicket, choice: number | null): Progress {
  const sc = scenarioById(t.s.scenarioId)
  if (!sc || !t.s.outcome || t.recall !== null) return p
  const right = choice === sc.recall.answer
  return recordAttempt(p, sc, score(sc, t.s, right), {
    mode: t.s.mode, recallRight: right, hints: t.s.hints, seconds: t.s.seconds,
    wrong: t.s.theories.filter((x) => !x.ok).map((x) => sc.causes.find((c) => c.id === x.cause)?.label ?? x.cause),
  }, Date.now())
}
/** The recall answer completes the attempt: only now are score, mastery and the review card recorded. */
export function answerRecall(key: string, choice: number): void {
  const t = state.work.tickets[key]
  if (!t || t.recall !== null || !t.s.outcome) return
  set({ progress: complete(state.progress, t, choice), work: { ...state.work, tickets: { ...state.work.tickets, [key]: { ...t, recall: choice, touched: Date.now() } } } }, true)
}
export const ticketScore = (t: OpenTicket): Score | null => {
  const sc = scenarioById(t.s.scenarioId)
  return sc && t.s.outcome ? score(sc, t.s, t.recall === null ? undefined : t.recall === sc.recall.answer) : null
}

// Shift ---------------------------------------------------------------------

/** Tickets of the old shift go, but every closed one is recorded first. */
function leaveShift(): { progress: Progress; tickets: Work['tickets'] } {
  const all = Object.entries(state.work.tickets)
  return { progress: all.filter(([k]) => k.startsWith('shift:')).reduce((p, [, t]) => complete(p, t, null), state.progress), tickets: Object.fromEntries(all.filter(([k]) => !k.startsWith('shift:'))) }
}
export function startShift(length: ShiftLength, level: ShiftLevel, pace: Pace = 'normal', seed = Date.now()): void {
  const recent = state.progress.attempts.slice(-15).map((a) => a.scenarioId)
  const left = leaveShift()
  set({ progress: left.progress, work: { ...state.work, shift: createShift(SCENARIOS, length, level, seed, recent, pace), tickets: left.tickets, paused: false } }, true)
}
export function tickShift(seconds: number): void {
  const s = state.work.shift
  if (!s || s.ended || state.work.paused) return
  const elapsed = s.elapsed + seconds * RATE[paceOf(s)]
  setWork({ shift: { ...s, elapsed } })
  if (isOver({ ...s, elapsed })) endShift()
}
/** Gives five more real minutes. It can be used as often as needed. */
export function extendShift(): void {
  const s = state.work.shift
  if (s && !s.ended) setWork({ shift: { ...s, extra: (s.extra ?? 0) + 300 * RATE[paceOf(s)] } }, true)
}
export const pauseShift = (paused: boolean): void => setWork({ paused }, true)
export function endShift(): void {
  const s = state.work.shift
  if (!s || s.ended) return
  const r = scoreShift(s, scenarioById)
  const shifts = [...state.progress.shifts, { at: Date.now(), length: s.length, closed: r.closed, total: r.total, slaMet: r.slaMet, triage: r.triage, score: r.score, ...(endedEarly(s) ? { early: true } : {}) }]
  set({ progress: { ...state.progress, shifts }, work: { ...state.work, shift: { ...s, ended: true }, paused: false } }, true)
}
export function clearShift(): void {
  const left = leaveShift()
  set({ progress: left.progress, work: { ...state.work, shift: null, tickets: left.tickets } }, true)
}

// Learning ------------------------------------------------------------------

export function reviewCard(id: string, right: boolean, quality: 0 | 1 | 2 | 3): void {
  const now = Date.now(); const p = state.progress
  set({ progress: { ...p, cards: { ...p.cards, [id]: schedule(p.cards[id], id, quality, now) }, reviews: [...p.reviews, { at: now, right }].slice(-2000) } }, true)
}
export const rateInterview = (id: string, rating: number): void => set({ progress: { ...state.progress, interview: { ...state.progress.interview, [id]: { rating, at: Date.now() } } } }, true)
export const setSettings = (s: Partial<Progress['settings']>): void => set({ progress: { ...state.progress, settings: { ...state.progress.settings, ...s } } }, true)

export const exportJson = (): string => JSON.stringify({ app: 'it-helpdesk-simulator', exportedAt: new Date().toISOString(), progress: state.progress }, null, 2)
/** Returns a problem to show, or null when the import worked. Imported data is untrusted and passes the same checks as saved data. */
export function importJson(text: string): string | null {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return 'This file isn\'t valid JSON. Choose a file that was exported from this simulator.' }
  const p = sanitise(isObj(raw) && 'progress' in raw ? raw.progress : raw)
  if (!p) return 'This file has no progress from this simulator. Choose a file that was exported from the settings page.'
  set({ progress: known(p) }, true)
  return null
}
export const resetAll = (): void => set({ progress: { ...emptyProgress(), settings: state.progress.settings }, work: emptyWork() }, true)

