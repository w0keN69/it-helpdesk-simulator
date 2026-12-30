import { useMemo, useState, type ReactNode } from 'react'
import type { Impact, Priority, Scenario, Team } from '../../engine/types'
import type { Session, Step } from '../../engine/session'
import { coach, STEPS, type StepId } from '../../engine/coach'
import { IMPACT, priorityFor, SLA, URGENCY } from '../../engine/sla'
import type { Draft } from '../../state/store'
import { hash, shuffle } from '../../learning/shift'
import { Prio } from '../bits'

export const TEAMS: Team[] = ['Desktop Engineering', 'Network Team', 'Security Team', 'Cloud Team', 'Server Team', 'Hardware Vendor']
const CONF = [{ v: 1, label: 'Guess' }, { v: 2, label: 'Likely' }, { v: 3, label: 'Certain' }] as const

/** The case file: one line through the seven steps, filled in by what the learner does. */
export function CaseFile({ sc, s, draft, seed, onStep, onDraft }: { sc: Scenario; s: Session; draft: Draft; seed: number; onStep: (st: Step) => void; onDraft: (d: Partial<Draft>) => void }) {
  const c = coach(sc, s); const guided = s.mode === 'guided'
  // Answer order differs per attempt, so position carries no information.
  const causes = useMemo(() => shuffle(sc.causes, hash(sc.id) + seed), [sc, seed])
  const body: Record<StepId, ReactNode> = {
    identify: null,
    gather: <Log s={s} />,
    theory: <Theory causes={causes} s={s} guided={guided} onStep={onStep} />,
    test: null,
    fix: s.changes.length > 0 ? <p className="muted">{s.changes.length} {s.changes.length === 1 ? 'change' : 'changes'} made</p> : null,
    verify: null,
    document: <CloseForm s={s} causes={causes} draft={draft} onStep={onStep} onDraft={onDraft} />,
  }
  return (
    <section className="case" aria-label="Case file">
      <h2>Case file</h2>
      {guided && <div className="coach" role="status"><b>Coach</b><p>{c.tip}</p></div>}
      {s.mode !== 'shift' && <Hints sc={sc} s={s} onStep={onStep} />}
      <ol className="line">{STEPS.map((x) => (
        <li key={x.id} className={c.done[x.id] ? 'done' : c.now === x.id ? 'now' : ''} aria-current={c.now === x.id ? 'step' : undefined}>
          <h3>{x.label}{c.done[x.id] && <span className="sr"> (done)</span>}</h3><p className="about">{x.about}</p>{body[x.id]}
        </li>
      ))}</ol>
    </section>
  )
}

function Hints({ sc, s, onStep }: { sc: Scenario; s: Session; onStep: (st: Step) => void }) {
  const left = sc.hints.length - s.hints
  return (
    <div className="hints">
      {s.hints > 0 && <ol>{sc.hints.slice(0, s.hints).map((h) => <li key={h}>{h}</li>)}</ol>}
      {left > 0 && <button className="btn small" disabled={s.outcome !== null} onClick={() => onStep({ k: 'hint' })}>{s.hints ? 'Show another hint' : 'Show a hint'}<span className="muted"> (−6 efficiency, {left} left)</span></button>}
    </div>
  )
}

function Log({ s }: { s: Session }) {
  const log = s.log.filter((l) => l.kind !== 'system' || l.text.length > 0)
  return (
    <details className="log"><summary>Activity log ({log.length})</summary>
      <ol>{log.slice(-40).reverse().map((l, i) => <li key={log.length - i} className={l.kind}>{l.text}</li>)}</ol>
    </details>
  )
}

function Theory({ causes, s, guided, onStep }: { causes: Scenario['causes']; s: Session; guided: boolean; onStep: (st: Step) => void }) {
  const [cause, setCause] = useState(''); const [conf, setConf] = useState<1 | 2 | 3>(2)
  const tried = new Set(s.theories.map((t) => t.cause))
  return (
    <div className="theory">
      {s.theories.length > 0 && <ul>{s.theories.map((t, i) => { const c = causes.find((x) => x.id === t.cause); return <li key={i}><b>{c?.label}</b> <span className="muted">({CONF[t.conf - 1].label.toLowerCase()})</span>{guided && <p>{t.ok ? 'This fits the facts. Now prove it.' : c?.why}</p>}</li> })}</ul>}
      {!guided && s.theories.length > 0 && <p className="muted">Recorded. Test it: nobody tells you on a real desk either.</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (cause) { onStep({ k: 'theory', cause, conf }); setCause('') } }}>
        <label>Most likely cause<select value={cause} disabled={s.outcome !== null} onChange={(e) => setCause(e.target.value)}><option value="">Choose a cause…</option>{causes.map((c) => <option key={c.id} value={c.id} disabled={tried.has(c.id)}>{c.label}</option>)}</select></label>
        <fieldset><legend>How sure are you?</legend><div className="seg">{CONF.map((x) => <label key={x.v}><input type="radio" name="conf" checked={conf === x.v} onChange={() => setConf(x.v)} /><span>{x.label}</span></label>)}</div></fieldset>
        <button className="btn small primary" type="submit" disabled={!cause || s.outcome !== null}>Record theory</button>
      </form>
    </div>
  )
}

const FIELDS: { k: 'symptom' | 'cause' | 'action' | 'verify'; label: string; hint: string }[] = [
  { k: 'symptom', label: 'Symptom', hint: 'What the user saw, with the device or exact message' },
  { k: 'cause', label: 'Root cause', hint: 'What was wrong, and how you know' },
  { k: 'action', label: 'Action taken', hint: 'What you changed, or what you did before you handed over' },
  { k: 'verify', label: 'Verification', hint: 'Which test passed, and who confirmed' },
]

function CloseForm({ s, causes, draft, onStep, onDraft }: { s: Session; causes: Scenario['causes']; draft: Draft; onStep: (st: Step) => void; onDraft: (d: Partial<Draft>) => void }) {
  const [err, setErr] = useState('')
  const p: Priority | null = draft.impact && draft.urgency ? priorityFor(draft.impact, draft.urgency) : null
  const pick = (d: Partial<Draft>) => { const n = { ...draft, ...d }; onDraft(d); if (n.impact && n.urgency) onStep({ k: 'priority', p: priorityFor(n.impact, n.urgency) }) }
  const note = { symptom: draft.symptom, cause: draft.cause, action: draft.action, verify: draft.verify }
  const check = (escalate: boolean): boolean => {
    const missing = [...(p ? [] : ['impact and urgency']), ...FIELDS.filter((f) => !note[f.k].trim()).map((f) => f.label.toLowerCase()), ...(draft.root ? [] : ['root cause from the list']), ...(escalate && !draft.team ? ['team'] : [])]
    setErr(missing.length ? `Still needed: ${missing.join(', ')}.` : '')
    return !missing.length
  }
  const off = s.outcome !== null
  return (
    <div className="close">
      <div className="pair">
        <label>Impact<select value={draft.impact} disabled={off} onChange={(e) => pick({ impact: Number(e.target.value) as Draft['impact'] })}><option value={0}>Choose…</option>{([1, 2, 3] as Exclude<Impact, 0>[]).map((i) => <option key={i} value={i}>{IMPACT[i]}</option>)}</select></label>
        <label>Urgency<select value={draft.urgency} disabled={off} onChange={(e) => pick({ urgency: Number(e.target.value) as Draft['urgency'] })}><option value={0}>Choose…</option>{([1, 2, 3] as Exclude<Impact, 0>[]).map((i) => <option key={i} value={i}>{URGENCY[i]}</option>)}</select></label>
      </div>
      <p className="muted" role="status">{p ? <>Priority: <Prio p={p} />, resolve within {SLA[p].resolveMin / 60} hours</> : 'Priority follows from impact and urgency.'}</p>
      {FIELDS.map((f) => <label key={f.k}>{f.label}<span className="hint" id={`h-${f.k}`}>{f.hint}</span><textarea rows={2} maxLength={600} value={draft[f.k]} disabled={off} aria-describedby={`h-${f.k}`} onChange={(e) => onDraft({ [f.k]: e.target.value })} /></label>)}
      <label>Root cause category<select value={draft.root} disabled={off} onChange={(e) => onDraft({ root: e.target.value })}><option value="">Choose…</option>{causes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn primary wide" disabled={off} onClick={() => { if (check(false)) onStep({ k: 'resolve', note, cause: draft.root }) }}>Resolve ticket</button>
      <details><summary>Hand over to another team</summary>
        <label>Team<select value={draft.team} disabled={off} onChange={(e) => onDraft({ team: e.target.value as Team })}><option value="">Choose…</option>{TEAMS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <button className="btn wide" disabled={off} onClick={() => { if (check(true) && draft.team) onStep({ k: 'escalate', team: draft.team, note, cause: draft.root }) }}>Escalate ticket</button>
      </details>
    </div>
  )
}
