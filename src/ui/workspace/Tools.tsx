import { useEffect, useRef } from 'react'
import type { ConsoleId, Scenario } from '../../engine/types'
import type { Session, Step } from '../../engine/session'
import { CONSOLES, nodesFor, viewFor } from '../../engine/consoles'
import type { Page } from '../../state/store'
import { ArticleSearch } from '../pages/Knowledge'
import { Blocks } from './Blocks'
import { Terminal } from './Terminal'

export function Tools({ sc, s, page, onPage, onStep }: { sc: Scenario; s: Session; page: Page | null; onPage: (p: Page) => void; onStep: (st: Step) => void }) {
  const consoles = CONSOLES.filter((c) => nodesFor(s.world, c.id, sc).length > 0)
  const tabs: { id: Page['c']; label: string }[] = [...consoles.map((c) => ({ id: c.id, label: c.label }))]
  if (s.world.pc.boots) tabs.splice(1, 0, { id: 'cmd', label: 'Command prompt' })
  tabs.push({ id: 'kb', label: 'Knowledge base' })
  const c = page && tabs.some((t) => t.id === page.c) ? page.c : null
  const view = useRef<HTMLDivElement>(null)
  useEffect(() => { view.current?.scrollTo?.(0, 0) }, [page?.c, page?.n])

  const open = (console: ConsoleId, n: string) => { onPage({ c: console, n }); onStep({ k: 'open', c: console, n }) }
  const pick = (id: Page['c']) => onPage({ c: id, n: '' })
  const about = CONSOLES.find((x) => x.id === c)?.about
  return (
    <section className="tools" aria-label="Tools">
      <h2 className="sr">Tools</h2>
      <nav className="tabs" aria-label="Tools"><ul>{tabs.map((t) => <li key={t.id}><button aria-current={c === t.id ? 'true' : undefined} onClick={() => pick(t.id)}>{t.label}</button></li>)}</ul></nav>
      {!c && <div className="empty"><h3>Look before you change anything</h3><p>Open a tool above. Looking around is free and never costs points. Changes that don't help do.</p></div>}
      {c === 'cmd' && <Terminal s={s} onRun={(line) => onStep({ k: 'cmd', line })} />}
      {c === 'kb' && <div className="view"><ArticleSearch inline /></div>}
      {c && c !== 'cmd' && c !== 'kb' && <ConsolePages sc={sc} s={s} c={c} n={page?.n ?? ''} about={about ?? ''} open={open} onStep={onStep} viewRef={view} />}
    </section>
  )
}

function ConsolePages({ sc, s, c, n, about, open, onStep, viewRef }: { sc: Scenario; s: Session; c: ConsoleId; n: string; about: string; open: (c: ConsoleId, n: string) => void; onStep: (st: Step) => void; viewRef: React.RefObject<HTMLDivElement | null> }) {
  const nodes = nodesFor(s.world, c, sc)
  const groups = [...new Set(nodes.map((x) => x.group))]
  // Pages such as another user's record are reached from a table row and have no menu entry.
  const title = nodes.find((x) => x.id === n)?.label ?? (n.startsWith('user-') ? (c === 'm365' ? s.world.cloud.users[n.slice(5)]?.name : s.world.ad.users[n.slice(5)]?.name) : undefined)
  const blocks = n && title ? viewFor(s.world, c, n, sc) : []
  // An action can remove the button that ran it. Then the page heading takes focus, so it isn't lost.
  const heading = useRef<HTMLHeadingElement>(null); const acted = useRef(false)
  useEffect(() => { if (acted.current && document.activeElement === document.body) heading.current?.focus(); acted.current = false })
  return (
    <div className="console">
      <nav className="pages" aria-label={`Pages in ${CONSOLES.find((x) => x.id === c)?.label}`}>
        {groups.map((g) => <div key={g}><h3>{g}</h3><ul>{nodes.filter((x) => x.group === g).map((x) => <li key={x.id}><button aria-current={x.id === n ? 'page' : undefined} onClick={() => open(c, x.id)}>{x.label}</button></li>)}</ul></div>)}
      </nav>
      <label className="pages-select">Page<select value={nodes.some((x) => x.id === n) ? n : ''} onChange={(e) => { if (e.target.value) open(c, e.target.value) }}><option value="">Choose a page…</option>{groups.map((g) => <optgroup key={g} label={g}>{nodes.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>)}</select></label>
      <div className="view" ref={viewRef}>
        <div role="status" className="result-slot">{title && s.last && <p key={s.runs} className={`result ${s.last.ok ? 'ok' : 'bad'}`}>{s.last.text}</p>}</div>
        {title ? <><h3 ref={heading} tabIndex={-1}>{title}</h3><Blocks key={`${c}/${n}`} blocks={blocks} title={title} onAct={(id) => { acted.current = true; onStep({ k: 'act', id }) }} onGo={(node) => { acted.current = true; open(c, node) }} /></> : <div className="empty"><h3>{CONSOLES.find((x) => x.id === c)?.label}</h3><p>{about}. Choose a page.</p></div>}
      </div>
    </div>
  )
}
