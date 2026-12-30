import { useState } from 'react'
import { scenarioById, SCENARIOS } from '../../scenarios'
import { reviewCard, useApp } from '../../state/store'
import { currentMastery, dueCards, recommend, weakSpots } from '../../learning/progress'
import { SKILLS } from '../../content/skills'
import { articleFor } from '../../content/knowledge'
import type { SkillId } from '../../engine/types'
import { RecallQuestion } from '../workspace/Debrief'
import { ago, Meter, PageTitle } from '../bits'

export function Review() {
  const { progress: p, now } = useApp()
  const due = dueCards(p, now).filter((c) => scenarioById(c.id.slice(3)))
  const [card, setCard] = useState<{ id: string; seed: number } | null>(null); const [answer, setAnswer] = useState<number | null>(null); const [count, setCount] = useState(0)
  const current = card ?? (due[0] ? { id: due[0].id, seed: due[0].due } : null)
  const sc = current && scenarioById(current.id.slice(3))
  const right = sc ? answer === sc.recall.answer : false
  const rate = (q: 0 | 1 | 2 | 3) => { if (current) reviewCard(current.id, right, q); setCard(null); setAnswer(null); setCount(count + 1) }
  const wrong = weakSpots(p); const seen = Object.keys(p.cards).length
  const nextDue = Object.values(p.cards).map((c) => c.due).filter((d) => d > now).sort((a, b) => a - b)[0]
  const weak = (Object.keys(p.mastery) as SkillId[]).filter((k) => SKILLS[k]).map((k) => ({ k, m: currentMastery(p, k, now) })).filter((x) => x.m < 0.6).sort((a, b) => a.m - b.m).slice(0, 4)
  return (
    <div className="stack">
      <PageTitle lead="Questions come back just before you would forget them. Wrong answers return within minutes, right ones after days, then weeks.">Review</PageTitle>
      <section className="panel" aria-label="Review question">
        {sc && current ? <>
          <p className="muted">{due.length} due{count > 0 && `, ${count} answered`}</p>
          <RecallQuestion key={`${current.id}${current.seed}`} sc={sc} seed={current.seed} chosen={answer} onAnswer={(i) => { setCard(current); setAnswer(i) }} />
          {answer !== null && <div className="after"><p className="muted">From <a href={`#/ticket/${sc.id}`}>{sc.subject}</a></p>
            {right ? <><p id="felt">How did that feel?</p><div className="row" role="group" aria-labelledby="felt"><button className="btn" onClick={() => rate(1)}>Hard</button><button className="btn primary" onClick={() => rate(2)}>Good</button><button className="btn" onClick={() => rate(3)}>Easy</button></div></> : <button className="btn primary" onClick={() => rate(0)}>Next, and ask me again soon</button>}</div>}
        </> : <div className="empty"><h2>{seen ? 'Nothing is due' : 'No questions yet'}</h2><p>{seen ? `You're up to date${nextDue ? `. The next question is due ${new Date(nextDue).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}.` : 'Each ticket you close adds one question here.'}</p><a className="btn primary" href="#/">Take a ticket</a></div>}
      </section>
      <section><h2>Your next lessons</h2>
        {weak.length ? <ul className="lessons">{weak.map(({ k, m }) => { const a = articleFor(k); const t = recommend({ ...p, attempts: p.attempts }, SCENARIOS.filter((s) => s.skills.includes(k)), now, { count: 1 })[0]; return (
          <li key={k}><Meter label={SKILLS[k].label} value={m * 100} />{a && <p>First read <a href={`#/kb/${a.id}`}>{a.title}</a>{t && <>, then work <a href={`#/ticket/${t.scenario.id}`}>{t.scenario.subject}</a></>}.</p>}</li>) })}</ul>
          : <p className="muted">{p.attempts.length ? 'No weak skill right now. Take tickets from new areas to find some.' : 'Close a few tickets first. Your weakest skills then show up here, each with something to read and a ticket to work.'}</p>}
      </section>
      <section><h2>Theories that didn't hold</h2>
        {wrong.length ? <><p>Look for a pattern. Do you blame the same thing too often?</p><ul className="rows">{wrong.slice(0, 12).map((w, i) => { const s = scenarioById(w.scenarioId); return s && <li key={i}><span>"{w.cause}"</span><span className="muted">{ago(w.at, now)}, in <a href={`#/ticket/${s.id}`}>{s.subject}</a></span></li> })}</ul></> : <p className="muted">Wrong theories from your tickets are collected here, so you can learn from them.</p>}
      </section>
    </div>
  )
}
