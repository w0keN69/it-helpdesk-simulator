import { useState } from 'react'
import { SCENARIOS } from '../../scenarios'
import { useApp } from '../../state/store'
import { bestAttempts, isSound } from '../../learning/progress'
import { CATEGORIES, SKILLS } from '../../content/skills'
import { employee } from '../../content/company'
import { PageTitle, Toned, UNDERSTANDING } from '../bits'

type Status = 'all' | 'new' | 'redo' | 'solid'
let saved = { cat: '', tier: '', status: 'all' as Status, recent: false, q: '' } // Filters survive going into a ticket and back.

export function Tickets() {
  const { progress } = useApp(); const [f, setF] = useState(saved)
  const set = (d: Partial<typeof saved>) => { saved = { ...f, ...d }; setF(saved) }
  const best = bestAttempts(progress); const isSolid = (id: string) => isSound(best.get(id))
  const q = f.q.trim().toLowerCase()
  const list = [...SCENARIOS].sort((a, b) => a.tier - b.tier || a.difficulty - b.difficulty || a.id.localeCompare(b.id)).filter((s) =>
    (!f.cat || s.category === f.cat) && (!f.tier || String(s.tier) === f.tier) && (f.status === 'all' || (f.status === 'new' ? !best.has(s.id) : f.status === 'solid' ? isSolid(s.id) : best.has(s.id) && !isSolid(s.id)))
    && (!f.recent || s.now) && (!q || `${s.id} ${s.subject} ${s.body} ${s.skills.map((k) => SKILLS[k].label).join(' ')} ${employee(s.user).name}`.toLowerCase().includes(q)))
  return (
    <div className="stack">
      <PageTitle lead={`${SCENARIOS.length} tickets, from easy first-line calls to faults that span several systems.`}>Tickets</PageTitle>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label>Search<input type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="printer, VPN, password" /></label>
        <label>Area<select value={f.cat} onChange={(e) => set({ cat: e.target.value })}><option value="">All areas</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label>Tier<select value={f.tier} onChange={(e) => set({ tier: e.target.value })}><option value="">Both</option><option value="1">Tier 1</option><option value="2">Tier 2</option></select></label>
        <label>Status<select value={f.status} onChange={(e) => set({ status: e.target.value as Status })}><option value="all">All</option><option value="new">Not tried yet</option><option value="redo">Needs another go</option><option value="solid">Closed well</option></select></label>
        <label>Show<select value={f.recent ? '1' : ''} onChange={(e) => set({ recent: e.target.value === '1' })}><option value="">Everything</option><option value="1">Recent problems</option></select></label>
      </form>
      <p role="status" className="muted">{list.length} {list.length === 1 ? 'ticket' : 'tickets'}</p>
      {f.recent && <p>Changes and attacks that reach service desks now. Work the tickets first. The dates and causes are in <a href="#/kb/current">What changed lately, and what breaks because of it</a>.</p>}
      {list.length ? <ul className="rows cards">{list.map((s) => { const b = best.get(s.id); return (
        <li key={s.id} className="split"><span><a href={`#/ticket/${s.id}`}>{s.subject}</a><span className="muted">{s.id}, {CATEGORIES.find((c) => c.id === s.category)?.label}, tier {s.tier}, level {s.difficulty} of 5</span></span>
          <span>{b ? <><b>{b.total}%</b> <Toned tone={UNDERSTANDING[b.understanding].tone}>{UNDERSTANDING[b.understanding].label}</Toned></> : <span className="muted">Not tried</span>}</span></li>
      ) })}</ul> : <div className="empty"><p>No ticket matches these filters.</p><button className="btn" onClick={() => set({ cat: '', tier: '', status: 'all', recent: false, q: '' })}>Clear filters</button></div>}
    </div>
  )
}
