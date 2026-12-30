import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { useRoute } from '../state/route'
import { discardTicket, ticketKey, useApp } from '../state/store'
import { dueCards } from '../learning/progress'
import { Desk } from './pages/Desk'
import { Tickets } from './pages/Tickets'
import { ShiftPage } from './pages/ShiftPage'
import { Review } from './pages/Review'
import { Interview } from './pages/Interview'
import { Skills } from './pages/Skills'
import { RoadmapPage } from './pages/RoadmapPage'
import { Knowledge } from './pages/Knowledge'
import { Settings } from './pages/Settings'
import { Workspace } from './workspace/Workspace'
import { Debrief } from './workspace/Debrief'
import { PageTitle } from './bits'

const NAV: { path: string; label: string }[] = [
  { path: '', label: 'Service desk' }, { path: 'tickets', label: 'Tickets' }, { path: 'shift', label: 'Mock shift' }, { path: 'review', label: 'Review' }, { path: 'interview', label: 'Interview' },
  { path: 'skills', label: 'Skills' }, { path: 'roadmap', label: 'Roadmap' }, { path: 'kb', label: 'Knowledge base' }, { path: 'settings', label: 'Settings' },
]

class Boundary extends Component<{ children: ReactNode; ticket: string | null }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    const { ticket } = this.props
    return (
      <div className="stack">
        <PageTitle lead="Your results are saved.">This page stopped working</PageTitle>
        <div className="row">
          {ticket && <button className="btn primary" onClick={() => { discardTicket(ticket); this.setState({ failed: false }) }}>Start this ticket again</button>}
          <a className={ticket ? 'btn' : 'btn primary'} href="#/" onClick={() => this.setState({ failed: false })}>Back to the service desk</a>
        </div>
        <p className="muted">If other pages fail too, export your progress on the <a href="#/settings">settings page</a>, then reset it there.</p>
      </div>
    )
  }
}

function Page({ route }: { route: string[] }) {
  const [a, b, c] = route
  switch (a) {
    case undefined: return <Desk />
    case 'tickets': return <Tickets />
    case 'ticket': return b ? (c === 'debrief' ? <Debrief key={b} id={b} /> : <Workspace key={b} id={b} />) : <Tickets />
    case 'shift': return b ? (c === 'debrief' ? <Debrief key={b} id={b} inShift /> : <Workspace key={b} id={b} inShift />) : <ShiftPage />
    case 'review': return <Review />
    case 'interview': return <Interview />
    case 'skills': return <Skills />
    case 'roadmap': return <RoadmapPage />
    case 'kb': return <Knowledge key={b ?? ''} id={b} />
    case 'settings': return <Settings />
    default: return <div className="stack"><PageTitle lead="The address doesn't match any page in the simulator.">Page not found</PageTitle><p><a href="#/">Go to the service desk</a></p></div>
  }
}

export function App() {
  const route = useRoute(); const { progress, work, now, saveFailed } = useApp()
  const [open, setOpen] = useState(false); const main = useRef<HTMLElement>(null); const menu = useRef<HTMLButtonElement>(null); const header = useRef<HTMLElement>(null)
  const theme = progress.settings.theme
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme }
    apply(); mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  const path = route.join('/')
  const focus = (route[0] === 'ticket' || route[0] === 'shift') && Boolean(route[1]) && route[2] !== 'debrief'
  const section = route[0] === 'ticket' ? 'tickets' : route[0] ?? ''
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!header.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  const due = dueCards(progress, now).length
  const shiftOn = work.shift && !work.shift.ended
  return (
    <div className={focus ? 'shell focus' : 'shell'}>
      <button className="skip" onClick={() => main.current?.focus()}>Skip to content</button>
      {/* Escape closes the menu from any of its links, and so does moving on, because the open menu would cover the page. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <header ref={header} className="rail" onBlur={(e) => { if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }} onKeyDown={(e) => { if (e.key === 'Escape' && open) { setOpen(false); menu.current?.focus() } }}>
        <a className="brand" href="#/" onClick={() => setOpen(false)}>
          <svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><path d="M2 17h28l-7.5-9.5-3.5 3L12.5 1z" fill="var(--amber)" /><path d="M2 21.5h28" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /></svg>
          <span><b>Helpdesk Simulator</b><small>Kopjeview Logistics</small></span>
        </a>
        <button ref={menu} className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Menu</button>
        <nav id="nav" aria-label="Main" className={open ? 'open' : ''}>
          <ul>{NAV.map((n) => (
            <li key={n.path}><a href={`#/${n.path}`} aria-current={section === n.path ? 'page' : undefined} onClick={() => setOpen(false)}>{n.label}
              {n.path === 'review' && due > 0 && <span className="count">{due}<span className="sr"> due</span></span>}
              {n.path === 'shift' && shiftOn && <span className="count">On<span className="sr"> now</span></span>}</a></li>
          ))}</ul>
        </nav>
      </header>
      <main ref={main} tabIndex={-1}>
        {saveFailed && <p className="banner" role="alert">Your browser isn't saving data. Progress will be lost when you close this tab. Check that private browsing is off and that storage isn't full.</p>}
        <Boundary key={path} ticket={focus ? ticketKey(route[1], route[0] === 'shift') : null}><Page route={route} /></Boundary>
      </main>
    </div>
  )
}
