import { useMemo, useState } from 'react'
import { SCENARIOS, scenarioById } from '../../scenarios'
import { INTERVIEW } from '../../content/interview'
import { solidAttempts } from '../../content/roadmap'
import { rateInterview, useApp } from '../../state/store'
import { hash, shuffle } from '../../learning/shift'
import { PageTitle, Toned, useFocusOn } from '../bits'
import type { Tone } from '../../engine/types'

interface Item { id: string; topic: string; q: string; a: string; tips: string[] }
const TOPICS: [string, string][] = [['', 'All topics'], ['about-you', 'About you'], ['service', 'Service desk'], ['windows', 'Windows'], ['networking', 'Networking'], ['m365', 'Microsoft 365'], ['identity', 'Accounts and access'], ['azure', 'Azure'], ['security', 'Security'], ['hardware', 'Hardware']]
const BANK: Item[] = [...INTERVIEW, ...SCENARIOS.map((s) => ({ id: s.id, topic: s.category, q: s.interview.q, a: s.interview.a, tips: ['Clear order', 'Says how you would confirm it', 'Mentions the user'] }))]
const RATE: { v: number; label: string; tone: Tone }[] = [{ v: 1, label: 'Weak', tone: 'bad' }, { v: 2, label: 'Good', tone: 'ok' }, { v: 3, label: 'Strong', tone: 'ok' }]

export function Interview() {
  const { progress: p } = useApp(); const [topic, setTopic] = useState(''); const [n, setN] = useState(0); const [text, setText] = useState(''); const [shown, setShown] = useState(false)
  // The order is fixed while you practise, so rating an answer doesn't move the next question.
  const list = useMemo(() => { const r = (i: Item) => p.interview[i.id]?.rating ?? 0; return shuffle(BANK.filter((i) => !topic || i.topic === topic), hash(topic) + Object.keys(p.interview).length).sort((a, b) => r(a) - r(b)) }, [topic]) // eslint-disable-line react-hooks/exhaustive-deps
  const item = list[n % list.length]; const rated = Object.values(p.interview).filter((r) => r.rating > 0)
  const next = () => { setN(n + 1); setText(''); setShown(false) }
  const answer = useFocusOn<HTMLHeadingElement>(shown); const question = useFocusOn<HTMLHeadingElement>(n)
  const solid = solidAttempts(p).map((a) => scenarioById(a.scenarioId)).filter((s) => s !== undefined).slice(-6).reverse()
  return (
    <div className="stack">
      <PageTitle lead="Answer out loud first, as you would in the room. Then compare.">Interview preparation</PageTitle>
      <div className="filters"><label>Topic<select value={topic} onChange={(e) => { setTopic(e.target.value); setN(0); setText(''); setShown(false) }}>{TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><p className="muted">{rated.length} of {BANK.length} answered, {rated.filter((r) => r.rating >= 2).length} rated good or strong</p></div>
      <section className="panel interview" aria-label="Interview question"><h2 ref={question} tabIndex={-1}>{item.q}</h2>
        <label>Your answer<span className="hint">Notes are enough. They aren't saved.</span><textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} /></label>
        {!shown ? <div className="row"><button className="btn primary" onClick={() => setShown(true)}>Compare with a model answer</button><button className="btn" onClick={next}>Skip</button></div> : <>
          <h3 ref={answer} tabIndex={-1}>Model answer</h3><p>{item.a}</p><h3>Did your answer have these?</h3><ul>{item.tips.map((t) => <li key={t}>{t}</li>)}</ul>
          <p id="rate">Rate your answer</p><div className="row" role="group" aria-labelledby="rate">{RATE.map((r) => <button key={r.v} className="btn" onClick={() => { rateInterview(item.id, r.v); next() }}>{r.label}</button>)}</div></>}
        {p.interview[item.id]?.rating > 0 && !shown && <p className="muted">Last time: <Toned tone={RATE[p.interview[item.id].rating - 1].tone}>{RATE[p.interview[item.id].rating - 1].label}</Toned></p>}
      </section>
      <section><h2>Examples you can use</h2>
        <p>You can describe practice tickets in an interview, as long as you say that they were simulated. "In a help desk simulator I practise with, a user reported..." is honest, and still shows how you think.</p>
        {solid.length ? <ul className="rows">{solid.map((s) => <li key={s.id}><a href={`#/ticket/${s.id}/debrief`}>{s.title}</a><span className="muted">{s.note.cause}</span></li>)}</ul> : <p className="muted">Tickets that you close with 70% or more, and not by guessing, are listed here.</p>}
      </section>
    </div>
  )
}
