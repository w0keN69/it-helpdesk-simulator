import type { Scenario } from './types'
import { coverage, matches, type Session } from './session'
import { test } from './state'

// The seven-step framework as progress. Every step is derived from what the learner did, never from
// whether it was right, so the case file can be shown in every mode without giving anything away.

export const STEPS = [
  { id: 'identify', label: 'Identify', about: 'Greet the user and get the exact symptom' },
  { id: 'gather', label: 'Gather', about: 'Ask what narrows it down, and look at the systems' },
  { id: 'theory', label: 'Theory', about: 'Name the most likely cause' },
  { id: 'test', label: 'Test', about: 'Check that the facts support it' },
  { id: 'fix', label: 'Fix', about: 'Make one change at a time' },
  { id: 'verify', label: 'Verify', about: 'Repeat the failed test and ask the user' },
  { id: 'document', label: 'Document', about: 'Set priority, write the note, close or escalate' },
] as const
export type StepId = (typeof STEPS)[number]['id']

export interface Coaching { done: Record<StepId, boolean>; now: StepId; tip: string }

const any = (s: Session, pattern: string) => s.obs.some((o) => matches(o.tag, pattern))
const count = (s: Session, pattern: string) => new Set(s.obs.filter((o) => matches(o.tag, pattern)).map((o) => o.tag)).size

export function coach(sc: Scenario, s: Session): Coaching {
  const questions = count(s, 'ask:*'); const looks = count(s, 'open:*') + count(s, 'cmd:*') + count(s, 'app:*')
  const greeted = any(s, 'say:ack')
  const fixLog = s.log.map((l) => l.kind).lastIndexOf('change')
  const after = fixLog < 0 ? [] : s.log.slice(fixLog + 1)
  const tested = after.some((l) => l.text.startsWith('Tested') || l.text.startsWith('Ran ') || l.text.startsWith('Opened'))
  const confirmed = after.some((l) => l.text.startsWith('User '))
  // Some tickets belong to another team. Once that is established, the next step is the hand-over, not a change.
  const handover = sc.escalate?.mode === 'required' && Boolean(s.theories.at(-1)?.ok) && coverage(sc, s) >= 0.5 && test(s.world, sc.escalate.when)
  const theoryAt = s.log.findIndex((l) => l.kind === 'theory')
  const done: Record<StepId, boolean> = {
    identify: greeted && questions >= 1,
    gather: questions >= 2 && looks >= 2,
    theory: s.theories.length > 0,
    test: s.theories.length > 0 && (looks >= 3 || s.log.slice(theoryAt + 1).some((l) => l.kind === 'look')),
    fix: s.changes.length > 0 || handover,
    verify: (s.changes.length > 0 && tested && confirmed) || handover,
    document: s.outcome !== null,
  }
  const now = STEPS.find((x) => !done[x.id])?.id ?? 'document'
  return { done, now, tip: tip(sc, s, { greeted, questions, looks, confirmed, tested, now, handover }) }
}

function tip(sc: Scenario, s: Session, c: { greeted: boolean; questions: number; looks: number; confirmed: boolean; tested: boolean; now: StepId; handover: boolean }): string {
  if (s.outcome) return 'Ticket closed. The debrief shows what you did well, and what to change next time.'
  const last = s.log.at(-1)
  if (last?.text.startsWith('User says')) return 'The user still has the problem. Undo a change that didn\'t help, and look for the fact that your theory doesn\'t explain.'
  if (!c.greeted) return 'The user doesn\'t know yet that somebody is helping. Reply to them before you start.'
  if (c.questions < 1) return 'Ask for the exact message or symptom. People often leave out the most useful detail.'
  if (c.questions < 2) return 'One question rarely narrows it down. Ask what changed, or who else has the problem.'
  if (c.looks < 1) return 'Now look for yourself. Try to reproduce the problem before you change anything.'
  if (c.looks < 2) return 'Compare what the user told you with what the systems show.'
  if (!s.theories.length) return coverage(sc, s) < 0.5 ? 'You have some facts, but they still allow several explanations. Which check would rule one of them out?' : 'You have enough to form a theory. Record it, and say how sure you are.'
  const t = s.theories.at(-1)
  if (t && !t.ok) return 'That theory doesn\'t explain everything. Read the feedback, then look for a check that proves or disproves it.'
  if (c.handover) return any(s, 'say:explain') || any(s, 'say:update') ? 'You know the cause, and it isn\'t yours to fix. Set the priority, write the note, and hand the ticket to the team that owns the failing part.' : 'You know the cause, and another team has to fix it. Tell the user that, and what happens next.'
  if (!s.changes.length) return sc.escalate?.mode === 'required' ? 'The cause fits. Before you change anything, ask yourself who owns the failing part.' : 'The theory fits. Make the smallest change that would fix it.'
  if (!c.tested) return 'A change isn\'t a fix until a test passes. Repeat the check that failed earlier.'
  if (!any(s, 'say:explain')) return 'Tell the user in plain language what happened.'
  if (!c.confirmed) return 'Ask the user to try again. Their confirmation closes the ticket, not yours.'
  return 'Set the priority, write the note, then resolve or escalate.'
}
