import { useEffect, useId, useRef, useState } from 'react'
import type { Act, Block, Cell } from '../../engine/types'
import { Confirm, noRepeat, Toned } from '../bits'

export type OnAct = (id: string) => void
const join = (base: string, args: string[]) => `${base}${base.includes(':') ? '|' : ':'}${args.join('|')}`

/** One console action. Risky actions ask for confirmation; actions with a choice open a small form in place. */
export function ActButton({ act, onAct, context }: { act: Act; onAct: OnAct; context?: string }) {
  const [open, setOpen] = useState(false); const id = useId(); const trigger = useRef<HTMLButtonElement>(null); const form = useRef<HTMLFormElement>(null); const was = useRef(false)
  const [pick, setPick] = useState(''); const [vals, setVals] = useState(() => act.inputs?.map((i) => i.value) ?? [])
  // Focus follows the form: into its first field when it opens, back to the button when it closes.
  useEffect(() => { if (open) form.current?.querySelector<HTMLElement>('select, input')?.focus(); else if (was.current) trigger.current?.focus(); was.current = open }, [open])
  const sr = context ? <span className="sr"> for {context}</span> : null
  if (act.confirm) return <Confirm className="btn small" label={<>{act.label}{sr}</>} question={act.confirm} action={`Yes, ${act.label[0].toLowerCase()}${act.label.slice(1)}`} onYes={() => onAct(act.do)} />
  if (!act.choose && !act.inputs) return <button className="btn small" onClick={() => onAct(act.do)}>{act.label}{sr}</button>
  if (!open) return <button ref={trigger} className="btn small" aria-expanded={false} onKeyDown={noRepeat} onClick={() => { setVals(act.inputs?.map((i) => i.value) ?? []); setOpen(true) }}>{act.label}…{sr}</button>
  const run = () => {
    if (act.choose && !pick) return
    setOpen(false); setPick('')
    onAct(act.choose ? join(act.do, [pick]) : join(act.do, vals.map((v) => v.trim().slice(0, 120).replace(/\|/g, ''))))
  }
  return (
    // Escape cancels from any field in the form.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <form ref={form} className="act-form" aria-label={context ? `${act.label} for ${context}` : act.label} onSubmit={(e) => { e.preventDefault(); run() }} onKeyDown={(e) => { noRepeat(e); if (e.key === 'Escape') setOpen(false) }}>
      {act.choose && <label htmlFor={id}>{act.choose.label}<select id={id} value={pick} onChange={(e) => setPick(e.target.value)} required><option value="">Choose…</option>{act.choose.options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}</select></label>}
      {act.inputs?.map((i, n) => <label key={i.label} htmlFor={`${id}${n}`}>{i.label}<input id={`${id}${n}`} value={vals[n]} autoComplete="off" spellCheck={false} onChange={(e) => setVals(vals.map((v, k) => (k === n ? e.target.value : v)))} /></label>)}
      <div className="row"><button className="btn small primary" type="submit">{act.label}</button><button type="button" className="btn small" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  )
}

const cellText = (c: Cell) => (typeof c === 'string' ? c : c.text)
const CellView = ({ c }: { c: Cell }) => typeof c === 'string' ? <>{c}</> : <><Toned tone={c.tone}>{c.text}</Toned>{c.meter !== undefined && <span className="mini" aria-hidden="true"><span style={{ width: `${Math.min(100, c.meter)}%` }} /></span>}</>

export function Blocks({ blocks, title, onAct, onGo }: { blocks: Block[]; title: string; onAct: OnAct; onGo: (node: string) => void }) {
  return <>{blocks.map((b, i) => {
    const key = `${b.t}${i}`
    if (b.t === 'note') return <p key={key} className={`note ${b.tone ?? ''}`}><Toned tone={b.tone}>{b.text}</Toned></p>
    if (b.t === 'acts') return <section key={key} className="block"><h4>{b.title}</h4>{b.text && <p>{b.text}</p>}<div className="row">{b.acts.map((a) => <ActButton key={a.do} act={a} onAct={onAct} />)}</div></section>
    if (b.t === 'props') return (
      <section key={key} className="block">{b.title && <h4>{b.title}</h4>}
        <dl className="props">{b.rows.map((r, n) => <div key={`${r.k}${n}`}><dt>{r.k}</dt><dd><Toned tone={r.tone}>{r.v}</Toned></dd></div>)}</dl>
        {b.acts && b.acts.length > 0 && <div className="row">{b.acts.map((a) => <ActButton key={a.do} act={a} onAct={onAct} />)}</div>}
      </section>
    )
    return (
      <section key={key} className="block">{b.title && <h4>{b.title}</h4>}
        {/* A scrollable region must be reachable by keyboard. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        {b.rows.length ? <div className="scroll" role="region" aria-label={b.title ?? title} tabIndex={0}><table className="rowy">
          <thead><tr>{b.cols.map((c, n) => <th key={`${c}${n}`} scope="col">{c || <span className="sr">Actions</span>}</th>)}</tr></thead>
          <tbody>{b.rows.map((r, n) => {
            const name = cellText(r.cells[0]); const cells = b.cols.map((_, k) => r.cells[k])
            return <tr key={`${name}${n}`}>{cells.map((c, k) => <td key={k} data-label={b.cols[k] || undefined}>{k === 0 && r.go ? <button className="linkish" onClick={() => onGo(r.go as string)}>{name}</button> : c !== undefined ? <CellView c={c} /> : null}
              {k === cells.length - 1 && r.acts && <div className="acts">{r.acts.map((a) => <ActButton key={a.do} act={a} onAct={onAct} context={name} />)}</div>}</td>)}</tr>
          })}</tbody></table></div> : <p className="muted">{b.empty ?? 'Nothing here.'}</p>}
      </section>
    )
  })}</>
}
