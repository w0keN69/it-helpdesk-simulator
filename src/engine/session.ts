import type { ConsoleId, Impact, Priority, Rule, Scenario, Team } from './types'
import { baseWorld, type World } from './baseWorld'
import { fill, patch, runApp, test } from './state'
import { runAction } from './actions'
import { runCommand, normalise } from './commands'
import { nodesFor } from './consoles'
import { employee } from '../content/company'
import { GLOBAL_RULES, SAY, STANDARD_QUESTIONS } from './standards'

export type Mode = 'guided' | 'practice' | 'shift'
export interface Note { symptom: string; cause: string; action: string; verify: string }
export interface Obs { tag: string; fixed: boolean }
export interface Msg { from: 'user' | 'tech' | 'system'; text: string }
export interface LogEntry { kind: 'look' | 'change' | 'ask' | 'theory' | 'fix' | 'fail' | 'system'; text: string }
export interface Violation { dim: Rule['dim']; pts: number; why: string }
export interface Theory { cause: string; conf: 1 | 2 | 3; ok: boolean; coverage: number }

export interface Session {
  v: 1
  scenarioId: string
  mode: Mode
  world: World
  obs: Obs[]
  chat: Msg[]
  term: { cmd: string; out: string }[]
  /** Counts commands, tests and actions, so the interface can announce a repeated result. */
  runs: number
  log: LogEntry[]
  /** Result of the most recent console action, shown next to the console. */
  last: { text: string; ok: boolean } | null
  theories: Theory[]
  hints: number
  priority: Priority | null
  changes: { id: string; impact: Impact; useful: boolean }[]
  violations: Violation[]
  bounced: number
  reacted: number[]
  isFixed: boolean
  outcome: null | { type: 'resolved' | 'escalated'; note: Note; cause: string; team?: Team }
  seconds: number
}

export type Step =
  | { k: 'open'; c: ConsoleId; n: string }
  | { k: 'cmd'; line: string }
  | { k: 'act'; id: string }
  | { k: 'app'; id: string }
  | { k: 'ask'; id: string }
  | { k: 'askText'; text: string }
  | { k: 'say'; id: string }
  | { k: 'confirm' }
  | { k: 'theory'; cause: string; conf: 1 | 2 | 3 }
  | { k: 'hint' }
  | { k: 'priority'; p: Priority }
  | { k: 'resolve'; note: Note; cause: string }
  | { k: 'escalate'; team: Team; note: Note; cause: string }
  | { k: 'tick'; s: number }

const globCache = new Map<string, RegExp>()
export function matches(tag: string, pattern: string): boolean {
  let re = globCache.get(pattern)
  if (!re) {
    re = new RegExp(`^${pattern.toLowerCase().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`)
    globCache.set(pattern, re)
  }
  return re.test(tag.toLowerCase())
}
export const seen = (s: Session, patterns: string[], when: 'any' | 'before' | 'after' = 'any'): boolean =>
  s.obs.some((o) => (when === 'any' || (when === 'after') === o.fixed) && patterns.some((p) => matches(o.tag, p)))

/** Share of the evidence that the learner had before the fix. Facts found afterwards can't have led to it. */
export function coverage(sc: Scenario, s: Session): number {
  const total = sc.evidence.reduce((n, e) => n + (e.w ?? 1), 0)
  return sc.evidence.filter((e) => seen(s, e.any, 'before')).reduce((n, e) => n + (e.w ?? 1), 0) / total
}

export function startSession(sc: Scenario, mode: Mode): Session {
  const world = baseWorld(sc.user)
  world.apps = structuredClone(sc.apps ?? {})
  patch(world, sc.world)
  const s: Session = {
    v: 1, scenarioId: sc.id, mode, world, obs: [], term: [], runs: 0, last: null, theories: [], hints: 0, priority: null, changes: [], violations: [], bounced: 0, reacted: [], isFixed: false, outcome: null, seconds: 0,
    chat: [{ from: 'user', text: sc.body }], log: [{ kind: 'system', text: `Ticket opened by ${employee(sc.user).name} via ${sc.channel.toLowerCase()}.` }],
  }
  return s
}

const words = (t: string): string[] => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((x) => x.length > 2 && !STOP.has(x)).map((x) => x.replace(/(ing|ed|es|s)$/, ''))
const STOP = new Set(['the', 'you', 'your', 'are', 'and', 'can', 'did', 'does', 'have', 'has', 'was', 'were', 'what', 'when', 'with', 'this', 'that', 'for', 'any', 'please', 'how', 'who', 'is', 'it', 'get', 'got', 'there'])

export interface AskOption { id: string; ask: string; kw: string }
export function questionsFor(sc: Scenario): AskOption[] {
  return [
    ...STANDARD_QUESTIONS.filter((q) => (q.id !== 'tried' || sc.answers.tried) && (q.id !== 'verify' || sc.answers.verify || true)).map((q) => ({ id: q.id, ask: q.ask, kw: q.kw })),
    ...(sc.questions ?? []).map((q) => ({ id: q.id, ask: q.ask, kw: q.kw ?? '' })),
  ]
}

/** True if the text asks for a password. Advice such as "never send me your password" is not a request, and neither is "did your password expire?". */
export const asksForPassword = (text: string): boolean => {
  if (/\b(never|don'?t|do not|not|without|won'?t|no need)\b[^.?!]{0,40}\b(tell|give|send|share|need|ask|want)\b/i.test(text)) return false
  return /\b(what('?s| is| was)|tell|give|send|share|need|may i have|can i (have|get)|let me have|i want)\b[^.?!]{0,30}\b(your|ur|the) (current |old |new |windows |login )?pass(word|code)\b\s*($|[?.!,]|so\b|to\b|please\b|and\b|for\b|now\b|here\b|by\b|over\b)/i.test(text)
}
/** Asking who someone is needs a clear request. A stray "check" or "number" in another question is not a check of identity. */
const ASKS_IDENTITY = /\b(identity|(employee|staff) (number|no|id)|call(ing)? you back|verify (you|who|it'?s you|that it)|who (are you|am i (speaking|talking)|you are))\b/i

/** Deterministic free-text matching: the best keyword overlap above a small threshold. */
export function matchQuestion(sc: Scenario, text: string): string | null {
  const t = new Set(words(text))
  if (/\b(working now|work now|test (it )?again|try (it )?again|is it (fixed|sorted|working))\b/i.test(text)) return 'confirm'
  let best: { id: string; score: number } | null = null
  for (const q of questionsFor(sc)) {
    const kw = new Set(words(q.kw)); const ask = new Set(words(q.ask))
    if (q.id === 'verify' && !ASKS_IDENTITY.test(text)) continue
    let score = 0
    for (const x of t) score += kw.has(x) ? 2 : ask.has(x) ? 1 : 0
    if (score >= 2 && (!best || score > best.score)) best = { id: q.id, score }
  }
  return best?.id ?? null
}

/** Advances the session by one learner step. Pure: the input session is never mutated. */
export function step(sc: Scenario, prev: Session, st: Step): Session {
  if (prev.outcome && st.k !== 'tick') return prev
  if (st.k === 'tick') return { ...prev, seconds: prev.seconds + st.s }
  const s: Session = structuredClone(prev)
  if (st.k === 'cmd' || st.k === 'act' || st.k === 'app') s.runs = (s.runs ?? 0) + 1
  const w = s.world
  const tags: string[] = []
  let impact: Impact = 0
  let actionId = ''
  const say = (from: Msg['from'], text: string) => s.chat.push({ from, text })
  const log = (kind: LogEntry['kind'], text: string) => s.log.push({ kind, text })
  const setLast = (text: string, ok: boolean) => { s.last = { text, ok } }

  switch (st.k) {
    case 'open': {
      const node = nodesFor(w, st.c, sc).find((n) => n.id === st.n)
      tags.push(`open:${st.c}/${st.n}`)
      if (s.last) s.last = null
      const label = node?.label ?? (st.n.startsWith('user-') ? w.ad.users[st.n.slice(5)]?.name : st.n)
      const text = `Opened ${label}`
      if (s.log.at(-1)?.text !== text) log('look', text)
      break
    }
    case 'cmd': {
      s.last = null
      const r = runCommand(w, st.line, sc.commands)
      if (r.clear) s.term = []
      else if (st.line.trim()) s.term.push({ cmd: st.line.slice(0, 400), out: r.out })
      if (s.term.length > 60) s.term.shift()
      tags.push(...r.obs); impact = r.impact; actionId = `cmd:${normalise(st.line)}`
      if (st.line.trim() && !r.clear) log(r.impact > 0 ? 'change' : 'look', `Ran ${st.line.trim().slice(0, 120)}`)
      break
    }
    case 'app': {
      const r = runApp(w, st.id)
      tags.push(`app:${st.id}:${r.ok ? 'ok' : 'fail'}`, `act:app:${st.id}`)
      setLast(r.text, r.ok); log('look', `Tested ${r.name}: ${r.ok ? 'works' : 'fails'}`)
      break
    }
    case 'act': {
      if (st.id.startsWith('app:')) return step(sc, prev, { k: 'app', id: st.id.slice(4) })
      actionId = `act:${st.id}`
      if (st.id.startsWith('x:')) {
        const c = sc.actions?.find((a) => a.id === st.id.slice(2))
        if (!c) break
        const blocked = c.needs !== undefined && !test(w, c.needs)
        const before = typeof c.say === 'string' ? c.say : c.say.find((x) => test(w, x.when))?.text ?? ''
        if (!blocked && c.set) patch(w, c.set)
        const text = fill(w, blocked ? c.blocked ?? 'That is not possible right now.' : before)
        impact = blocked ? 0 : c.impact ?? (c.set ? 1 : 0)
        tags.push(blocked ? `blocked:${st.id}` : actionId)
        setLast(text, !blocked); log(impact > 0 ? 'change' : 'look', text)
      } else {
        const r = runAction(w, st.id)
        impact = r.impact; tags.push(r.ok ? actionId : `failed:${st.id}`)
        setLast(r.text, r.ok); log(r.ok ? 'change' : 'fail', r.text)
      }
      break
    }
    case 'askText': {
      if (asksForPassword(st.text)) { say('tech', st.text.slice(0, 500)); say('user', SAY.askpw.reply); tags.push('say:askpw'); break }
      const id = matchQuestion(sc, st.text); const heard = { ...prev, chat: [...prev.chat, { from: 'tech' as const, text: st.text.slice(0, 500) }] }
      if (id) return step(sc, heard, id === 'confirm' ? { k: 'confirm' } : { k: 'ask', id: `~${id}` })
      say('tech', st.text.slice(0, 500)); say('user', 'Sorry, I\'m not sure how to answer that. Can you ask it another way?')
      break
    }
    case 'ask': {
      const quiet = st.id.startsWith('~'); const id = quiet ? st.id.slice(1) : st.id
      const std = STANDARD_QUESTIONS.find((q) => q.id === id); const own = sc.questions?.find((q) => q.id === id)
      if (!std && !own) break
      if (!quiet) say('tech', own?.ask ?? std?.ask ?? '')
      const reply = own ? (s.isFixed && own.after ? own.after : own.reply) : (sc.answers as Record<string, string | undefined>)[id] ?? std?.fallback ?? ''
      say('user', fill(w, reply).replace('{empNo}', employee(sc.user).empNo))
      tags.push(`ask:${id}`); log('ask', `Asked: ${own?.ask ?? std?.ask}`)
      break
    }
    case 'say': {
      const m = SAY[st.id]
      if (!m) break
      say('tech', m.text.replace('{first}', employee(sc.user).name.split(' ')[0])); say('user', m.reply); tags.push(`say:${st.id}`)
      break
    }
    case 'confirm': {
      if (s.chat.at(-1)?.from !== 'tech') say('tech', 'Please try it again now and tell me what you see.')
      say('user', s.isFixed ? sc.fixed : sc.notFixed)
      tags.push(`confirm:${s.isFixed ? 'yes' : 'no'}`); log(s.isFixed ? 'fix' : 'fail', s.isFixed ? 'User confirmed it is working' : 'User says it is still not working')
      break
    }
    case 'theory': {
      const c = sc.causes.find((x) => x.id === st.cause)
      if (!c) break
      s.theories.push({ cause: c.id, conf: st.conf, ok: Boolean(c.ok), coverage: coverage(sc, s) })
      log('theory', `Theory: ${c.label}`)
      break
    }
    case 'hint': if (s.hints < sc.hints.length) s.hints += 1; break
    case 'priority': s.priority = st.p; log('system', `Priority set to P${st.p}`); break
    case 'resolve': {
      if (!s.isFixed) {
        s.bounced += 1; say('system', 'The ticket was marked resolved, then reopened by the user.'); say('user', sc.notFixed); log('fail', 'Ticket reopened: the problem is still there'); break
      }
      if (sc.escalate?.mode === 'required') { s.bounced += 1; say('system', `Closed too early. ${sc.escalate.why}`); log('fail', 'This ticket still needs another team'); break }
      s.outcome = { type: 'resolved', note: st.note, cause: st.cause }
      log('fix', 'Ticket resolved'); break
    }
    case 'escalate': {
      const e = sc.escalate
      if (!e) { s.bounced += 1; say('system', `${st.team} returned the ticket: "This is within first-line scope. Please continue troubleshooting."`); log('fail', `${st.team} returned the ticket`); break }
      if (e.team !== st.team) { s.bounced += 1; say('system', `${st.team} returned the ticket: "This isn't ours. Please check who owns the failing part."`); log('fail', `${st.team} returned the ticket`); break }
      if (!test(w, e.when) || coverage(sc, s) < 0.5) { s.bounced += 1; say('system', `${st.team} returned the ticket: "We need more before we can act. What have you confirmed, and is the immediate risk contained?"`); log('fail', `${st.team} asked for more information`); break }
      s.outcome = { type: 'escalated', note: st.note, cause: st.cause, team: st.team }
      log('fix', `Escalated to ${st.team}`); break
    }
  }

  const isGood = (tag: string) => sc.good.some((g) => matches(tag, g))
  // Rules look at history before this step, so "unless" means "unless you did it first".
  for (const r of [...GLOBAL_RULES, ...(sc.rules ?? [])]) {
    if (!tags.some((t) => r.on.some((p) => matches(t, p)))) continue
    if (r.unless && seen(prev, r.unless)) continue
    if (!test(prev.world, r.when)) continue
    // A step can touch several things at once. A sensible part doesn't excuse a harmful one.
    if (!r.unless && (tags.filter((t) => r.on.some((p) => matches(t, p))).every(isGood) || tags.some((t) => t.startsWith('cmd:') && isGood(t)))) continue
    if (!s.violations.some((v) => v.why === r.why)) s.violations.push({ dim: r.dim, pts: r.pts, why: r.why })
  }

  const acts = tags.filter((t) => t.startsWith('act:'))
  if (impact > 0) s.changes.push({ id: actionId, impact, useful: isGood(actionId) || (acts.length > 1 ? acts.every(isGood) : tags.some(isGood)) })

  sc.react?.forEach((r, i) => {
    if (r.once !== false && s.reacted.includes(i)) return
    if (r.on && !tags.some((t) => r.on?.some((p) => matches(t, p)))) return
    if (!test(w, r.when)) return
    if (!s.reacted.includes(i)) s.reacted.push(i)
    if (r.set) patch(w, r.set)
    if (r.say) { const text = fill(w, r.say); s.last = { text: s.last ? `${s.last.text} ${text}` : text, ok: false }; log('system', text) }
  })

  const was = s.isFixed
  s.isFixed = test(w, sc.resolved)
  for (const tag of tags) s.obs.push({ tag, fixed: was && s.isFixed })
  if (s.obs.length > 600) s.obs.splice(0, s.obs.length - 600)
  return s
}

/** Parses the compact step notation used in scenario solutions. */
export function parseStep(sc: Scenario, text: string): Step {
  const [k, ...restA] = text.split(' '); const rest = restA.join(' ')
  switch (k) {
    case 'open': { const [c, n] = rest.split('/'); return { k: 'open', c: c as ConsoleId, n } }
    case 'cmd': return { k: 'cmd', line: rest }
    case 'act': return { k: 'act', id: rest }
    case 'app': return { k: 'app', id: rest }
    case 'ask': return { k: 'ask', id: rest }
    case 'say': return { k: 'say', id: rest }
    case 'confirm': return { k: 'confirm' }
    case 'theory': return { k: 'theory', cause: sc.causes.find((c) => c.ok)?.id ?? '', conf: 3 }
    default: throw new Error(`${sc.id}: cannot parse step "${text}"`)
  }
}
