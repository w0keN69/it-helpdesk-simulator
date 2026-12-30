import { describe, expect, it } from 'vitest'
import { SCENARIOS, scenarioById } from '../src/scenarios'
import { close, fullSteps, play } from '../src/engine/solve'
import { score, scoreNoteField } from '../src/engine/scoring'
import { matchQuestion, startSession, step } from '../src/engine/session'
import { priorityFor } from '../src/engine/sla'
import { currentMastery, DAY, dueCards, emptyProgress, recommend, recordAttempt, sanitise, schedule, streak, type Attempt, type Progress } from '../src/learning/progress'
import { arrived, createShift, isOver, prio, scoreShift, simClock, targets, TICKETS, type Shift } from '../src/learning/shift'
import { ARTICLES, searchArticles, articleFor } from '../src/content/knowledge'
import { INTERVIEW } from '../src/content/interview'
import { RESOURCES } from '../src/content/resources'
import { CATEGORIES, SKILLS } from '../src/content/skills'
import { roadmap, STAGES } from '../src/content/roadmap'
import { walkthrough } from '../src/engine/walkthrough'
import { emptyDraft, formOf, readWork } from '../src/state/store'
import type { Scenario, SkillId } from '../src/engine/types'

const NOW = new Date(2027, 0, 15, 10).getTime()
const get = (id: string) => scenarioById(id) as Scenario
const attempt = (scenarioId: string, over: Partial<Attempt> = {}): Attempt => ({ scenarioId, at: NOW, mode: 'practice', total: 90, dims: { diagnosis: 90, efficiency: 90, communication: 90, security: 100, documentation: 90 }, understanding: 'solid', recallRight: true, hints: 0, wrong: [], seconds: 300, ...over })
const good = (sc: Scenario) => score(sc, close(sc, play(sc, fullSteps(sc.solution))), true)

describe('scoring', () => {
  const sc = get('WIN-01')
  it('does not charge for looking around', () => {
    const plain = good(sc)
    const extra = score(sc, close(sc, play(sc, fullSteps(['open pc/taskmgr', 'open pc/events', 'open net/dhcp', 'cmd ipconfig /all', ...sc.solution]))), true)
    expect(extra.dims.efficiency.score).toBe(plain.dims.efficiency.score); expect(extra.total).toBe(plain.total)
  })
  it('charges for hints and for a ticket that comes back', () => {
    let s = play(sc, fullSteps(sc.solution)); s = step(sc, s, { k: 'hint' }); s = step(sc, s, { k: 'escalate', team: 'Network Team', note: sc.note, cause: '' })
    expect(score(sc, close(sc, s), true).dims.efficiency.score).toBe(good(sc).dims.efficiency.score - 18)
  })
  it('separates knowing from guessing', () => {
    const wrongRecall = score(sc, close(sc, play(sc, fullSteps(sc.solution))), false)
    expect(good(sc).understanding).toBe('solid'); expect(wrongRecall.understanding).toBe('partial'); expect(wrongRecall.total).toBe(good(sc).total)
  })
  it('penalises a password written in the ticket', () => {
    const s = play(sc, fullSteps(sc.solution)); const cause = sc.causes.find((c) => c.ok)?.id ?? ''
    const bad = step(sc, s, { k: 'resolve', note: { ...sc.note, action: 'Reset it. Password is Winter2027!' }, cause })
    expect(score(sc, bad, true).dims.security.score).toBe(75)
  })
  it('penalises asking for a password', () => {
    const s = step(sc, play(sc, fullSteps(sc.solution)), { k: 'say', id: 'askpw' })
    expect(score(sc, close(sc, s), true).dims.security.score).toBe(60)
  })
  it('scores note fields on facts, not on length alone', () => {
    expect(scoreNoteField('spooler', 'spooler')).toEqual({ length: false, fact: 1 })
    expect(scoreNoteField('some long text without any fact', 'spooler')).toEqual({ length: true, fact: 0 })
    expect(scoreNoteField('started the spooler service', 'spooler & queue|jobs').fact).toBe(0.5)
  })
})

describe('session', () => {
  const sc = get('WIN-01')
  it('never changes the previous state', () => { const a = startSession(sc, 'practice'); const copy = structuredClone(a); step(sc, a, { k: 'act', id: 'svc.start:Spooler' }); step(sc, a, { k: 'cmd', line: 'net stop spooler' }); expect(a).toEqual(copy) })
  it('ignores steps after the ticket is closed', () => { const s = close(sc, play(sc, fullSteps(sc.solution))); expect(step(sc, s, { k: 'say', id: 'askpw' })).toBe(s) })
  it.each([['when did this start', 'start'], ['is anybody else having this problem? other colleagues?', 'scope'], ['what is the exact error message', 'error'], ['did you change or install something new recently?', 'changed'], ['what have you tried already', 'tried'], ['can you try again', 'confirm'], ['is it working now?', 'confirm'], ['banana', null]])('understands "%s"', (text, id) => expect(matchQuestion(sc, text)).toBe(id))
  it('answers an unknown question honestly instead of guessing', () => { const s = step(sc, startSession(sc, 'practice'), { k: 'askText', text: 'purple elephants' }); expect(s.chat.at(-1)?.text).toContain('another way') })
  it('treats a typed password request as a security breach', () => { const s = step(sc, startSession(sc, 'practice'), { k: 'askText', text: 'Please send me your password' }); expect(s.violations.some((v) => v.dim === 'security')).toBe(true) })
  it('survives odd terminal input', () => { let s = startSession(sc, 'practice'); for (const line of ['', '   ', 'rm -rf /', '${process.exit()}', '<script>alert(1)</script>', '(((', 'ping', 'ping '.repeat(200), 'net', 'sc', 'constructor', '__proto__', 'ping __proto__', 'net user constructor /domain', 'nslookup toString', 'Get-ADUser constructor', 'Unlock-ADAccount __proto__', 'tnc hasOwnProperty -Port 443', 'net start valueOf', 'sc query constructor', 'taskkill /im constructor /f', 'tracert toString', 'nslookup intranet constructor']) s = step(sc, s, { k: 'cmd', line }); expect(s.isFixed).toBe(false) })
})

describe('progress', () => {
  it('raises mastery for solid work, and hardly at all for a lucky close', () => {
    const sc = get('WIN-01'); const s = good(sc); const meta = { mode: 'practice' as const, recallRight: true, hints: 0, wrong: [], seconds: 1 }
    const solid = recordAttempt(emptyProgress(), sc, s, meta, NOW); const lucky = recordAttempt(emptyProgress(), sc, { ...s, understanding: 'lucky' }, meta, NOW); const k = sc.skills[0]
    expect(solid.mastery[k]?.p).toBeGreaterThan(0.3); expect(lucky.mastery[k]?.p).toBeLessThan(0.2)
  })
  it('fades mastery without practice', () => { const p: Progress = { ...emptyProgress(), mastery: { 'net-dns': { p: 0.8, n: 3, last: NOW } } }; expect(currentMastery(p, 'net-dns', NOW + 5 * DAY)).toBe(0.8); expect(currentMastery(p, 'net-dns', NOW + 90 * DAY)).toBeLessThan(0.5) })
  it('spaces correct answers further apart and brings wrong ones back soon', () => {
    let c = schedule(undefined, 'sc:X', 2, NOW); const gaps = [c.interval]; for (let i = 0; i < 4; i++) { c = schedule(c, 'sc:X', 2, c.due); gaps.push(c.interval) }
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b)); expect(gaps[4]).toBeGreaterThan(20); expect(schedule(c, 'sc:X', 0, NOW).due - NOW).toBe(600_000)
  })
  it('lists due cards, oldest first', () => { const p = emptyProgress(); p.cards = { a: { id: 'a', due: NOW - 1, interval: 1, ease: 2, reps: 1, lapses: 0 }, b: { id: 'b', due: NOW - 9, interval: 1, ease: 2, reps: 1, lapses: 0 }, c: { id: 'c', due: NOW + 9, interval: 1, ease: 2, reps: 1, lapses: 0 } }; expect(dueCards(p, NOW).map((c) => c.id)).toEqual(['b', 'a']) })
  it('counts a streak across days, and keeps it until the end of today', () => { const p = emptyProgress(); p.attempts = [1, 2, 3].map((d) => attempt('WIN-01', { at: NOW - d * DAY })); expect(streak(p, NOW)).toBe(3); expect(streak(p, NOW + DAY)).toBe(0) })
  it('starts beginners on easy first-line tickets', () => { for (const r of recommend(emptyProgress(), SCENARIOS, NOW, { count: 6 })) { expect(r.scenario.difficulty).toBeLessThanOrEqual(2); expect(r.scenario.tier).toBe(1) } })
  it('brings a guessed ticket back, and leaves a fresh success alone', () => {
    const p = emptyProgress(); p.attempts = [attempt('WIN-01', { understanding: 'lucky', at: NOW - 2 * DAY }), attempt('NET-02', { at: NOW - DAY })]
    const ids = recommend(p, SCENARIOS, NOW, { count: 5 }).map((r) => r.scenario.id); expect(ids[0]).toBe('WIN-01'); expect(ids).not.toContain('NET-02')
  })
  it('raises difficulty with mastery', () => { const p = emptyProgress(); for (const k of Object.keys(SKILLS) as SkillId[]) p.mastery[k] = { p: 0.75, n: 6, last: NOW }; p.attempts = Array.from({ length: 10 }, (_, i) => attempt('WIN-01', { at: NOW - i })); const r = recommend(p, SCENARIOS, NOW, { count: 5 }); expect(r.reduce((n, x) => n + x.scenario.difficulty, 0) / 5).toBeGreaterThanOrEqual(3) })
  it('round-trips through JSON and rejects or repairs bad data', () => {
    const p = emptyProgress(); p.attempts = [attempt('WIN-01')]; p.interview = { 'iv-about': { rating: 2, at: NOW } }
    expect(sanitise(JSON.parse(JSON.stringify(p)))).toEqual(p)
    for (const bad of [null, 1, 'x', [], {}, { v: 2 }]) expect(sanitise(bad)).toBeNull()
    const odd = sanitise({ v: 1, attempts: [{ scenarioId: 'WIN-01', total: 9e9, mode: 'evil', wrong: [1, 'a'] }, 7], mastery: { __proto__: { p: 5 }, 'net-dns': { p: 7, n: -1, last: 'x' } }, cards: 5, settings: { dailyTarget: 99, theme: 'neon' } })
    expect(odd?.attempts).toHaveLength(1); expect(odd?.attempts[0]).toMatchObject({ total: 100, mode: 'practice', wrong: ['a'] }); expect(odd?.mastery['net-dns']).toEqual({ p: 1, n: 0, last: 0 }); expect(odd?.settings).toEqual({ dailyTarget: 10, theme: 'system' })
  })
})

describe('mock shift', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i * 7919 + 1)
  it('builds a fair workload every time', () => {
    for (const seed of seeds) for (const len of [15, 30, 45] as const) for (const level of ['tier1', 'mixed'] as const) {
      const s = createShift(SCENARIOS, len, level, seed); const scs = s.tickets.map((t) => get(t.id))
      expect(new Set(s.tickets.map((t) => t.id)).size).toBe(TICKETS[len]); expect(new Set(scs.map(prio)).size).toBeGreaterThan(1); expect(s.tickets[0].arrives).toBe(0)
      expect(Math.max(...s.tickets.map((t) => t.arrives))).toBeLessThanOrEqual(len * 60 * 0.56); if (level === 'tier1') expect(scs.every((x) => x.tier === 1)).toBe(true)
      expect(prio(scs[0])).toBeGreaterThanOrEqual(prio(scs[1]))
    }
  })
  it('is repeatable for the same seed and avoids recent tickets', () => { const a = createShift(SCENARIOS, 30, 'mixed', 5); expect(createShift(SCENARIOS, 30, 'mixed', 5)).toEqual(a); const ids = a.tickets.map((t) => t.id); expect(createShift(SCENARIOS, 30, 'mixed', 5, ids).tickets.some((t) => ids.includes(t.id))).toBe(false) })
  const p1 = SCENARIOS.find((s) => prio(s) === 1) as Scenario; const p4 = SCENARIOS.find((s) => prio(s) === 4) as Scenario
  const base = (t: Shift['tickets'], elapsed: number): Shift => ({ v: 1, seed: 1, length: 15, level: 'mixed', elapsed, tickets: t, ended: true })
  it('rewards picking up the critical ticket first', () => {
    const right = scoreShift(base([{ id: p4.id, arrives: 0, taken: 300, replied: 305, closed: 500, score: 90 }, { id: p1.id, arrives: 0, taken: 30, replied: 40, closed: 290, score: 90 }], 500), scenarioById)
    const wrong = scoreShift(base([{ id: p4.id, arrives: 0, taken: 10, replied: 15, closed: 300, score: 90 }, { id: p1.id, arrives: 0, taken: 310, replied: 320, closed: 600, score: 90 }], 600), scenarioById)
    expect(right).toMatchObject({ triage: 100, sla: 100, score: 95 }); expect(wrong.triage).toBe(0); expect(wrong.inversions).toEqual([{ took: p4.id, over: p1.id }]); expect(wrong.sla).toBeLessThan(100)
  })
  it('does not punish a ticket that was handed over in time', () => { const r = scoreShift(base([{ id: p1.id, arrives: 0, taken: 5, replied: 10, closed: 300, score: 80 }, { id: p4.id, arrives: 250 }], 310), scenarioById); expect(r.sla).toBe(100) })
  it('misses the response target when the ticket was opened in time but nobody replied', () => { const r = scoreShift(base([{ id: p1.id, arrives: 0, taken: 5, replied: 200, closed: 300, score: 80 }], 310), scenarioById); expect(r.results[0].responded).toBe('missed'); expect(r.sla).toBe(50) })
  it('scores an idle shift as zero', () => expect(scoreShift(base([{ id: p1.id, arrives: 0 }], 900), scenarioById).score).toBe(0))
  it('runs its clock and ends on time', () => { expect(simClock(0)).toBe('08:00'); expect(simClock(360)).toBe('09:00'); expect(targets(1)).toEqual({ respond: 90, resolve: 720 }); const s = base([{ id: p1.id, arrives: 20 }], 10); expect(arrived(s)).toEqual([]); expect(isOver({ ...s, ended: false })).toBe(false); expect(isOver({ ...s, ended: false, elapsed: 900 })).toBe(true) })
})

describe('content', () => {
  it('has an article and at least one ticket for every skill', () => { for (const k of Object.keys(SKILLS) as SkillId[]) { expect(articleFor(k), k).toBeDefined(); expect(SCENARIOS.some((s) => s.skills.includes(k)), k).toBe(true) } })
  it('links only to known resources over https', () => { for (const a of ARTICLES) for (const r of a.resources) expect(RESOURCES[r], `${a.id}: ${r}`).toBeDefined(); for (const r of Object.values(RESOURCES)) expect(r.url).toMatch(/^https:\/\//) })
  it('has unique ids', () => { for (const ids of [ARTICLES.map((a) => a.id), INTERVIEW.map((i) => i.id)]) expect(new Set(ids).size).toBe(ids.length) })
  it.each([['169.254', 'ipconfig'], ['spooler', 'printing'], ['quarantine', 'outlook'], ['bitlocker', 'boot'], ['ransomware', 'contain']])('finds "%s"', (q, id) => expect(searchArticles(q).slice(0, 3).map((a) => a.id)).toContain(id))
  it('covers every area with enough tickets', () => { for (const c of CATEGORIES) expect(SCENARIOS.filter((s) => s.category === c.id).length, c.id).toBeGreaterThanOrEqual(8); expect(SCENARIOS.length).toBeGreaterThanOrEqual(60) })
  it('has a roadmap that can be completed', () => {
    for (const st of STAGES) { const pool = SCENARIOS.filter(st.match).length; for (const c of st.checks(emptyProgress(), [], SCENARIOS.filter(st.match))) if (c.label.includes('tickets closed')) expect(c.need, st.id).toBeLessThanOrEqual(pool) }
    const p = emptyProgress(); p.attempts = SCENARIOS.map((s) => attempt(s.id)); p.shifts = [1, 2, 3].map((n) => ({ at: n, length: 15, closed: 3, total: 3, slaMet: 3, triage: 100, score: 90 })); p.interview = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`q${i}`, { rating: 3, at: 1 }]))
    expect(roadmap(p, SCENARIOS).every((s) => s.done)).toBe(true); expect(roadmap(emptyProgress(), SCENARIOS).some((s) => s.done)).toBe(false)
  })
  it('uses the priority matrix consistently', () => { expect(priorityFor(1, 1)).toBe(1); expect(priorityFor(3, 3)).toBe(4); for (const i of [1, 2, 3] as const) for (const u of [1, 2] as const) expect(priorityFor(i, u)).toBeLessThanOrEqual(priorityFor(i, (u + 1) as 2 | 3)) })
})

describe('saved work', () => {
  it('drops anything it cannot read', () => { for (const raw of [null, '', '{', '[]', '{"v":2}', '{"v":1,"tickets":{"X":{"s":{"v":1,"scenarioId":"NOPE"},"draft":{}},"Y":5}}']) expect(readWork(raw)).toEqual({ v: 1, tickets: {}, shift: null, paused: false }) })
  it('restores an open ticket', () => { const t = { s: startSession(get('NET-01'), 'guided'), draft: emptyDraft(), page: null, at: 1, recall: null, touched: 1, form: formOf('NET-01') }; expect(readWork(JSON.stringify({ v: 1, tickets: { 'NET-01': t }, shift: null, paused: false })).tickets['NET-01']).toEqual(JSON.parse(JSON.stringify(t))) })
  it('drops a ticket that was saved by a version with another world or other causes', () => { const t = { s: startSession(get('NET-01'), 'guided'), draft: emptyDraft(), page: null, at: 1, recall: null, touched: 1, form: 'older' }; expect(readWork(JSON.stringify({ v: 1, tickets: { 'NET-01': t }, shift: null, paused: false })).tickets).toEqual({}); expect(new Set(SCENARIOS.map((s) => formOf(s.id))).size).toBe(SCENARIOS.length) })
})

describe('walkthrough', () => {
  it('puts every solution into words, with nothing left as an internal id', () => {
    for (const sc of SCENARIOS) for (const steps of [sc.solution, ...(sc.altSolutions ?? []).map((p) => p.steps)]) for (const w of walkthrough(sc, steps)) {
      expect(w.text, `${sc.id}: ${w.text}`).not.toMatch(/undefined|^(net|svc|ad|m365|pc|x|sc|app|act)[.:]|\buser-/)
    }
  })
})
