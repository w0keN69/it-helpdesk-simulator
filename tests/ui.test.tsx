// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../src/ui/App'
import { SCENARIOS } from '../src/scenarios'
import type { Act, Scenario } from '../src/engine/types'
import { CONSOLES, nodesFor, viewFor } from '../src/engine/consoles'
import { questionsFor } from '../src/engine/session'
import { SAY } from '../src/engine/standards'
import { fullSteps } from '../src/engine/solve'
import { flush, getState, init, openTicket, resetAll } from '../src/state/store'

// Plays tickets through the rendered interface: every step is a click, a selection or typed text.

// jsdom has no modal dialogs. Opening and closing is all these tests need; focus is checked in a real browser.
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }

beforeEach(() => {
  localStorage.clear(); init(); location.hash = '#/'
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })
  window.scrollTo = vi.fn()
})
afterEach(cleanup)

const goTo = (hash: string) => act(() => { location.hash = hash; window.dispatchEvent(new HashChangeEvent('hashchange')) })
const button = (root: HTMLElement, text: string): HTMLButtonElement => {
  const b = [...root.querySelectorAll('button')].find((x) => x.textContent === text)
  if (!b) throw new Error(`No button "${text}". Found: ${[...root.querySelectorAll('button')].map((x) => x.textContent).join(' | ')}`)
  return b
}
const region = (name: string) => screen.getByRole('region', { name })
const session = (sc: Scenario) => getState().work.tickets[sc.id].s

function press(sc: Scenario, id: string, page: [Parameters<typeof viewFor>[1], string]) {
  const rows: { a: Act; ctx?: string }[] = viewFor(session(sc).world, page[0], page[1], sc).flatMap((b) => b.t === 'table' ? b.rows.flatMap((r) => (r.acts ?? []).map((a) => ({ a, ctx: typeof r.cells[0] === 'string' ? r.cells[0] : r.cells[0].text }))) : b.t === 'note' ? [] : (b.acts ?? []).map((a) => ({ a })))
  const hit = rows.find((r) => r.a.do === id) ?? rows.find((r) => (r.a.choose || r.a.inputs) && id.startsWith(r.a.do))
  if (!hit) throw new Error(`${sc.id}: ${id} is not on ${page.join('/')}`)
  const { a, ctx } = hit; const tools = region('Tools'); const more = a.choose || a.inputs ? '…' : ''
  fireEvent.click(button(tools, `${a.label}${more}${ctx ? ` for ${ctx}` : ''}`))
  if (a.confirm) { fireEvent.click(button(tools.querySelector('dialog[open]') as HTMLElement, `Yes, ${a.label[0].toLowerCase()}${a.label.slice(1)}`)); return }
  if (!a.choose && !a.inputs) return
  const form = tools.querySelector('form.act-form') as HTMLFormElement; const value = id.slice(a.do.length + 1)
  if (a.choose) fireEvent.change(form.querySelector('select') as HTMLSelectElement, { target: { value } })
  if (a.inputs) value.split('|').forEach((v, i) => fireEvent.change(form.querySelectorAll('input')[i], { target: { value: v } }))
  fireEvent.submit(form)
}

function work(sc: Scenario, steps: string[]) {
  let page: [Parameters<typeof viewFor>[1], string] = ['pc', '']
  for (const text of fullSteps(steps)) {
    const [k, ...r] = text.split(' '); const rest = r.join(' '); const talk = region('User and conversation'); const tools = region('Tools')
    const tab = (label: string) => fireEvent.click(button(tools.querySelector('.tabs') as HTMLElement, label))
    if (k === 'say') fireEvent.click(button(talk, SAY[rest].label + (session(sc).obs.some((o) => o.tag === `say:${rest}`) ? ' (sent)' : '')))
    else if (k === 'ask') { const q = questionsFor(sc).find((x) => x.id === rest)?.ask ?? ''; fireEvent.click(button(talk, q + (session(sc).obs.some((o) => o.tag === `ask:${rest}`) ? ' (asked)' : ''))) }
    else if (k === 'confirm') fireEvent.click([...talk.querySelectorAll('button')].find((b) => b.textContent?.includes('to try again now')) as HTMLElement)
    else if (k === 'cmd') { tab('Command prompt'); fireEvent.change(screen.getByLabelText('Command'), { target: { value: rest } }); fireEvent.click(button(tools, 'Run')) }
    else if (k === 'theory') {
      const file = region('Case file'); fireEvent.change(within(file).getByLabelText('Most likely cause'), { target: { value: sc.causes.find((c) => c.ok)?.id } })
      fireEvent.click(within(file).getByLabelText('Certain')); fireEvent.click(button(file, 'Record theory'))
    } else if (k === 'app') {
      const c = session(sc).world.apps[rest]?.on ?? 'pc'; tab(CONSOLES.find((x) => x.id === c)?.label ?? ''); page = [c, c === 'pc' ? 'apps' : 'checks']
      fireEvent.click(button(tools.querySelector('.pages') as HTMLElement, c === 'pc' ? 'Open an app' : 'Checks and tests')); press(sc, `app:${rest}`, page)
    } else if (k === 'open') {
      const [c, n] = rest.split('/') as [Parameters<typeof viewFor>[1], string]; tab(CONSOLES.find((x) => x.id === c)?.label ?? ''); page = [c, n]
      const nodes = nodesFor(session(sc).world, c, sc); const node = nodes.find((x) => x.id === n)
      if (node) fireEvent.click(button(tools.querySelector('.pages') as HTMLElement, node.label))
      else { // Another user's record is reached through the list of users.
        fireEvent.click(button(tools.querySelector('.pages') as HTMLElement, 'All users')); const w = session(sc).world; const name = (c === 'm365' ? w.cloud.users[n.slice(5)] : w.ad.users[n.slice(5)]).name
        fireEvent.click(button(tools.querySelector('.view') as HTMLElement, name))
      }
    } else if (k === 'act') press(sc, rest, page)
  }
}

function closeTicket(sc: Scenario) {
  const file = region('Case file'); const set = (label: string, value: string) => fireEvent.change(within(file).getByLabelText(new RegExp(`^${label}`)), { target: { value } })
  set('Impact', String(sc.impact)); set('Urgency', String(sc.urgency)); set('Symptom', sc.note.symptom); set('Action taken', sc.note.action); set('Verification', sc.note.verify)
  fireEvent.change(file.querySelector('#f-cause') as HTMLElement, { target: { value: sc.note.cause } })
  set('Cause from the list', sc.causes.find((c) => c.ok)?.id ?? '')
  if (sc.escalate?.mode === 'required') { set('Team', sc.escalate.team); fireEvent.click(button(file, 'Escalate ticket')) } else fireEvent.click(button(file, 'Resolve ticket'))
  goTo(`#/ticket/${sc.id}/debrief`)
}

function playThroughUi(sc: Scenario, steps: string[]) {
  openTicket(sc.id, 'guided'); render(<App />); goTo(`#/ticket/${sc.id}`)
  work(sc, steps); closeTicket(sc)
  fireEvent.click(screen.getByRole('radio', { name: (n) => n.startsWith(sc.recall.options[sc.recall.answer]) })); fireEvent.click(screen.getByRole('button', { name: 'Check answer' }))
}

describe('every ticket can be worked and closed through the interface', () => {
  it.each(SCENARIOS.map((s) => [s.id, s] as const))('%s', (_id, sc) => {
    playThroughUi(sc, sc.solution)
    const a = getState().progress.attempts
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ scenarioId: sc.id, understanding: 'solid', recallRight: true, mode: 'guided' })
    expect(a[0].total).toBeGreaterThanOrEqual(90)
    expect(screen.getByText(`${a[0].total}%`, { selector: '.big' })).toBeTruthy()
    expect(getState().progress.cards[`sc:${sc.id}`].due).toBeGreaterThan(Date.now())
    if (sc.now) expect(document.body.textContent).toContain(sc.now.text)
  })
})

describe('honest feedback', () => {
  const sc = SCENARIOS.find((s) => s.id === 'WIN-01') as Scenario
  it('does not reveal the verdict on a theory in independent mode', () => {
    openTicket(sc.id, 'practice'); render(<App />); goTo(`#/ticket/${sc.id}`); const file = region('Case file'); const wrong = sc.causes.find((c) => !c.ok) as Scenario['causes'][number]
    fireEvent.change(within(file).getByLabelText('Most likely cause'), { target: { value: wrong.id } }); fireEvent.click(button(file, 'Record theory'))
    expect(file.textContent).toContain('Recorded.'); expect(file.textContent).not.toContain(wrong.why); expect(within(file).queryByText('Coach')).toBeNull()
  })
  it('explains a wrong theory in guided mode without naming the answer', () => {
    openTicket(sc.id, 'guided'); render(<App />); goTo(`#/ticket/${sc.id}`); const file = region('Case file'); const wrong = sc.causes.find((c) => !c.ok) as Scenario['causes'][number]
    fireEvent.change(within(file).getByLabelText('Most likely cause'), { target: { value: wrong.id } }); fireEvent.click(button(file, 'Record theory'))
    expect(file.textContent).toContain(wrong.why)
  })
  it('reopens a ticket that was resolved without a fix', () => {
    openTicket(sc.id, 'practice'); render(<App />); goTo(`#/ticket/${sc.id}`); const file = region('Case file')
    fireEvent.click(button(file, 'Resolve ticket')); expect(within(file).getByRole('alert').textContent).toContain('7 fields need an answer'); expect(document.activeElement).toBe(within(file).getByLabelText('Impact'))
    const set = (l: string, v: string) => fireEvent.change(within(file).getByLabelText(new RegExp(`^${l}`)), { target: { value: v } })
    set('Impact', '3'); set('Urgency', '2'); set('Symptom', 'x'); set('Action taken', 'x'); set('Verification', 'x'); set('Cause from the list', sc.causes[0].id)
    fireEvent.change(file.querySelector('#f-cause') as HTMLElement, { target: { value: 'x' } }); fireEvent.click(button(file, 'Resolve ticket'))
    expect(session(sc).outcome).toBeNull(); expect(screen.getByRole('log').textContent).toContain('reopened by the user')
  })
})

describe('pages', () => {
  it.each(['', 'tickets', 'shift', 'review', 'interview', 'skills', 'roadmap', 'kb', 'kb/dns', 'kb/none', 'settings', 'ticket/WIN-01', 'ticket/NOPE', 'ticket/WIN-01/debrief', 'shift/WIN-01', 'nowhere'])('renders #/%s with one main heading', (path) => {
    render(<App />); goTo(`#/${path}`); expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })
  it('filters on recent changes and attacks, and explains them only after closing', () => {
    const recent = SCENARIOS.filter((x) => x.now); expect(recent.length).toBeGreaterThanOrEqual(12)
    render(<App />); goTo('#/tickets'); fireEvent.change(screen.getByLabelText(/^Show/), { target: { value: '1' } })
    expect(screen.getByRole('status').textContent).toBe(`${recent.length} tickets`)
    expect([...document.querySelectorAll('.cards a')].map((x) => x.getAttribute('href')).sort()).toEqual(recent.map((x) => `#/ticket/${x.id}`).sort())
    fireEvent.change(screen.getByLabelText(/^Show/), { target: { value: '' } }); expect(screen.getByRole('status').textContent).toBe(`${SCENARIOS.length} tickets`)
    const sc = recent[0]; openTicket(sc.id, 'guided'); goTo(`#/ticket/${sc.id}`); expect(document.body.textContent).not.toContain(sc.now!.text)
  })
  it('keeps the learner\'s work after a reload', () => {
    openTicket('WIN-01', 'guided'); render(<App />); goTo('#/ticket/WIN-01'); fireEvent.click(button(region('User and conversation'), SAY.ack.label))
    fireEvent.change(within(region('Case file')).getByLabelText(/^Symptom/), { target: { value: 'Nothing prints' } }); const before = structuredClone(getState().work)
    act(() => { flush(); init() })
    expect(getState().work).toEqual(before); expect(getState().work.tickets['WIN-01'].s.chat).toHaveLength(3); expect(getState().work.tickets['WIN-01'].draft.symptom).toBe('Nothing prints')
  })
  it('resets everything except settings', () => { openTicket('WIN-01', 'guided'); resetAll(); expect(getState().work.tickets).toEqual({}) })
})
