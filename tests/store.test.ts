// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCENARIOS, scenarioById } from '../src/scenarios'
import { fullSteps } from '../src/engine/solve'
import { parseStep } from '../src/engine/session'
import { priorityFor } from '../src/engine/sla'
import { bestAttempts, DAY, isSound, recordAttempt, emptyProgress, TOO_SOON } from '../src/learning/progress'
import { prio } from '../src/learning/shift'
import * as store from '../src/state/store'
import type { Scenario } from '../src/engine/types'

// What is saved, when, and what happens when saving goes wrong.

const { getState } = store
const NOW = new Date(2027, 0, 15, 10).getTime()
const get = (id: string) => scenarioById(id) as Scenario
const saved = () => JSON.parse(localStorage.getItem('helpdesk-sim.progress') ?? 'null')
const work = (id: string, mode: 'practice' | 'shift' = 'practice') => {
  const sc = get(id); const key = store.ticketKey(id, mode === 'shift'); store.openTicket(id, mode, true)
  store.dispatch(key, { k: 'priority', p: priorityFor(sc.impact, sc.urgency) })
  for (const x of fullSteps(sc.solution)) store.dispatch(key, parseStep(sc, x))
  const { symptom, cause, action, verify } = sc.note; const note = { symptom, cause, action, verify }; const root = sc.causes.find((c) => c.ok)?.id ?? ''
  store.dispatch(key, sc.escalate?.mode === 'required' ? { k: 'escalate', team: sc.escalate.team, note, cause: root } : { k: 'resolve', note, cause: root })
  return key
}
const solve = (id: string, right = true) => { const key = work(id); const r = get(id).recall; store.answerRecall(key, right ? r.answer : (r.answer + 1) % r.options.length); return key }

beforeEach(() => { vi.useFakeTimers({ now: NOW }); localStorage.clear(); store.init() })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('a finished ticket', () => {
  it('is recorded once, when the check question is answered', () => {
    const key = work('WIN-01'); expect(getState().progress.attempts).toHaveLength(0)
    store.answerRecall(key, get('WIN-01').recall.answer); store.answerRecall(key, 0)
    expect(saved().attempts).toHaveLength(1); expect(saved().attempts[0]).toMatchObject({ scenarioId: 'WIN-01', understanding: 'solid', recallRight: true })
  })
  it('brings a wrong check question back in minutes, and a right one tomorrow', () => {
    solve('WIN-01', false); solve('NET-01', true); const { cards } = getState().progress
    expect(cards['sc:WIN-01'].due - NOW).toBeLessThan(DAY / 24); expect(cards['sc:WIN-01'].lapses).toBe(1); expect(cards['sc:NET-01'].due).toBeGreaterThan(NOW + DAY / 2); expect(cards['sc:NET-01'].lapses).toBe(0)
  })
  it('can\'t raise mastery or stretch the review by being repeated right after the debrief', () => {
    solve('WIN-01'); const a = structuredClone(getState().progress)
    vi.setSystemTime(NOW + 60_000); solve('WIN-01'); const b = getState().progress
    expect(b.attempts).toHaveLength(2); expect(b.mastery.printing?.p).toBe(a.mastery.printing?.p); expect(b.cards['sc:WIN-01'].due).toBe(a.cards['sc:WIN-01'].due)
    vi.setSystemTime(NOW + 2 * DAY); solve('WIN-01'); expect(getState().progress.mastery.printing?.p).toBeGreaterThan(a.mastery.printing?.p ?? 1); expect(getState().progress.cards['sc:WIN-01'].interval).toBeGreaterThan(a.cards['sc:WIN-01'].interval)
  })
  it('counts on the roadmap by its best honest run', () => {
    const sc = get('WIN-01'); const meta = { mode: 'practice' as const, recallRight: true, hints: 0, wrong: [], seconds: 60 }
    const s = (total: number, understanding: 'solid' | 'lucky' | 'missed') => ({ total, understanding, dims: Object.fromEntries(['diagnosis', 'efficiency', 'communication', 'security', 'documentation'].map((d) => [d, { score: total, lines: [] }])) }) as unknown as Parameters<typeof recordAttempt>[2]
    let p = recordAttempt(emptyProgress(), sc, s(95, 'lucky'), meta, NOW); expect(isSound(bestAttempts(p).get('WIN-01'))).toBe(false)
    p = recordAttempt(p, sc, s(98, 'solid'), meta, NOW + 60_000); expect(isSound(bestAttempts(p).get('WIN-01'))).toBe(false)
    p = recordAttempt(p, sc, s(75, 'solid'), meta, NOW + TOO_SOON + 120_000); expect(bestAttempts(p).get('WIN-01')?.total).toBe(75); expect(isSound(bestAttempts(p).get('WIN-01'))).toBe(true)
  })
})

describe('a mock shift', () => {
  const start = (pace: 'normal' | 'relaxed' | 'open' = 'normal') => { store.startShift(15, 'tier1', pace, 11); return () => getState().work.shift as NonNullable<ReturnType<typeof getState>['work']['shift']> }
  it('counts one second per second, half of that when relaxed, and nothing while paused', () => {
    let sh = start(); store.tickShift(10); expect(sh().elapsed).toBe(10); store.pauseShift(true); store.tickShift(10); expect(sh().elapsed).toBe(10)
    sh = start('relaxed'); store.tickShift(10); expect(sh().elapsed).toBe(5)
  })
  it('ends by itself when the time is up, and saves the result once', () => {
    const sh = start(); store.tickShift(899); expect(sh().ended).toBe(false); store.tickShift(1); expect(sh().ended).toBe(true); store.endShift(); store.tickShift(5)
    expect(saved().shifts).toHaveLength(1); expect(saved().shifts[0].early).toBeUndefined()
  })
  it('gives five more minutes on request, and has no end without a time limit', () => {
    let sh = start(); store.extendShift(); store.tickShift(1100); expect(sh().ended).toBe(false); store.tickShift(100); expect(sh().ended).toBe(true)
    sh = start('open'); store.tickShift(9000); expect(sh().ended).toBe(false)
  })
  it('counts the first reply as the response, not opening the ticket', () => {
    const sh = start(); const id = sh().tickets[0].id; store.openTicket(id, 'shift'); store.tickShift(30); expect(sh().tickets[0]).toMatchObject({ taken: 0 }); expect(sh().tickets[0].replied).toBeUndefined()
    store.dispatch(`shift:${id}`, { k: 'say', id: 'ack' }); expect(sh().tickets[0].replied).toBe(30); store.tickShift(30); store.dispatch(`shift:${id}`, { k: 'say', id: 'update' }); expect(sh().tickets[0].replied).toBe(30)
  })
  it('marks a shift that was stopped early, and scores one ticket out of three as unfinished work', () => {
    const sh = start(); const id = sh().tickets[0].id; work(id, 'shift'); store.endShift()
    const r = saved().shifts[0]; expect(r).toMatchObject({ early: true, closed: 1 }); expect(sh().tickets[0].score).toBeGreaterThanOrEqual(85); expect(r.score).toBeLessThan(80); expect(prio(get(id))).toBeGreaterThan(0)
  })
  it('keeps a closed ticket whose check question was never answered', () => {
    const id = start()().tickets[0].id; work(id, 'shift'); store.endShift(); store.clearShift()
    expect(getState().work.shift).toBeNull(); expect(getState().work.tickets).toEqual({}); expect(saved().attempts).toHaveLength(1); expect(saved().attempts[0]).toMatchObject({ scenarioId: id, mode: 'shift', recallRight: false }); expect(getState().progress.cards[`sc:${id}`].due - NOW).toBeLessThan(DAY)
  })
})

describe('import and export', () => {
  it('restores everything in another browser', () => {
    solve('WIN-01'); solve('NET-01', false); store.rateInterview('iv-sla', 3); store.setSettings({ dailyTarget: 4 }); const file = store.exportJson(); const before = structuredClone(getState().progress)
    localStorage.clear(); store.init(); expect(getState().progress.attempts).toHaveLength(0)
    expect(store.importJson(file)).toBeNull(); expect(getState().progress).toEqual(before); expect(saved()).toEqual(before)
  })
  it.each(['not json', '[]', '{}', '{"progress":{"v":2}}', 'null'])('refuses %s and keeps what is there', (text) => { solve('WIN-01'); expect(store.importJson(text)).toMatch(/file/); expect(getState().progress.attempts).toHaveLength(1) })
  it('drops review questions of tickets that no longer exist', () => {
    solve('WIN-01'); const p = JSON.parse(store.exportJson()); p.progress.cards['sc:GONE-01'] = { ...p.progress.cards['sc:WIN-01'], id: 'sc:GONE-01' }
    store.importJson(JSON.stringify(p)); expect(Object.keys(getState().progress.cards)).toEqual(['sc:WIN-01'])
  })
})

describe('saving', () => {
  it('says so when the browser refuses, and recovers when it accepts again', () => {
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError') })
    solve('WIN-01'); expect(getState().saveFailed).toBe(true); expect(getState().progress.attempts).toHaveLength(1)
    full.mockRestore(); store.flush(); expect(getState().saveFailed).toBe(false); expect(saved().attempts).toHaveLength(1)
  })
  it('writes small changes within a second', () => { store.openTicket('WIN-01', 'practice'); store.setDraft('WIN-01', { symptom: 'No print' }); expect(localStorage.getItem('helpdesk-sim.work')).not.toContain('No print'); vi.advanceTimersByTime(1000); expect(localStorage.getItem('helpdesk-sim.work')).toContain('No print') })
  it('takes over progress from another window instead of overwriting it', () => {
    solve('WIN-01'); const other = structuredClone(getState().progress); other.attempts.push({ ...other.attempts[0], scenarioId: 'NET-01' })
    localStorage.setItem('helpdesk-sim.progress', JSON.stringify(other)); store.adopt('helpdesk-sim.progress'); expect(getState().progress.attempts).toHaveLength(2)
    store.openTicket('SEC-01', 'practice'); store.flush(); expect(saved().attempts).toHaveLength(2)
  })
  it('moves the clock on in a window that stays open', () => { vi.setSystemTime(NOW + DAY); expect(getState().now).toBe(NOW); store.refresh(); expect(getState().now).toBe(NOW + DAY) })
  it('keeps the ticket when a step can\'t be simulated', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); store.openTicket('WIN-01', 'practice'); store.dispatch('WIN-01', { k: 'act', id: 'drive.map:NOPE' }); store.dispatch('WIN-01', { k: 'act', id: 'svc.start:NOPE' })
    expect(getState().work.tickets['WIN-01'].s.last?.ok).toBe(false); expect(getState().work.tickets['WIN-01'].s.outcome).toBeNull()
  })
  it('closes every ticket in the library through the store', () => { for (const s of SCENARIOS) { work(s.id); expect(getState().work.tickets[s.id].s.outcome, s.id).not.toBeNull() } })
})
