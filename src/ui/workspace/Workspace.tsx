import { useEffect, useRef, useState } from 'react'
import { scenarioById } from '../../scenarios'
import type { Step } from '../../engine/session'
import { discardTicket, dispatch, extendShift, openTicket, pauseShift, setDraft, setPage, ticketKey, tickShift, useApp } from '../../state/store'
import { go } from '../../state/route'
import { arrived, secondsLeft, simClock, type Shift } from '../../learning/shift'
import { TOO_SOON } from '../../learning/progress'
import { employee } from '../../content/company'
import { Confirm, focusHeading, MODE, PageTitle } from '../bits'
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

/** Time left in words, how many tickets wait, and announcements for people who can't see either. */
export function ShiftClock({ shift, paused }: { shift: Shift; paused: boolean }) {
  const left = secondsLeft(shift); const min = left === null ? null : Math.ceil(left / 60); const inQueue = arrived(shift)
  return <>
    <span className="clock" role="timer" aria-label="Office time">{simClock(shift.elapsed)}</span>
    <span className="muted">{min === null ? 'No time limit' : `${min} min left`}</span>
    <p className="sr" role="status">{inQueue.length} {inQueue.length === 1 ? 'ticket has' : 'tickets have'} arrived</p>
    <p className="sr" role="status">{min !== null && min <= 5 && (min <= 1 ? 'One minute left in this shift' : 'Five minutes left in this shift')}</p>
    {min !== null && min <= 5 && <button className="btn small" onClick={extendShift}>Add 5 minutes</button>}
    <button className="btn small" onClick={() => pauseShift(!paused)}>{paused ? 'Continue' : 'Pause'}</button>
  </>
}

export function Workspace({ id, inShift = false }: { id: string; inShift?: boolean }) {
  const sc = scenarioById(id); const key = ticketKey(id, inShift); const { work } = useApp()
  const t = work.tickets[key]; const shift = work.shift
  const [zone, setZone] = useState<Zone>('talk'); const [read, setRead] = useState(0); const panes = useRef<HTMLDivElement>(null); const title = useRef<HTMLHeadingElement>(null)
  const inThisShift = inShift && shift !== null && shift.tickets.some((x) => x.id === id)
  useShiftClock(inThisShift && !shift.ended)
  const done = t !== undefined && t.s.outcome !== null; const answered = done && t.recall !== null
  useEffect(() => { if (title.current) { document.title = `Ticket ${id} | IT Helpdesk Simulator`; focusHeading(title.current) } }, [t === undefined]) // eslint-disable-line react-hooks/exhaustive-deps
  // A ticket that was just closed moves on to its debrief. One that was finished earlier shows its start page, not the old solution.
  const forward = done && (inShift || !answered)
  useEffect(() => { if (forward) go(inShift ? `/shift/${id}/debrief` : `/ticket/${id}/debrief`, true) }, [forward, id, inShift])
  useEffect(() => { if (inShift && shift?.ended && !done) go('/shift', true) }, [inShift, shift?.ended, done])
  useEffect(() => {
    if (!t || done) return
    const i = setInterval(() => { if (document.visibilityState === 'visible') dispatch(key, { k: 'tick', s: 10 }) }, 10_000)
    return () => clearInterval(i)
  }, [t === undefined, done, key]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!sc) return <div className="stack"><PageTitle lead="It may have been renamed in a newer version.">Ticket not found</PageTitle><p><a href="#/tickets">See all tickets</a></p></div>
  if (!t) return inShift ? <div className="stack"><PageTitle lead="Take tickets from the shift queue.">This ticket isn't open</PageTitle><p><a href="#/shift">Go to the shift</a></p></div> : <Start id={id} />
  if (answered && !inShift) return <Start id={id} again />

  const onStep = (st: Step) => dispatch(key, st)
  const news = zone !== 'talk' && t.s.chat.slice(read).some((m) => m.from !== 'tech')
  const show = (z: Zone) => {
    if (zone === 'talk') setRead(t.s.chat.length)
    setZone(z)
    // On small screens the page itself scrolls, so a pane starts at its top.
    const top = panes.current?.offsetTop ?? 0
    if (window.scrollY > top) window.scrollTo(0, top)
  }
  const paused = inShift && work.paused; const waiting = inShift && shift ? arrived(shift).filter((x) => x.taken === undefined).length : 0
  return (
    <div className="workspace">
      <header className="ticket-bar">
        <div><h1 ref={title} tabIndex={-1}>{sc.id}</h1><span className="muted">{MODE[t.s.mode]}, {employee(sc.user).name}</span></div>
        <div className="row">
          {inShift && shift && <><ShiftClock shift={shift} paused={work.paused} /><a className="btn small" href="#/shift">Shift queue{waiting > 0 && ` (${waiting} waiting)`}</a></>}
          {!inShift && <><Confirm className="btn small" label="Start again" question="Start this ticket again? Your work on it so far will be deleted." action="Yes, start again" onYes={() => discardTicket(key)} /><a className="btn small" href="#/">Save and leave</a></>}
        </div>
      </header>
      <div className="zones" role="group" aria-label="Show" hidden={paused}>{ZONES.map((z) => <button key={z.id} aria-pressed={zone === z.id} onClick={() => show(z.id)}>{z.label}{z.id === 'talk' && news && <span className="dot"><span className="sr"> new reply</span></span>}</button>)}</div>
      {paused && <div className="stack paused"><h2>Shift paused</h2><p>The clock has stopped. Continue when you're ready.</p><button className="btn primary" onClick={() => { pauseShift(false); title.current?.focus() }}>Continue the shift</button></div>}
      {/* The panes stay in place while the shift is paused, so nothing the learner typed is lost. */}
      <div className="grid" data-zone={zone} ref={panes} hidden={paused}>
        <div className="zone talk-zone"><Talk sc={sc} s={t.s} onStep={onStep} /></div>
        <div className="zone tools-zone"><Tools sc={sc} s={t.s} page={t.page} onPage={(p) => setPage(key, p)} onStep={onStep} /></div>
        <div className="zone case-zone"><CaseFile sc={sc} s={t.s} draft={t.draft} seed={t.at % 9973} onStep={onStep} onDraft={(d) => setDraft(key, d)} /></div>
      </div>
    </div>
  )
}

function Start({ id, again = false }: { id: string; again?: boolean }) {
  const sc = scenarioById(id); const { progress, now } = useApp()
  if (!sc) return null
  const u = employee(sc.user); const before = progress.attempts.filter((a) => a.scenarioId === id)
  const soon = before.length > 0 && now - before[before.length - 1].at < TOO_SOON
  const suggestGuided = progress.attempts.filter((a) => a.total >= 70).length < 3
  return (
    <div className="stack start">
      <PageTitle lead={<>{sc.id}, from {u.name}, {u.title}</>}>{sc.subject}</PageTitle>
      <blockquote className="body">{sc.body}</blockquote>
      <div className="modes">
        <section><h2>Guided</h2><p>A coach tells you what kind of step comes next, and gives feedback on each theory.</p><button className={suggestGuided ? 'btn primary' : 'btn'} onClick={() => openTicket(id, 'guided', again)}>Start guided</button></section>
        <section><h2>Independent</h2><p>No coach. You ask in your own words, and find out in the debrief whether your theory was right.</p><button className={suggestGuided ? 'btn' : 'btn primary'} onClick={() => openTicket(id, 'practice', again)}>Start independent</button></section>
      </div>
      {before.length > 0 && <p className="muted">You have closed this ticket {before.length === 1 ? 'once' : `${before.length} times`}. Best score: {Math.max(...before.map((a) => a.total))}%.{again && <> <a href={`#/ticket/${id}/debrief`}>Read the last debrief</a></>}</p>}
      {soon && <p className="muted">You saw the solution less than 12 hours ago. Another run now is good practice, but it can't raise your skill level.</p>}
    </div>
  )
}
