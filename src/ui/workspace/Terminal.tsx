import { useEffect, useRef, useState } from 'react'
import type { Session } from '../../engine/session'

const COMMON = ['ipconfig /all', 'ping 10.20.10.1', 'ping 8.8.8.8', 'nslookup intranet.corp.kopjeview.example', 'tracert 8.8.8.8', 'systeminfo', 'whoami /groups', 'gpresult /r', 'Get-Service', 'help']

/** A simulated prompt. Text goes to the scenario engine's own parser and never to a real shell. */
export function Terminal({ s, onRun }: { s: Session; onRun: (line: string) => void }) {
  const [line, setLine] = useState(''); const [at, setAt] = useState(-1)
  const end = useRef<HTMLDivElement>(null); const input = useRef<HTMLInputElement>(null)
  const history = s.term.map((t) => t.cmd).reverse()
  useEffect(() => { const el = end.current; if (el) el.scrollTop = el.scrollHeight }, [s.term.length])
  const run = () => { if (line.trim()) onRun(line); setLine(''); setAt(-1) }
  const recall = (n: number) => { const next = Math.max(-1, Math.min(history.length - 1, n)); setAt(next); setLine(next < 0 ? '' : history[next]) }
  const last = s.term.at(-1); const runs = s.runs
  return (
    <div className="terminal">
      <p className="hint">Simulated command prompt on {s.world.pc.host}. It takes PowerShell cmdlets too. Nothing runs on your own computer. Type <kbd>help</kbd> for the list of commands.</p>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="screen" ref={end} role="region" aria-label="Command output" tabIndex={0}>
        {s.term.map((t, i) => <div key={i}><div className="cmd">{/^[a-z]+-[a-z]/i.test(t.cmd) ? 'PS ' : ''}C:\Users\{s.world.pc.user}&gt;{t.cmd}</div><pre>{t.out}</pre></div>)}
        {!s.term.length && <pre>Microsoft Windows [simulated]{'\n'}Ready.</pre>}
      </div>
      {/* A new key per run, so that repeating a command is announced even when its output is the same. */}
      <div className="sr" role="status">{last && <p key={runs}>{`Output of ${last.cmd}: ${last.out}`}</p>}</div>
      {s.last && s.term.length > 0 && <p className={`result ${s.last.ok ? 'ok' : 'bad'}`} role="status">{s.last.text}</p>}
      <form onSubmit={(e) => { e.preventDefault(); run() }}>
        <label htmlFor="cmdline">Command</label>
        <input id="cmdline" ref={input} value={line} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={400}
          onChange={(e) => setLine(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); recall(at + 1) } else if (e.key === 'ArrowDown') { e.preventDefault(); recall(at - 1) } }} />
        <button className="btn primary" type="submit">Run</button>
      </form>
      <details><summary>Common commands</summary><div className="row">{COMMON.map((c) => <button key={c} className="btn small mono" onClick={() => { setLine(c); input.current?.focus() }}>{c}</button>)}</div></details>
    </div>
  )
}
