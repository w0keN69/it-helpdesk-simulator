import { describe, expect, it } from 'vitest'
import { SCENARIOS } from '../src/scenarios'
import { EMPLOYEES } from '../src/content/company'
import { OBJECTIVES, RESOURCES } from '../src/content/resources'
import { SKILLS } from '../src/content/skills'
import { nodesFor, viewFor } from '../src/engine/consoles'
import { score, understandingOf } from '../src/engine/scoring'
import { questionsFor, startSession, step } from '../src/engine/session'
import { close, fullSteps, offers, play } from '../src/engine/solve'
import { test as cond } from '../src/engine/state'
import EXAMPLE from '../src/scenarios/_template/example'
import type { Block, ConsoleId, Scenario } from '../src/engine/types'

const PREFIX: Record<string, string> = { windows: 'WIN', networking: 'NET', m365: 'M365', identity: 'IDN', azure: 'AZ', security: 'SEC', hardware: 'HW' }
const actsIn = (blocks: Block[]) => blocks.flatMap((b) => (b.t === 'table' ? b.rows.flatMap((r) => r.acts ?? []) : b.t === 'note' ? [] : b.acts ?? []))

/** Plays steps while checking that every one is possible through the interface at that moment. */
function playChecked(sc: Scenario, steps: string[]) {
  let node: [ConsoleId, string] | null = null
  return play(sc, fullSteps(steps), 'practice', (s, text) => {
    const [k, ...r] = text.split(' '); const rest = r.join(' ')
    if (k === 'open') {
      const [c, n] = rest.split('/') as [ConsoleId, string]
      const known = nodesFor(s.world, c, sc).some((x) => x.id === n) || (/^user-/.test(n) && n.slice(5) in (c === 'm365' ? s.world.cloud.users : s.world.ad.users))
      expect(known, `${sc.id}: "${text}" opens a page that does not exist`).toBe(true)
      expect(viewFor(s.world, c, n, sc).length, `${sc.id}: "${text}" is an empty page`).toBeGreaterThan(0)
      node = [c, n]
    }
    if (k === 'act') {
      expect(node, `${sc.id}: "${text}" with no page open`).not.toBeNull()
      const acts = actsIn(viewFor(s.world, node![0], node![1], sc))
      expect(offers(acts, rest), `${sc.id}: "${text}" is not offered on ${node!.join('/')}. Offered: ${acts.map((a) => a.do).join(', ')}`).toBe(true)
    }
    if (k === 'app') {
      const on = s.world.apps[rest]?.on ?? 'pc'
      const shown = nodesFor(s.world, on, sc).some((x) => x.id === (on === 'pc' ? 'apps' : 'checks')) ? actsIn(viewFor(s.world, on, on === 'pc' ? 'apps' : 'checks', sc)) : []
      expect(shown.some((a) => a.do === `app:${rest}`), `${sc.id}: "${text}" is not offered in the ${on} console`).toBe(true)
    }
    if (k === 'ask') expect(questionsFor(sc).some((q) => q.id === rest), `${sc.id}: unknown question "${rest}"`).toBe(true)
  })
}

describe('scenario library', () => {
  it('has unique ids', () => expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length))
  it('is plain data', () => { for (const s of SCENARIOS) expect(JSON.parse(JSON.stringify(s))).toEqual(s) })
})

describe.each([...SCENARIOS, EXAMPLE].map((s) => [s.id, s] as const))('%s', (_id, sc) => {
  it('is well formed', () => {
    expect(sc.id).toMatch(new RegExp(`^${PREFIX[sc.category]}-\\d\\d$`))
    expect(EMPLOYEES.some((e) => e.id === sc.user)).toBe(true)
    for (const k of sc.skills) expect(SKILLS[k], k).toBeDefined()
    for (const r of sc.resources) expect(RESOURCES[r], `resource ${r}`).toBeDefined()
    if (sc.now) { expect(RESOURCES[sc.now.source], 'source of `now`').toBeDefined(); expect(sc.resources, 'the source of `now` is also under Read more').toContain(sc.now.source); expect(sc.now.text, '`now` names a date or a period').toMatch(/20\d\d|years/) }
    for (const o of sc.objectives) expect(OBJECTIVES[o], `objective ${o}`).toBeDefined()
    expect(sc.resources.length).toBeGreaterThanOrEqual(1)
    expect(sc.causes.length).toBeGreaterThanOrEqual(4)
    expect(sc.causes.filter((c) => c.ok)).toHaveLength(1)
    expect(sc.evidence.length).toBeGreaterThanOrEqual(3)
    expect(sc.verify.length).toBeGreaterThanOrEqual(1)
    expect(sc.recall.options.length).toBeGreaterThanOrEqual(3)
    expect(sc.recall.options[sc.recall.answer]).toBeDefined()
    const q = questionsFor(sc).map((x) => x.id)
    expect(new Set(q).size).toBe(q.length)
    for (const k of sc.keyQuestions) expect(q, `key question ${k}`).toContain(k)
    expect(sc.keyQuestions.length).toBeGreaterThanOrEqual(2)
  })

  it('wires every custom button to an action, and every action to a button', () => {
    const used = (sc.nodes ?? []).flatMap((n) => actsIn(n.view)).map((a) => a.do).filter((d) => d.startsWith('x:')).map((d) => d.slice(2))
    const defined = (sc.actions ?? []).map((a) => a.id)
    for (const u of used) expect(defined, `button x:${u}`).toContain(u)
    for (const d of defined) expect(used, `action ${d}`).toContain(d)
  })

  it('keeps hints and wrong-theory feedback from giving the answer away', () => {
    const answer = sc.causes.find((c) => c.ok)!.label.toLowerCase()
    expect(sc.hints[0].toLowerCase()).not.toContain(answer)
    for (const c of sc.causes.filter((x) => !x.ok)) expect(c.why.toLowerCase()).not.toContain(answer)
  })

  it('starts broken and refuses to close early', () => {
    const s0 = startSession(sc, 'practice')
    expect(cond(s0.world, sc.resolved), 'already resolved at the start').toBe(false)
    const note = { symptom: 'x', cause: 'x', action: 'x', verify: 'x' }
    const s1 = step(sc, s0, { k: 'resolve', note, cause: '' })
    expect(s1.outcome).toBeNull(); expect(s1.bounced).toBe(1)
  })

  it('is solvable, and good work scores well', () => {
    const s = playChecked(sc, sc.solution)
    expect(s.isFixed, 'solution does not resolve the ticket').toBe(true)
    const done = close(sc, s)
    expect(done.outcome, done.chat.at(-1)?.text).not.toBeNull()
    const r = score(sc, done, true)
    const detail = JSON.stringify(Object.fromEntries(Object.entries(r.dims).map(([k, v]) => [k, v.lines.filter((l) => l.got < l.of || l.got < 0).map((l) => l.text)])), null, 1)
    for (const [k, d] of Object.entries(r.dims)) expect(d.score, `${k}: ${detail}`).toBeGreaterThanOrEqual(85)
    expect(r.understanding).toBe('solid')
  })

  it.each((sc.altSolutions ?? []).map((a) => [a.label, a.steps] as const))('accepts another route: %s', (_l, steps) => {
    const s = playChecked(sc, steps)
    expect(s.isFixed).toBe(true)
    const done = close(sc, s)
    expect(done.outcome).not.toBeNull()
    const r = score(sc, done, true)
    expect(r.total, JSON.stringify(r.dims)).toBeGreaterThanOrEqual(80)
    expect(r.dims.efficiency.score).toBeGreaterThanOrEqual(85)
  })

  it('does not reward guessing', () => {
    // The right cause and the right fix, with no look, no question and no test, closed for real.
    const right = sc.causes.find((c) => c.ok)!.id
    let s = step(sc, startSession(sc, 'practice'), { k: 'theory', cause: right, conf: 1 })
    for (const x of sc.solution.filter((x) => /^(act|cmd|ask workaround|ask auth)/.test(x))) s = step(sc, s, x.startsWith('cmd') ? { k: 'cmd', line: x.slice(4) } : { k: 'act', id: x.slice(4) })
    expect(score(sc, close(sc, { ...s, isFixed: true }), true).total).toBeLessThan(score(sc, close(sc, play(sc, fullSteps(sc.solution))), true).total - 20)
    expect(understandingOf(sc, { ...s, outcome: { type: 'resolved', cause: right, note: sc.note } }, false)).toBe('lucky')
  })

  it('does not give the recall answer away by its length', () => {
    const right = sc.recall.options[sc.recall.answer].length; const longest = Math.max(...sc.recall.options.filter((_, i) => i !== sc.recall.answer).map((o) => o.length))
    expect(right, `the right answer has ${right} characters, the longest wrong one ${longest}`).toBeLessThanOrEqual(longest * 1.25)
  })
})
