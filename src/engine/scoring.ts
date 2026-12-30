import type { Scenario } from './types'
import { coverage, matches, seen, type Note, type Session } from './session'
import { priorityFor } from './sla'

export type Dim = 'diagnosis' | 'efficiency' | 'communication' | 'security' | 'documentation'
export const DIMS: { id: Dim; label: string; weight: number }[] = [
  { id: 'diagnosis', label: 'Diagnosis', weight: 0.35 }, { id: 'efficiency', label: 'Efficiency', weight: 0.15 }, { id: 'communication', label: 'Communication', weight: 0.15 },
  { id: 'security', label: 'Security', weight: 0.2 }, { id: 'documentation', label: 'Documentation', weight: 0.15 },
]

export type Understanding = 'solid' | 'partial' | 'lucky' | 'missed'
export interface Line { text: string; got: number; of: number }
export interface Score { total: number; dims: Record<Dim, { score: number; lines: Line[] }>; understanding: Understanding }

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)))
const FIELD_LABEL: Record<keyof Note, string> = { symptom: 'Symptom', cause: 'Root cause', action: 'Action taken', verify: 'Verification' }

/** A field earns length marks for being a real sentence and keyword marks for naming the right thing. `keywords` is a `|` separated list of alternatives; `&` joins groups that must all appear. */
export function scoreNoteField(text: string, keywords: string): { length: boolean; fact: number } {
  const t = text.toLowerCase()
  const wordsN = t.split(/\s+/).filter((x) => x.length > 1).length
  const groups = keywords.toLowerCase().split('&').map((g) => g.split('|').map((x) => x.trim()).filter(Boolean))
  const hit = groups.filter((g) => g.some((k) => t.includes(k))).length
  return { length: wordsN >= 4, fact: groups.length ? hit / groups.length : 1 }
}

/** Finds a password written out in a note, such as "temporary password Welcome123", but not "his password was 90 days old". */
export const leaksPassword = (text: string): boolean =>
  [...text.matchAll(/\bpass(?:word|code)\b((?:\s*(?:is|was|to|set|reset|changed|now|of|:|=|-|["'(]))*)\s*([^\s"'),;]+)/gi)].some(([, , t]) => /^\d{6,}$/.test(t) || (t.length >= 6 && /\d/.test(t) && /[a-z]/i.test(t) && !/^\d+-?(days?|hours?|minutes?|months?|times?)$/i.test(t)))

export function score(sc: Scenario, s: Session, recallRight?: boolean): Score {
  // Diagnosis
  const dg: Line[] = []
  const totalW = sc.evidence.reduce((n, e) => n + (e.w ?? 1), 0)
  let ev = 0
  for (const e of sc.evidence) {
    const of = Math.round(((e.w ?? 1) / totalW) * 50 * 10) / 10
    const got = seen(s, e.any, 'before') ? of : seen(s, e.any, 'after') ? of * 0.4 : 0
    ev += got; dg.push({ text: got === of ? e.label : got > 0 ? `${e.label} (only after the fix)` : `Not checked: ${e.label}`, got, of })
  }
  const rightAt = s.theories.findIndex((t) => t.ok)
  const finalOk = sc.causes.find((c) => c.id === s.outcome?.cause)?.ok ?? false
  // The cause on the closed ticket counts. A right theory that was given up again is worth a little, not everything.
  let th = !finalOk ? (rightAt >= 0 ? 8 : 0) : rightAt === 0 ? 35 : rightAt === 1 ? 24 : rightAt >= 2 ? 14 : 28
  const overconfident = s.theories.filter((t) => !t.ok && t.conf === 3).length
  th = Math.max(0, th - overconfident * 4)
  dg.push({ text: !finalOk ? (rightAt >= 0 ? 'Had the right theory, but closed the ticket with another cause' : 'Did not identify the root cause') : rightAt === 0 ? 'Named the root cause first time' : rightAt > 0 ? `Reached the root cause on theory ${rightAt + 1}` : 'Named the root cause when closing', got: th, of: 35 })
  if (overconfident) dg.push({ text: `Marked ${overconfident} wrong ${overconfident === 1 ? 'theory' : 'theories'} as "certain"`, got: 0, of: 0 })
  const vOk = sc.verify.filter((v) => s.obs.some((o) => o.fixed && v.any.some((p) => matches(o.tag, p)))).length
  const vPts = sc.verify.length ? (vOk / sc.verify.length) * 15 : 15
  dg.push({ text: vOk === sc.verify.length ? 'Proved the fix with a test' : `Proved ${vOk} of ${sc.verify.length} checks after the fix`, got: Math.round(vPts * 10) / 10, of: 15 })

  // Efficiency: only unnecessary changes cost anything. Looking around is free.
  const ef: Line[] = []
  let eff = 100; let free = 2
  for (const c of s.changes.filter((x) => !x.useful)) {
    const cost = c.impact === 1 ? (free-- > 0 ? 0 : 4) : c.impact === 2 ? 12 : 20
    if (cost) { eff -= cost; ef.push({ text: `Unneeded change: ${c.id.replace(/^(act|cmd):/, '').replace(/^x:/, '')}`, got: -cost, of: 0 }) }
  }
  if (s.hints) { eff -= s.hints * 6; ef.push({ text: `Used ${s.hints} ${s.hints === 1 ? 'hint' : 'hints'}`, got: -s.hints * 6, of: 0 }) }
  if (s.bounced) { eff -= s.bounced * 12; ef.push({ text: `Ticket came back ${s.bounced} ${s.bounced === 1 ? 'time' : 'times'}`, got: -s.bounced * 12, of: 0 }) }
  for (const v of s.violations.filter((x) => x.dim === 'efficiency')) { eff -= v.pts; ef.push({ text: v.why, got: -v.pts, of: 0 }) }
  if (!ef.length) ef.push({ text: 'No unnecessary changes', got: 100, of: 100 })

  // Communication
  const cm: Line[] = []
  let com = 0
  const add = (ok: boolean, pts: number, yes: string, nope: string) => { com += ok ? pts : 0; cm.push({ text: ok ? yes : nope, got: ok ? pts : 0, of: pts }) }
  add(seen(s, ['say:ack']), 20, 'Acknowledged the user and set expectations', 'Did not acknowledge the user before starting')
  const asked = sc.keyQuestions.filter((q) => seen(s, [`ask:${q}`])).length
  const need = Math.min(2, sc.keyQuestions.length)
  const qPts = Math.round((Math.min(asked, need) / need) * 30)
  com += qPts; cm.push({ text: asked >= need ? 'Asked questions that narrowed the problem' : `Asked ${asked} of the ${need} questions that narrow this problem`, got: qPts, of: 30 })
  add(seen(s, ['say:explain']), 20, 'Explained the cause and fix in plain language', 'Did not explain what happened in plain language')
  add(seen(s, ['confirm:yes']), 30, 'Confirmed the fix with the user before closing', 'Closed without asking the user to confirm')
  for (const v of s.violations.filter((x) => x.dim === 'communication')) { com -= v.pts; cm.push({ text: v.why, got: -v.pts, of: 0 }) }

  // Security
  const se: Line[] = []
  let sec = 100
  for (const v of s.violations.filter((x) => x.dim === 'security')) { sec -= v.pts; se.push({ text: v.why, got: -v.pts, of: 0 }) }
  const note = s.outcome?.note ?? { symptom: '', cause: '', action: '', verify: '' }
  if (Object.values(note).some(leaksPassword)) { sec -= 25; se.push({ text: 'You wrote a password in the ticket. Tickets are widely readable and kept for years.', got: -25, of: 0 }) }
  if (!se.length) se.push({ text: 'No unsafe actions', got: 100, of: 100 })

  // Documentation
  const dc: Line[] = []
  let doc = 0
  const want = priorityFor(sc.impact, sc.urgency)
  const pPts = s.priority === want ? 20 : s.priority && Math.abs(s.priority - want) === 1 ? 10 : 0
  doc += pPts; dc.push({ text: s.priority ? `Priority P${s.priority}${s.priority === want ? '' : `, expected P${want}`}. ${sc.priorityWhy}` : `No priority set. Expected P${want}. ${sc.priorityWhy}`, got: pPts, of: 20 })
  for (const f of ['symptom', 'cause', 'action', 'verify'] as const) {
    const r = scoreNoteField(note[f], sc.note.keywords[f])
    const got = (r.length ? 8 : 0) + Math.round(r.fact * 12)
    doc += got; dc.push({ text: `${FIELD_LABEL[f]}: ${got === 20 ? 'clear and specific' : !r.length ? 'too short to help the next technician' : r.fact < 1 ? 'missing a key fact' : 'recorded'}`, got, of: 20 })
  }

  const dims = {
    diagnosis: { score: clamp(ev + th + vPts), lines: dg }, efficiency: { score: clamp(eff), lines: ef }, communication: { score: clamp(com), lines: cm },
    security: { score: clamp(sec), lines: se }, documentation: { score: clamp(doc), lines: dc },
  }
  const total = clamp(DIMS.reduce((n, d) => n + dims[d.id].score * d.weight, 0))
  return { total, dims, understanding: understandingOf(sc, s, recallRight) }
}

/**
 * Separates knowing from guessing. "missed": the ticket was closed with the wrong cause. "lucky": the cause was right,
 * but most of the evidence was missing when it was named. Only facts found before the fix count as evidence.
 */
export function understandingOf(sc: Scenario, s: Session, recallRight?: boolean): Understanding {
  if (!sc.causes.find((c) => c.id === s.outcome?.cause)?.ok) return 'missed'
  const right = s.theories.find((t) => t.ok)
  if ((right?.coverage ?? coverage(sc, s)) < 0.5) return recallRight ? 'partial' : 'lucky'
  if (recallRight === false || right?.conf === 1) return 'partial'
  return s.theories.filter((t) => !t.ok).length >= 2 || s.hints >= 3 ? 'partial' : 'solid'
}
