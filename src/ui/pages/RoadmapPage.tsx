import { SCENARIOS } from '../../scenarios'
import { useApp } from '../../state/store'
import { roadmap } from '../../content/roadmap'
import { recommend } from '../../learning/progress'
import { Meter, PageTitle, Toned } from '../bits'

export function RoadmapPage() {
  const { progress: p, now } = useApp(); const stages = roadmap(p, SCENARIOS); const at = stages.findIndex((s) => !s.done)
  return (
    <div className="stack">
      <PageTitle lead="Each stage is measured from tickets you closed with understanding, not from hours spent. The weeks are a suggestion, based on about an hour a day.">Roadmap to Tier 2</PageTitle>
      <ol className="line road">{stages.map(({ stage, checks, done }, i) => {
        const next = !done ? recommend(p, SCENARIOS.filter(stage.match), now, { count: 1 })[0] : undefined
        return (
          <li key={stage.id} className={done ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
            <h2>{stage.label}{done && <span className="sr"> (complete)</span>}</h2><p className="muted">{stage.weeks}</p><p>{stage.goal}</p>
            <div className="road-body">
              <section><h3>Requirements</h3>{checks.map((c) => <Meter key={c.label} label={c.label} value={(c.have / c.need) * 100} text={c.unit ? `${c.have}${c.unit}, needs ${c.need}${c.unit}` : `${c.have} of ${c.need}`} />)}{done && <p><Toned tone="ok">Stage complete</Toned></p>}</section>
              <section><h3>You will be able to</h3><ul>{stage.can.map((x) => <li key={x}>{x}</li>)}</ul></section>
              <section><h3>Outside the simulator</h3><ul>{stage.outside.map((x) => <li key={x}>{x}</li>)}</ul></section>
            </div>
            {i === at && next && <p><a className="btn primary" href={stage.id === 'ready' ? '#/shift' : `#/ticket/${next.scenario.id}`}>{stage.id === 'ready' ? 'Start a mock shift' : `Next: ${next.scenario.subject}`}</a></p>}
          </li>
        )
      })}</ol>
    </div>
  )
}
