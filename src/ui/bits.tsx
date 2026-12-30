import { useEffect, useId, useRef, type ReactNode } from 'react'
import type { Priority, Tone } from '../engine/types'
import { SLA } from '../engine/sla'
import { RESOURCES } from '../content/resources'

/** Page heading. Takes focus on navigation so screen reader and keyboard users land in the new page. */
// Moving focus to the heading announces a page change. On the first load it stays at the top, so Tab reaches "Skip to content" first.
let navigated = false
window.addEventListener('hashchange', () => { navigated = true }, { once: true })

export function PageTitle({ children, lead, aside }: { children: ReactNode; lead?: ReactNode; aside?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (navigated) ref.current?.focus({ preventScroll: true }); window.scrollTo(0, 0) }, [])
  return <header className="page-title"><div><h1 ref={ref} tabIndex={-1}>{children}</h1>{lead && <p>{lead}</p>}</div>{aside}</header>
}

const TONE_WORD: Record<Tone, string> = { ok: 'Good', warn: 'Warning', bad: 'Problem', muted: '' }
const TONE_MARK: Record<Tone, string> = { ok: '✓', warn: '!', bad: '✕', muted: '' }
/** State is always a mark and a word for assistive tech, never colour alone. */
export const Toned = ({ tone, children }: { tone?: Tone; children: ReactNode }) => tone && tone !== 'muted'
  ? <span className={`tone ${tone}`}><span className="mark" aria-hidden="true">{TONE_MARK[tone]}</span><span className="sr">{TONE_WORD[tone]}: </span>{children}</span>
  : <span className={tone ?? ''}>{children}</span>

export const Prio = ({ p }: { p: Priority }) => <span className={`prio p${p}`}>P{p} {SLA[p].label}</span>

export function Meter({ label, value, text, hint, target }: { label: ReactNode; value: number; text?: string; hint?: ReactNode; target?: number }) {
  const id = useId(); const v = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className="meter-row">
      <span id={id} className="meter-label">{label}</span>
      <span className="meter" role="meter" aria-labelledby={id} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-valuetext={text ?? `${v}%`}>
        <span className="fill" style={{ width: `${v}%` }} />{target !== undefined && <span className="target" style={{ left: `${target}%` }} />}
      </span>
      <span className="meter-value">{text ?? `${v}%`}</span>
      {hint && <span className="meter-hint">{hint}</span>}
    </div>
  )
}

export const Resources = ({ ids }: { ids: string[] }) => (
  <ul className="links">{ids.filter((r) => RESOURCES[r]).map((r) => <li key={r}><a href={RESOURCES[r].url} target="_blank" rel="noreferrer noopener">{RESOURCES[r].title}</a> <span className="muted">{RESOURCES[r].by}, opens in a new tab</span></li>)}</ul>
)

export const ago = (t: number, now: number): string => {
  const m = Math.round((now - t) / 60_000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 60 * 24) return `${Math.round(m / 60)} h ago`
  const d = Math.round(m / 1440)
  return d === 1 ? 'yesterday' : `${d} days ago`
}
export const mins = (s: number): string => (s < 60 ? 'under a minute' : `${Math.round(s / 60)} min`)
export const UNDERSTANDING = {
  solid: { label: 'Solid', tone: 'ok' as Tone, about: 'You had the evidence before you named the cause.' },
  partial: { label: 'Partial', tone: 'warn' as Tone, about: 'You got there, but part of the reasoning was missing.' },
  lucky: { label: 'Lucky', tone: 'bad' as Tone, about: 'Your answer was right, but you hadn\'t collected the evidence for it.' },
}
export const MODE = { guided: 'Guided', practice: 'Independent', shift: 'Mock shift' }
