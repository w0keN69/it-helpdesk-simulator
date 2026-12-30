import type { Act, Scenario } from './types'
import { parseStep, startSession, step, type Mode, type Session } from './session'
import { priorityFor } from './sla'

/** The full walkthrough: the scenario's own steps wrapped in the habits every ticket needs. */
export const fullSteps = (steps: string[]): string[] => ['say ack', ...steps, 'say explain', 'confirm']

export function play(sc: Scenario, steps: string[], mode: Mode = 'practice', onStep?: (s: Session, text: string) => void): Session {
  let s = step(sc, startSession(sc, mode), { k: 'priority', p: priorityFor(sc.impact, sc.urgency) })
  for (const text of steps) { onStep?.(s, text); s = step(sc, s, parseStep(sc, text)) }
  return s
}

export function close(sc: Scenario, s: Session): Session {
  const { symptom, cause, action, verify } = sc.note
  const note = { symptom, cause, action, verify }; const id = sc.causes.find((c) => c.ok)?.id ?? ''
  return step(sc, s, sc.escalate?.mode === 'required' ? { k: 'escalate', team: sc.escalate.team, note, cause: id } : { k: 'resolve', note, cause: id })
}

/** Whether a button on screen can produce this action id, allowing for selects and text inputs. */
export const offers = (acts: Act[], id: string): boolean => acts.some((a) => a.do === id || (a.choose ? a.choose.options.some((o) => `${a.do}${a.do.includes(':') ? '|' : ':'}${o.v}` === id) : Boolean(a.inputs) && id.startsWith(`${a.do}|`)))
