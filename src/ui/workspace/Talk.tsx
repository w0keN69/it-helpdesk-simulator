import { useEffect, useRef, useState } from 'react'
import type { Scenario } from '../../engine/types'
import { questionsFor, seen, type Session, type Step } from '../../engine/session'
import { SAY } from '../../engine/standards'
import { employee } from '../../content/company'
import { hash, shuffle } from '../../learning/shift'

export function Talk({ sc, s, onStep }: { sc: Scenario; s: Session; onStep: (st: Step) => void }) {
  const u = employee(sc.user); const [text, setText] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = box.current; if (el) el.scrollTop = s.chat.length > 1 ? el.scrollHeight : 0 }, [s.chat.length])
  const send = () => { if (text.trim()) onStep({ k: 'askText', text: text.trim() }); setText('') }
  const messages = shuffle(Object.keys(SAY), hash(sc.id))
  const closed = s.outcome !== null
  return (
    <section className="talk" aria-label="User and conversation">
      <h2>{sc.subject}</h2>
      <dl className="who">
        <div><dt>User</dt><dd>{u.name}, {u.title}</dd></div><div><dt>Where</dt><dd>{u.dept}, {u.site}</dd></div><div><dt>Device</dt><dd>{sc.asset ?? u.device}</dd></div><div><dt>Logged by</dt><dd>{sc.channel}, {sc.kind.toLowerCase()}</dd></div>
      </dl>
      {/* A scrollable log must be reachable by keyboard. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="chat" ref={box} role="log" aria-label="Conversation" tabIndex={0}>
        {s.chat.map((m, i) => <p key={i} className={`msg ${m.from}`}><span className="sr">{m.from === 'tech' ? 'You' : m.from === 'user' ? u.name : 'Service desk'}: </span>{m.text}</p>)}
      </div>
      <form className="say" onSubmit={(e) => { e.preventDefault(); send() }}>
        <label htmlFor="ask">Ask {u.name.split(' ')[0]} something</label>
        <div className="row"><input id="ask" value={text} disabled={closed} maxLength={300} autoComplete="off" onChange={(e) => setText(e.target.value)} placeholder="When did it start?" /><button className="btn primary" type="submit" disabled={closed}>Ask</button></div>
      </form>
      <div className="options">
      <details open={s.mode === 'guided' ? true : undefined}><summary>Questions to choose from</summary>
        <ul className="choices">{questionsFor(sc).map((q) => <li key={q.id}><button disabled={closed} className={seen(s, [`ask:${q.id}`]) ? 'used' : ''} onClick={() => onStep({ k: 'ask', id: q.id })}>{q.ask}{seen(s, [`ask:${q.id}`]) && <span className="sr"> (asked)</span>}</button></li>)}</ul>
      </details>
      <details open><summary>Send a message</summary>
        <ul className="choices">{messages.map((m) => <li key={m}><button disabled={closed} className={seen(s, [`say:${m}`]) ? 'used' : ''} onClick={() => onStep({ k: 'say', id: m })}>{SAY[m].label}{seen(s, [`say:${m}`]) && <span className="sr"> (sent)</span>}</button></li>)}
          <li><button disabled={closed} onClick={() => onStep({ k: 'confirm' })}>Ask {u.name.split(' ')[0]} to try again now</button></li></ul>
      </details>
      </div>
    </section>
  )
}
