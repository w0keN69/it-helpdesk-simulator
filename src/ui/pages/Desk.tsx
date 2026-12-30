import { SCENARIOS, scenarioById } from '../../scenarios'
import { useApp } from '../../state/store'
import { currentMastery, dueCards, recommend, streak, todayCount } from '../../learning/progress'
import { SKILLS } from '../../content/skills'
import { articleFor } from '../../content/knowledge'
import { roadmap } from '../../content/roadmap'
import { employee } from '../../content/company'
import type { SkillId } from '../../engine/types'
import { ago, Meter, MODE, PageTitle, Toned, UNDERSTANDING } from '../bits'

export function Desk() {
  const { progress: p, work, now } = useApp()
  const open = Object.entries(work.tickets).filter(([k, t]) => !k.startsWith('shift:') && !(t.s.outcome && t.recall !== null)).sort((a, b) => b[1].touched - a[1].touched)
  const openIds = new Set(open.map(([k]) => k))
  const [first, ...queue] = recommend(p, SCENARIOS.filter((s) => !openIds.has(s.id)), now, { count: 6 })
  const done = todayCount(p, now); const target = p.settings.dailyTarget; const due = dueCards(p, now).length; const days = streak(p, now)
  const isNew = p.attempts.length === 0
  const weak = (Object.keys(p.mastery) as SkillId[]).filter((k) => SKILLS[k]).map((k) => ({ k, m: currentMastery(p, k, now) })).sort((a, b) => a.m - b.m).slice(0, 3)
  const stage = roadmap(p, SCENARIOS).find((x) => !x.done)
  return (
    <div className="stack">
      <PageTitle lead={isNew ? 'You are on the service desk of a fictional freight company. Read the ticket, question the user, look at their systems, fix the cause and write it up.' : 'Kopjeview Logistics, IT support'}>{isNew ? 'Your first shift starts here' : 'Service desk'}</PageTitle>
      <div className="desk">
        <div className="desk-main">
          {first && <article className="waybill">
            <header><span>{first.scenario.id}</span><span>{first.scenario.channel}</span><span>Level {first.scenario.difficulty} of 5</span></header>
            <h2>{first.scenario.subject}</h2>
            <p className="from">{employee(first.scenario.user).name}, {employee(first.scenario.user).title}</p>
            <blockquote>{first.scenario.body}</blockquote>
            <footer><a className="btn primary" href={`#/ticket/${first.scenario.id}`}>Take this ticket</a><span className="muted">{isNew ? 'Start guided. A coach walks through the steps with you' : first.why}.</span></footer>
          </article>}
          {open.length > 0 && <section><h2>In progress</h2><ul className="rows">{open.map(([k, t]) => { const sc = scenarioById(t.s.scenarioId); return sc && <li key={k}><a href={t.s.outcome ? `#/ticket/${k}/debrief` : `#/ticket/${k}`}>{sc.subject}</a><span className="muted">{sc.id}, {MODE[t.s.mode].toLowerCase()}, {t.s.outcome ? 'waiting for your answer' : `last opened ${ago(t.touched, now)}`}</span></li> })}</ul></section>}
          <section><h2>Queue</h2>
            <ul className="rows">{queue.map(({ scenario: s, why }) => <li key={s.id}><a href={`#/ticket/${s.id}`}>{s.subject}</a><span className="muted">{employee(s.user).name}, {employee(s.user).dept}. {why}.</span></li>)}</ul>
            <p><a href="#/tickets">See all {SCENARIOS.length} tickets</a></p>
          </section>
          {p.attempts.length > 0 && <section><h2>Closed recently</h2>
            <ul className="rows">{p.attempts.slice(-5).reverse().map((a) => { const sc = scenarioById(a.scenarioId); return sc && <li key={a.at} className="split"><span><a href={`#/ticket/${sc.id}/debrief`}>{sc.subject}</a><span className="muted">{ago(a.at, now)}, {MODE[a.mode].toLowerCase()}</span></span><span><b>{a.total}%</b> <Toned tone={UNDERSTANDING[a.understanding].tone}>{UNDERSTANDING[a.understanding].label}</Toned></span></li> })}</ul>
          </section>}
        </div>
        <aside className="desk-side">
          <section><h2>Today</h2>
            <Meter label="Tickets closed" value={(done / target) * 100} text={`${done} of ${target}`} />
            <p>{days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} in a row.` : 'Close a ticket or answer a review question to start a streak.'}</p>
            {due > 0 && <p><a className="btn" href="#/review">Answer {due} review {due === 1 ? 'question' : 'questions'}</a></p>}
          </section>
          {weak.length > 0 && <section><h2>Work on these</h2>
            {weak.map(({ k, m }) => { const a = articleFor(k); return <Meter key={k} label={SKILLS[k].label} value={m * 100} hint={a && <a href={`#/kb/${a.id}`}>Read: {a.title}</a>} /> })}
          </section>}
          {stage && <section><h2>Your stage</h2><p><b>{stage.stage.label}.</b> {stage.stage.goal}</p><Meter label="Stage progress" value={stage.share * 100} /><p><a href="#/roadmap">See what this stage needs</a></p></section>}
        </aside>
      </div>
    </div>
  )
}
