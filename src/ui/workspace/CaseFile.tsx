import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { Impact, Priority, Scenario, Team } from '../../engine/types'
import type { Session, Step } from '../../engine/session'
import { coach, STEPS, type StepId } from '../../engine/coach'
import { IMPACT, priorityFor, SLA, URGENCY } from '../../engine/sla'
import type { Draft } from '../../state/store'
import { hash, shuffle } from '../../learning/shift'
import { Prio, useFocusOn } from '../bits'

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
  const left = sc.hints.length - s.hints; const newest = useFocusOn<HTMLLIElement>(s.hints)
  return (
    <div className="hints">
      {s.hints > 0 && <ol>{sc.hints.slice(0, s.hints).map((h, i) => <li key={h} ref={i === s.hints - 1 ? newest : undefined} tabIndex={-1}>{h}</li>)}</ol>}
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
  const [cause, setCause] = useState(''); const [conf, setConf] = useState<1 | 2 | 3>(2); const [missing, setMissing] = useState(false)
  const tried = new Set(s.theories.map((t) => t.cause)); const box = useRef<HTMLSelectElement>(null); const off = s.outcome !== null
  const name = (id: string) => causes.find((x) => x.id === id); const verdict = (t: Session['theories'][number]) => (t.ok ? 'This fits the facts. Now prove it.' : name(t.cause)?.why); const last = s.theories.at(-1)
  return (
    <div className="theory">
      {s.theories.length > 0 && <ul>{s.theories.map((t, i) => <li key={i}><b>{name(t.cause)?.label}</b> <span className="muted">({CONF[t.conf - 1].label.toLowerCase()})</span>{guided && <p>{verdict(t)}</p>}</li>)}</ul>}
      {!guided && s.theories.length > 0 && <p className="muted">Recorded. Test it: nobody tells you on a real desk either.</p>}
      <p className="sr" role="status">{last && `Theory ${s.theories.length} recorded. ${guided ? verdict(last) : ''}`}</p>
      <form onSubmit={(e) => { e.preventDefault(); setMissing(!cause); if (cause) { onStep({ k: 'theory', cause, conf }); setCause('') } else box.current?.focus() }}>
        <Field id="theory" label="Most likely cause" error={missing && !cause && 'Choose a cause first.'}>{(a) => <select ref={box} {...a} value={cause} disabled={off} onChange={(e) => setCause(e.target.value)}><option value="">Choose a cause…</option>{causes.map((c) => <option key={c.id} value={c.id} disabled={tried.has(c.id)}>{c.label}</option>)}</select>}</Field>
        <fieldset><legend>How sure are you?</legend><div className="seg">{CONF.map((x) => <label key={x.v}><input type="radio" name="conf" checked={conf === x.v} onChange={() => setConf(x.v)} /><span>{x.label}</span></label>)}</div></fieldset>
        <button className="btn small primary" type="submit" disabled={off}>Record theory</button>
      </form>
    </div>
  )
}

/** A labelled control with its hint and its own error, both tied to the control for screen readers. */
function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string | false; children: (a: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode }) {
  const by = [hint && `h-${id}`, error && `e-${id}`].filter(Boolean).join(' ')
  return <div className="fieldrow"><label htmlFor={`f-${id}`}>{label}</label>{hint && <span className="hint" id={`h-${id}`}>{hint}</span>}
    {children({ id: `f-${id}`, 'aria-describedby': by || undefined, 'aria-invalid': error ? true : undefined })}
    {error && <span className="error" id={`e-${id}`}>{error}</span>}</div>
}

const NOTE: { k: 'symptom' | 'cause' | 'action' | 'verify'; label: string; hint: string; error: string }[] = [
  { k: 'symptom', label: 'Symptom', hint: 'What the user saw, with the device or exact message', error: 'Describe what the user saw.' },
  { k: 'cause', label: 'Root cause', hint: 'What was wrong, and how you know', error: 'Say what was wrong.' },
  { k: 'action', label: 'Action taken', hint: 'What you changed, or what you did before you handed over', error: 'Say what you did.' },
  { k: 'verify', label: 'Verification', hint: 'Which test passed, and who confirmed', error: 'Say how you checked it.' },
]

function CloseForm({ s, causes, draft, onStep, onDraft }: { s: Session; causes: Scenario['causes']; draft: Draft; onStep: (st: Step) => void; onDraft: (d: Partial<Draft>) => void }) {
  const [asked, setAsked] = useState<'' | 'resolve' | 'escalate'>(''); const form = useRef<HTMLDivElement>(null)
  const p: Priority | null = draft.impact && draft.urgency ? priorityFor(draft.impact, draft.urgency) : null
  const pick = (d: Partial<Draft>) => { const n = { ...draft, ...d }; onDraft(d); if (n.impact && n.urgency) onStep({ k: 'priority', p: priorityFor(n.impact, n.urgency) }) }
  const note = { symptom: draft.symptom, cause: draft.cause, action: draft.action, verify: draft.verify }
  // Every field is required. Errors appear after the first attempt to close, and go away one by one.
  const missing = (how: typeof asked): string[] => [...(draft.impact ? [] : ['impact']), ...(draft.urgency ? [] : ['urgency']), ...NOTE.filter((f) => !note[f.k].trim()).map((f) => f.k), ...(draft.root ? [] : ['root']), ...(how === 'escalate' && !draft.team ? ['team'] : [])]
  const open = asked ? missing(asked) : []; const err = (k: string, text: string) => open.includes(k) && text
  const close = (how: 'resolve' | 'escalate') => {
    const first = missing(how)[0]; setAsked(how)
    if (first) form.current?.querySelector<HTMLElement>(`#f-${first}`)?.focus()
    else if (how === 'resolve') onStep({ k: 'resolve', note, cause: draft.root })
    else if (draft.team) onStep({ k: 'escalate', team: draft.team, note, cause: draft.root })
  }
  const off = s.outcome !== null
  return (
    <div className="close" ref={form}>
      <p className="muted">All fields are required.</p>
      <Field id="impact" label="Impact" error={err('impact', 'Choose how many people are affected.')}>{(a) => <select {...a} value={draft.impact} disabled={off} onChange={(e) => pick({ impact: Number(e.target.value) as Draft['impact'] })}><option value={0}>Choose…</option>{([1, 2, 3] as Exclude<Impact, 0>[]).map((i) => <option key={i} value={i}>{IMPACT[i]}</option>)}</select>}</Field>
      <Field id="urgency" label="Urgency" error={err('urgency', 'Choose how soon it is needed.')}>{(a) => <select {...a} value={draft.urgency} disabled={off} onChange={(e) => pick({ urgency: Number(e.target.value) as Draft['urgency'] })}><option value={0}>Choose…</option>{([1, 2, 3] as Exclude<Impact, 0>[]).map((i) => <option key={i} value={i}>{URGENCY[i]}</option>)}</select>}</Field>
      <p className="muted" role="status">{p ? <>Priority: <Prio p={p} />, resolve within {SLA[p].resolveMin / 60} hours</> : 'Priority follows from impact and urgency.'}</p>
      {NOTE.map((f) => <Field key={f.k} id={f.k} label={f.label} hint={f.hint} error={err(f.k, f.error)}>{(a) => <textarea {...a} rows={2} maxLength={600} value={draft[f.k]} disabled={off} onChange={(e) => onDraft({ [f.k]: e.target.value })} />}</Field>)}
      <Field id="root" label="Cause from the list" hint="The entry that matches your root cause" error={err('root', 'Choose the entry that fits best.')}>{(a) => <select {...a} value={draft.root} disabled={off} onChange={(e) => onDraft({ root: e.target.value })}><option value="">Choose…</option>{causes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>}</Field>
      <p className="error" role="alert">{open.length > 0 && `The ticket is still open. ${open.length} ${open.length === 1 ? 'field needs' : 'fields need'} an answer.`}</p>
      <button className="btn primary wide" disabled={off} onClick={() => close('resolve')}>Resolve ticket</button>
      <details><summary>Hand over to another team</summary>
        <Field id="team" label="Team" error={err('team', 'Choose who takes over.')}>{(a) => <select {...a} value={draft.team} disabled={off} onChange={(e) => onDraft({ team: e.target.value as Team })}><option value="">Choose…</option>{TEAMS.map((t) => <option key={t}>{t}</option>)}</select>}</Field>
        <button className="btn wide" disabled={off} onClick={() => close('escalate')}>Escalate ticket</button>
      </details>
    </div>
  )
}
