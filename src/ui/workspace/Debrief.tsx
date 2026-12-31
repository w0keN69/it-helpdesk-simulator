import { useMemo, useState } from 'react'
import { scenarioById, SCENARIOS } from '../../scenarios'
import type { Scenario } from '../../engine/types'
import { DIMS, type Score } from '../../engine/scoring'
import { walkthrough, type WalkStep } from '../../engine/walkthrough'
import { answerRecall, openTicket, ticketKey, ticketScore, useApp, type OpenTicket } from '../../state/store'
import { go } from '../../state/route'
import { hash, shuffle } from '../../learning/shift'
import { recommend } from '../../learning/progress'
import { articleFor } from '../../content/knowledge'
import { OBJECTIVES } from '../../content/resources'
import { Meter, PageTitle, Resources, Toned, UNDERSTANDING, useFocusOn } from '../bits'

export function RecallQuestion({ sc, seed, chosen, onAnswer }: { sc: Scenario; seed: number; chosen: number | null; onAnswer: (original: number) => void }) {
  const [pick, setPick] = useState<number | null>(null)
  const options = useMemo(() => shuffle(sc.recall.options.map((o, i) => ({ o, i })), hash(sc.id) ^ seed), [sc, seed])
  const done = chosen !== null; const result = useFocusOn<HTMLParagraphElement>(done); const [hint, setHint] = useState(false)
  return (
    <form className="recall" onSubmit={(e) => { e.preventDefault(); if (pick !== null) onAnswer(pick); else setHint(true) }}>
      <fieldset disabled={done}><legend>{sc.recall.q}</legend>
        {options.map(({ o, i }) => (
          <label key={i} className={done ? (i === sc.recall.answer ? 'right' : i === chosen ? 'wrong' : '') : ''}>
            <input type="radio" name={`recall-${sc.id}`} checked={(done ? chosen : pick) === i} onChange={() => setPick(i)} /><span>{o}{done && i === sc.recall.answer && <b> (correct answer)</b>}{done && i === chosen && i !== sc.recall.answer && <b> (your answer)</b>}</span>
          </label>
        ))}
      </fieldset>
      {!done && <>{hint && pick === null && <p className="error" role="alert">Choose an answer first.</p>}<button className="btn primary" type="submit">Check answer</button></>}
      {done && <p ref={result} tabIndex={-1}><Toned tone={chosen === sc.recall.answer ? 'ok' : 'bad'}>{chosen === sc.recall.answer ? 'Correct. ' : 'Not quite. '}{sc.recall.why}</Toned></p>}
    </form>
  )
}

export function Debrief({ id, inShift = false }: { id: string; inShift?: boolean }) {
  const { work } = useApp(); const sc = scenarioById(id); const key = ticketKey(id, inShift); const t = work.tickets[key]
  const back = inShift ? '#/shift' : `#/ticket/${id}`
  if (!sc || !t || !t.s.outcome) return <div className="stack"><PageTitle lead="Debriefs are kept for your most recent tickets. Close the ticket again to see a new one.">No debrief for this ticket</PageTitle><p><a href={sc ? back : '#/tickets'}>{inShift ? 'Go to the shift' : 'Open the ticket'}</a></p></div>
  const live = inShift && work.shift !== null && !work.shift.ended
  return (
    <div className="stack debrief">
      <PageTitle lead={sc.title}>{t.s.outcome.type === 'escalated' ? `Escalated to the ${t.s.outcome.team}` : 'Ticket resolved'}</PageTitle>
      {live && <p className="muted">The shift clock stops while you read this.</p>}
      <section className="panel"><h2>One question before your result</h2><RecallQuestion sc={sc} seed={t.at} chosen={t.recall} onAnswer={(i) => answerRecall(key, i)} /></section>
      {t.recall !== null && <Result sc={sc} t={t} live={live} inShift={inShift} />}
    </div>
  )
}

function Result({ sc, t, live, inShift }: { sc: Scenario; t: OpenTicket; live: boolean; inShift: boolean }) {
  const s = ticketScore(t)
  if (!s) return null
  const u = UNDERSTANDING[s.understanding]
  return <>
    <section className="panel result-head">
      <div><p className="big">{s.total}%</p><p><Toned tone={u.tone}><b>{u.label} understanding.</b> {u.about}</Toned></p></div>
      <div className="meters">{DIMS.map((d) => <Meter key={d.id} label={d.label} value={s.dims[d.id].score} />)}</div>
    </section>
    {live && <p><a className="btn primary" href="#/shift">Back to the shift queue</a></p>}
    {live ? <details className="panel"><summary>Read the full debrief now</summary><Full sc={sc} t={t} s={s} /></details> : <><Full sc={sc} t={t} s={s} /><Next sc={sc} inShift={inShift} /></>}
  </>
}

function Full({ sc, t, s }: { sc: Scenario; t: OpenTicket; s: Score }) {
  const wrong = t.s.theories.filter((x) => !x.ok).map((x) => sc.causes.find((c) => c.id === x.cause)).filter((x) => x !== undefined)
  const note = t.s.outcome?.note
  return <>
    <section className="panel"><h2>What happened</h2>
      <p><b>Root cause.</b> {sc.explain.root}</p><p><b>Why the fix works.</b> {sc.explain.why}</p><p><b>How to prevent it.</b> {sc.explain.prevent}</p><p><b>Tempting, but wrong.</b> {sc.explain.rejected}</p>
      {sc.now && <><h3>Why you will meet this now</h3><p>{sc.now.text}</p><Resources ids={[sc.now.source]} /></>}
      {wrong.length > 0 && <><h3>Your other theories</h3><ul>{wrong.map((c, i) => <li key={i}><b>{c.label}.</b> {c.why}</li>)}</ul></>}
    </section>
    <section className="panel"><h2>How your score was built</h2>
      {DIMS.map((d) => <details key={d.id} open={s.dims[d.id].score < 80 ? true : undefined}><summary>{d.label}: {s.dims[d.id].score}%</summary>
        <ul className="lines">{s.dims[d.id].lines.map((l, i) => { const lost = l.got < 0 || (l.of > 0 && l.got < l.of); return <li key={i}><Toned tone={lost ? (l.got > 0 ? 'warn' : 'bad') : 'ok'}>{l.text}</Toned>{l.of > 0 && l.of < 100 && <span className="muted"> {Math.round(l.got)} of {Math.round(l.of)}</span>}{l.got < 0 && <span className="muted"> {l.got}</span>}</li> })}</ul></details>)}
    </section>
    <section className="panel"><h2>Your note and a model note</h2>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="scroll" role="region" aria-label="Note comparison" tabIndex={0}><table><thead><tr><th scope="col">Part</th><th scope="col">Your note</th><th scope="col">Model note</th></tr></thead>
        <tbody>{([['Symptom', 'symptom'], ['Root cause', 'cause'], ['Action', 'action'], ['Verification', 'verify']] as const).map(([l, k]) => <tr key={k}><th scope="row">{l}</th><td>{note?.[k]}</td><td>{sc.note[k]}</td></tr>)}</tbody></table></div>
    </section>
    <section className="panel"><h2>One good way to work it</h2><Walk steps={walkthrough(sc, sc.solution)} />
      {sc.altSolutions?.map((a) => <details key={a.label}><summary>Another way: {a.label}</summary><Walk steps={walkthrough(sc, a.steps)} /></details>)}
    </section>
    <section className="panel"><h2>If they ask in an interview</h2><p><b>{sc.interview.q}</b></p><p>{sc.interview.a}</p></section>
    <section className="panel"><h2>Read more</h2><Resources ids={sc.resources} />
      <p className="muted">Exam areas: {sc.objectives.map((o) => OBJECTIVES[o]).join('; ')}</p></section>
  </>
}

const KIND: Record<WalkStep['kind'], string> = { talk: 'Talk', look: 'Look', do: 'Change', think: 'Think', test: 'Test' }
const Walk = ({ steps }: { steps: WalkStep[] }) => <ol className="walk">{steps.map((w, i) => <li key={i} className={w.kind}><span className="kind">{KIND[w.kind]}</span><span>{w.text}{w.code && <> <code>{w.code}</code></>}</span></li>)}</ol>

function Next({ sc, inShift }: { sc: Scenario; inShift: boolean }) {
  const { progress, now } = useApp()
  const next = recommend(progress, SCENARIOS.filter((x) => x.id !== sc.id), now, { count: 1 })[0]
  const article = articleFor(sc.skills[0])
  return (
    <section className="panel next"><h2>What next?</h2>
      {next && <p>Next ticket for you: <a href={`#/ticket/${next.scenario.id}`}>{next.scenario.subject}</a>. {next.why}.</p>}
      <div className="row">
        {inShift ? <a className="btn primary" href="#/shift">Back to the shift report</a> : next && <a className="btn primary" href={`#/ticket/${next.scenario.id}`}>Take the next ticket</a>}
        {!inShift && <button className="btn" onClick={() => { openTicket(sc.id, 'practice', true); go(`/ticket/${sc.id}`) }}>Try this one again independently</button>}
        {article && <a className="btn" href={`#/kb/${article.id}`}>Read: {article.title}</a>}
      </div>
    </section>
  )
}
