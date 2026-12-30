import { useState } from 'react'
import { scenarioById } from '../../scenarios'
import { clearShift, endShift, openTicket, pauseShift, startShift, ticketKey, useApp } from '../../state/store'
import { go } from '../../state/route'
import { arrived, scoreShift, simClock, SPEED, targets, TICKETS, type Shift, type ShiftLength, type ShiftLevel } from '../../learning/shift'
import { SLA } from '../../engine/sla'
import { employee } from '../../content/company'
import { useShiftClock } from '../workspace/Workspace'
import { ago, Meter, PageTitle, Prio, Toned } from '../bits'

export function ShiftPage() {
  const { work } = useApp(); const s = work.shift
  if (!s) return <Setup />
  return s.ended ? <Report s={s} /> : <Queue s={s} />
}

function Setup() {
  const { progress, now } = useApp(); const [length, setLength] = useState<ShiftLength>(15); const [level, setLevel] = useState<ShiftLevel>('tier1')
  return (
    <div className="stack">
      <PageTitle lead="Tickets arrive while you work. Decide what comes first, keep people informed, and close what you can.">Mock shift</PageTitle>
      <form className="panel setup" onSubmit={(e) => { e.preventDefault(); startShift(length, level) }}>
        <fieldset><legend>Length</legend><div className="seg">{([15, 30, 45] as const).map((n) => <label key={n}><input type="radio" name="len" checked={length === n} onChange={() => setLength(n)} /><span>{n} minutes, {TICKETS[n]} tickets</span></label>)}</div></fieldset>
        <fieldset><legend>Tickets</legend><div className="seg"><label><input type="radio" name="lvl" checked={level === 'tier1'} onChange={() => setLevel('tier1')} /><span>Tier 1</span></label><label><input type="radio" name="lvl" checked={level === 'mixed'} onChange={() => setLevel('mixed')} /><span>Tier 1 and 2</span></label></div></fieldset>
        <button className="btn primary" type="submit">Start the shift</button>
      </form>
      <section className="panel"><h2>How it works</h2><ul>
        <li>The office clock runs {SPEED} times faster than yours, so a critical ticket must be picked up within {Math.round(targets(1).respond)} seconds.</li>
        <li>No coach, no hints, and no priority labels. Read the tickets and judge impact and urgency yourself.</li>
        <li>You can pause at any time. The clock also stops when you switch to another tab.</li>
        <li>Your result combines the quality of closed tickets (50%), time targets (25%) and the order you picked (25%).</li></ul></section>
      {progress.shifts.length > 0 && <section><h2>Past shifts</h2><ul className="rows">{progress.shifts.slice(-8).reverse().map((x) => <li key={x.at} className="split"><span>{x.length} minutes<span className="muted">{ago(x.at, now)}, {x.closed} of {x.total} closed, triage {x.triage}%</span></span><b>{x.score}%</b></li>)}</ul></section>}
    </div>
  )
}

function Queue({ s }: { s: Shift }) {
  const { work } = useApp(); useShiftClock(!work.paused)
  const list = arrived(s); const left = Math.max(0, Math.ceil((s.length * 60 - s.elapsed) / 60)); const coming = s.tickets.length - list.length
  const take = (id: string) => { openTicket(id, 'shift'); go(`/shift/${id}`) }
  return (
    <div className="stack">
      <PageTitle lead={`About ${left} ${left === 1 ? 'minute' : 'minutes'} left. ${coming > 0 ? 'More tickets are on the way.' : 'No more tickets will arrive.'}`} aside={<div className="row"><span className="clock" role="timer" aria-label="Shift time">{simClock(s.elapsed)}</span><button className="btn" onClick={() => pauseShift(!work.paused)}>{work.paused ? 'Continue' : 'Pause'}</button><button className="btn" onClick={() => { if (window.confirm('End the shift now? Open tickets count as handed over.')) endShift() }}>End shift</button></div>}>Shift queue</PageTitle>
      <p className="sr" role="status">{list.length} {list.length === 1 ? 'ticket has' : 'tickets have'} arrived</p>
      <ul className="shift-queue">{list.map((t) => {
        const sc = scenarioById(t.id); if (!sc) return null
        const open = work.tickets[ticketKey(t.id, true)]; const u = employee(sc.user); const p = open?.s.priority
        const waited = Math.floor(((s.elapsed - t.arrives) * SPEED) / 60); const state = t.closed !== undefined ? 'closed' : t.taken !== undefined ? 'open' : 'waiting'
        const due = p && t.closed === undefined ? Math.round(SLA[p].resolveMin - waited) : null
        return (
          <li key={t.id} className={state}>
            <div><h2>{sc.subject}</h2><p className="muted">{u.name}, {u.title}, {u.site}. Received {simClock(t.arrives)} by {sc.channel.toLowerCase()}.</p><blockquote>{sc.body}</blockquote></div>
            <div className="side">
              {state === 'closed' ? <p><Toned tone="ok">{t.escalated ? 'Escalated' : 'Resolved'} at {simClock(t.closed ?? 0)}</Toned></p> : state === 'open' ? <p>In progress {p && <Prio p={p} />}<br /><span className="muted">{due === null ? 'Set a priority to see the target' : due >= 0 ? `Target in ${due} min` : `${-due} min past the target`}</span></p> : <p>Waiting {waited} min</p>}
              {state === 'waiting' && <button className="btn primary" disabled={work.paused} onClick={() => take(t.id)}>Take ticket</button>}
              {state === 'open' && <a className="btn primary" href={`#/shift/${t.id}`}>Continue</a>}
              {state === 'closed' && open && open.recall === null && <a className="btn" href={`#/shift/${t.id}/debrief`}>Answer the check question</a>}
            </div>
          </li>
        )
      })}</ul>
    </div>
  )
}

function Report({ s }: { s: Shift }) {
  const { work } = useApp(); const r = scoreShift(s, scenarioById)
  const name = (id: string) => scenarioById(id)?.subject ?? id
  const mark = (x: 'met' | 'missed' | 'open') => x === 'open' ? <span className="muted">Handed over in time</span> : <Toned tone={x === 'met' ? 'ok' : 'bad'}>{x === 'met' ? 'Met' : 'Missed'}</Toned>
  return (
    <div className="stack">
      <PageTitle lead={`${s.length} minutes, ${r.closed} of ${r.total} tickets closed`}>Shift report</PageTitle>
      <section className="panel result-head"><div><p className="big">{r.score}%</p><p>{r.closed === 0 ? 'No ticket was closed, so quality counts as zero. Try a 15-minute shift, and finish one ticket completely.' : r.triage < 70 ? 'Read every waiting ticket before you take one.' : r.sla < 70 ? 'Your order was good. Send the first reply sooner, then dig in.' : r.quality < 75 ? 'You kept up well. Now slow down on evidence and notes.' : 'A solid shift. Try a longer one, or add tier 2 tickets.'}</p></div>
        <div className="meters"><Meter label="Quality of closed tickets" value={r.quality} /><Meter label="Time targets" value={r.sla} /><Meter label="Order of work" value={r.triage} /></div></section>
      {r.inversions.length > 0 && <section className="panel"><h2>Order of work</h2><ul>{r.inversions.map((i, n) => <li key={n}>You took "{name(i.took)}" while "{name(i.over)}" was waiting with a higher priority.</li>)}</ul></section>}
      <section className="narrowable"><h2>Tickets</h2>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div className="scroll" role="region" aria-label="Tickets in this shift" tabIndex={0}><table className="rowy"><thead><tr><th scope="col">Ticket</th><th scope="col">Expected priority</th><th scope="col">Pick-up</th><th scope="col">Resolution</th><th scope="col">Score</th></tr></thead>
          <tbody>{r.results.map((x) => { const t = work.tickets[ticketKey(x.ticket.id, true)]; return <tr key={x.ticket.id}><th scope="row">{t?.s.outcome ? <a href={`#/shift/${x.ticket.id}/debrief`}>{name(x.ticket.id)}</a> : <a href={`#/ticket/${x.ticket.id}`}>{name(x.ticket.id)}</a>}<br /><span className="muted">{scenarioById(x.ticket.id)?.priorityWhy}</span></th><td data-label="Expected priority"><Prio p={x.priority} /></td><td data-label="Pick-up">{mark(x.responded)}</td><td data-label="Resolution">{mark(x.resolved)}</td><td data-label="Score">{x.ticket.score !== undefined ? `${x.ticket.score}%` : 'Not closed'}</td></tr> })}</tbody></table></div>
        <p className="muted">Open a closed ticket to answer its check question and read the debrief. That is what counts toward your skills.</p></section>
      <div className="row"><button className="btn primary" onClick={clearShift}>Plan another shift</button><a className="btn" href="#/">Service desk</a></div>
    </div>
  )
}
