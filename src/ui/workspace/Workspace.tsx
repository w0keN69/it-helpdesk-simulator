import { useEffect, useRef, useState } from 'react'
import { scenarioById } from '../../scenarios'
import type { Step } from '../../engine/session'
import { discardTicket, dispatch, openTicket, pauseShift, setDraft, setPage, ticketKey, tickShift, useApp } from '../../state/store'
import { go } from '../../state/route'
import { simClock } from '../../learning/shift'
import { employee } from '../../content/company'
import { MODE, PageTitle } from '../bits'
import { CaseFile } from './CaseFile'
import { Talk } from './Talk'
import { Tools } from './Tools'

type Zone = 'talk' | 'tools' | 'case'
const ZONES: { id: Zone; label: string }[] = [{ id: 'talk', label: 'User' }, { id: 'tools', label: 'Tools' }, { id: 'case', label: 'Case file' }]

/** Runs the shift clock while a shift page is open and visible. */
export function useShiftClock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    let last = Date.now()
    const t = setInterval(() => { const n = Date.now(); if (document.visibilityState === 'visible') tickShift(Math.min(5, (n - last) / 1000)); last = n }, 1000)
    return () => clearInterval(t)
  }, [active])
}

export function Workspace({ id, inShift = false }: { id: string; inShift?: boolean }) {
  const sc = scenarioById(id); const key = ticketKey(id, inShift); const { work } = useApp()
  const t = work.tickets[key]; const shift = work.shift
  const [zone, setZone] = useState<Zone>('talk'); const title = useRef<HTMLHeadingElement>(null)
  const inThisShift = inShift && shift !== null && shift.tickets.some((x) => x.id === id)
  useShiftClock(inThisShift && !shift.ended)
  const done = t?.s.outcome !== null && t !== undefined
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [t === undefined]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (done) go(inShift ? `/shift/${id}/debrief` : `/ticket/${id}/debrief`) }, [done, id, inShift])
  useEffect(() => { if (inShift && shift?.ended && !done) go('/shift') }, [inShift, shift?.ended, done])
  useEffect(() => {
    if (!t || done) return
    const i = setInterval(() => { if (document.visibilityState === 'visible') dispatch(key, { k: 'tick', s: 10 }) }, 10_000)
    return () => clearInterval(i)
  }, [t === undefined, done, key]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!sc) return <div className="stack"><PageTitle lead="It may have been renamed in a newer version.">Ticket not found</PageTitle><p><a href="#/tickets">See all tickets</a></p></div>
  if (!t) return inShift ? <div className="stack"><PageTitle lead="Take tickets from the shift queue.">This ticket isn't open</PageTitle><p><a href="#/shift">Go to the shift</a></p></div> : <Start id={id} />

  const onStep = (st: Step) => dispatch(key, st)
  const news = { talk: t.s.chat.at(-1)?.from === 'user' && zone !== 'talk', tools: false, case: false }
  return (
    <div className="workspace">
      <header className="ticket-bar">
        <div><h1 ref={title} tabIndex={-1}>{sc.id}</h1><span className="muted">{MODE[t.s.mode]}, {employee(sc.user).name}</span></div>
        <div className="row">
          {inShift && shift && <><span className="clock" role="timer" aria-label="Shift time">{simClock(shift.elapsed)}</span><button className="btn small" onClick={() => pauseShift(!work.paused)}>{work.paused ? 'Continue' : 'Pause'}</button><a className="btn small" href="#/shift">Shift queue</a></>}
          {!inShift && <><button className="btn small" onClick={() => { if (window.confirm('Start this ticket again? Your work on it so far will be deleted.')) discardTicket(key) }}>Start again</button><a className="btn small" href="#/">Save and leave</a></>}
        </div>
      </header>
      <div className="zones" role="group" aria-label="Show">{ZONES.map((z) => <button key={z.id} aria-pressed={zone === z.id} onClick={() => setZone(z.id)}>{z.label}{news[z.id] && <span className="dot"><span className="sr"> new reply</span></span>}</button>)}</div>
      {inShift && work.paused ? <div className="stack paused"><h2>Shift paused</h2><p>The clock has stopped. Continue when you're ready.</p><button className="btn primary" onClick={() => pauseShift(false)}>Continue the shift</button></div> : (
        <div className="grid" data-zone={zone}>
          <div className="zone talk-zone"><Talk sc={sc} s={t.s} onStep={onStep} /></div>
          <div className="zone tools-zone"><Tools sc={sc} s={t.s} page={t.page} onPage={(p) => setPage(key, p)} onStep={onStep} /></div>
          <div className="zone case-zone"><CaseFile sc={sc} s={t.s} draft={t.draft} seed={t.at % 9973} onStep={onStep} onDraft={(d) => setDraft(key, d)} /></div>
        </div>
      )}
    </div>
  )
}

function Start({ id }: { id: string }) {
  const sc = scenarioById(id); const { progress } = useApp()
  if (!sc) return null
  const u = employee(sc.user); const before = progress.attempts.filter((a) => a.scenarioId === id)
  const suggestGuided = progress.attempts.filter((a) => a.total >= 70).length < 3
  return (
    <div className="stack start">
      <PageTitle lead={<>{sc.id}, from {u.name}, {u.title}</>}>{sc.subject}</PageTitle>
      <blockquote className="body">{sc.body}</blockquote>
      <div className="modes">
        <section><h2>Guided</h2><p>A coach tells you what kind of step comes next, and gives feedback on each theory.</p><button className={suggestGuided ? 'btn primary' : 'btn'} onClick={() => openTicket(id, 'guided')}>Start guided</button></section>
        <section><h2>Independent</h2><p>No coach. You ask in your own words, and find out in the debrief whether your theory was right.</p><button className={suggestGuided ? 'btn' : 'btn primary'} onClick={() => openTicket(id, 'practice')}>Start independent</button></section>
      </div>
      {before.length > 0 && <p className="muted">You have closed this ticket {before.length === 1 ? 'once' : `${before.length} times`}. Best score: {Math.max(...before.map((a) => a.total))}%.</p>}
    </div>
  )
}
