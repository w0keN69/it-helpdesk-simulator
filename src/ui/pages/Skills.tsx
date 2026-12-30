import { SCENARIOS } from '../../scenarios'
import { useApp } from '../../state/store'
import { currentMastery } from '../../learning/progress'
import { CATEGORIES, SKILLS } from '../../content/skills'
import { DIMS } from '../../engine/scoring'
import type { SkillId } from '../../engine/types'
import { Meter, PageTitle, Toned, UNDERSTANDING } from '../bits'

export function Skills() {
  const { progress: p, now } = useApp(); const recent = p.attempts.slice(-10)
  const avg = (f: (a: (typeof recent)[number]) => number) => (recent.length ? recent.reduce((n, a) => n + f(a), 0) / recent.length : 0)
  const count = (u: keyof typeof UNDERSTANDING) => p.attempts.filter((a) => a.understanding === u).length
  const ids = Object.keys(SKILLS) as SkillId[]
  return (
    <div className="stack">
      <PageTitle lead="Mastery rises when you find the cause with evidence. Guesses count for little, and skills fade slowly if you don't use them.">Skills</PageTitle>
      {p.attempts.length > 0 ? <div className="two">
        <section className="panel"><h2>How you work</h2><p className="muted">Average of your last {recent.length} {recent.length === 1 ? 'ticket' : 'tickets'}. The line marks 80%, a good target.</p>{DIMS.map((d) => <Meter key={d.id} label={d.label} value={avg((a) => a.dims[d.id])} target={80} />)}</section>
        <section className="panel"><h2>Knowing or guessing</h2><dl className="props">{(['solid', 'partial', 'lucky'] as const).map((u) => <div key={u}><dt><Toned tone={UNDERSTANDING[u].tone}>{UNDERSTANDING[u].label}</Toned></dt><dd>{count(u)} {count(u) === 1 ? 'ticket' : 'tickets'}. <span className="muted">{UNDERSTANDING[u].about}</span></dd></div>)}</dl></section>
      </div> : <p className="panel">Close your first ticket to see your skills here. <a href="#/">Take a ticket</a></p>}
      {CATEGORIES.map((c) => <section key={c.id} className="skill-group"><h2>{c.label}</h2>
        {ids.filter((k) => SKILLS[k].cat === c.id).map((k) => { const n = p.mastery[k]?.n ?? 0; const all = SCENARIOS.filter((s) => s.skills.includes(k)).length; return <Meter key={k} label={SKILLS[k].label} value={currentMastery(p, k, now) * 100} text={n ? undefined : 'New'} hint={`${n} ${n === 1 ? 'attempt' : 'attempts'}, ${all} ${all === 1 ? 'ticket' : 'tickets'} available`} /> })}</section>)}
    </div>
  )
}
