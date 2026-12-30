import type { Act, Block, Scenario } from './types'
import { fullSteps, play } from './solve'
import { CONSOLES, nodesFor, viewFor } from './consoles'
import { questionsFor } from './session'
import { APP_NAMES, runApp } from './state'
import { SAY } from './standards'

/** Every action on a page. An action in a table row also carries the row's name, because its label ("Start") means little alone. */
export const actsIn = (blocks: Block[]): (Act & { row?: string })[] => blocks.flatMap((b) => {
  if (b.t === 'table') return b.rows.flatMap((r) => (r.acts ?? []).map((a) => ({ ...a, row: typeof r.cells[0] === 'string' ? r.cells[0] : r.cells[0].text })))
  return b.t === 'note' ? [] : b.acts ?? []
})

export interface WalkStep { kind: 'talk' | 'look' | 'do' | 'think' | 'test'; text: string; code?: string }

/** Turns a scenario's compact solution into sentences by playing it and reading the labels on screen. */
export function walkthrough(sc: Scenario, steps: string[]): WalkStep[] {
  const out: WalkStep[] = []
  let page: [Parameters<typeof viewFor>[1], string] | null = null
  play(sc, fullSteps(steps), 'practice', (s, text) => {
    const [k, ...restA] = text.split(' '); const rest = restA.join(' ')
    if (k === 'say') out.push({ kind: 'talk', text: SAY[rest].label })
    else if (k === 'ask') out.push({ kind: 'talk', text: `Ask: ${questionsFor(sc).find((q) => q.id === rest)?.ask ?? rest}` })
    else if (k === 'confirm') out.push({ kind: 'test', text: 'Ask the user to try again and confirm' })
    else if (k === 'theory') out.push({ kind: 'think', text: `Theory: ${sc.causes.find((c) => c.ok)?.label}` })
    else if (k === 'cmd') out.push({ kind: 'look', text: 'Run', code: rest })
    else if (k === 'app') { const r = runApp(s.world, rest); out.push({ kind: 'test', text: `Test ${APP_NAMES[rest] && r.name === rest ? APP_NAMES[rest] : r.name}: ${r.ok ? 'it works' : 'it fails'}` }) }
    else if (k === 'open') {
      const [c, n] = rest.split('/') as [Parameters<typeof viewFor>[1], string]
      page = [c, n]
      const label = nodesFor(s.world, c, sc).find((x) => x.id === n)?.label ?? s.world.ad.users[n.replace(/^user-/, '')]?.name ?? s.world.cloud.users[n.replace(/^user-/, '')]?.name ?? n
      out.push({ kind: 'look', text: `Open ${label} in ${CONSOLES.find((x) => x.id === c)?.label}` })
    } else if (k === 'act' && page) {
      const acts = actsIn(viewFor(s.world, page[0], page[1], sc))
      const exact = acts.find((a) => a.do === rest)
      const partial = acts.find((a) => (a.choose || a.inputs) && rest.startsWith(a.do))
      const value = partial ? rest.slice(partial.do.length + 1).split('|').join(', ') : ''
      const opt = partial?.choose?.options.find((o) => o.v === value)?.label ?? value
      const hit = exact ?? partial
      out.push({ kind: 'do', text: hit ? `${hit.label}${opt ? `: ${opt}` : ''}${hit.row ? ` (${hit.row})` : ''}` : rest })
    }
  })
  return out
}
