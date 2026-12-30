import type { Cond, Patch } from './types'
import type { World } from './baseWorld'
import { appBase, reach, resolveName } from './network'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype'])

export function get(w: unknown, path: string): unknown {
  let cur: unknown = w
  for (const k of path.split('.')) {
    if (cur === null || cur === undefined || FORBIDDEN.has(k)) return undefined
    cur = (cur as Obj)[k]
  }
  return cur
}

/** Applies a patch in place. Callers clone first. */
export function patch(w: World, p: Patch): void {
  for (const [rawKey, value] of Object.entries(p)) {
    const op = rawKey[0] === '+' || rawKey[0] === '-' ? rawKey[0] : ''
    const keys = (op ? rawKey.slice(1) : rawKey).split('.')
    if (keys.some((k) => FORBIDDEN.has(k))) continue
    const last = keys.pop() as string
    let cur = w as unknown as Obj
    for (const k of keys) {
      if (!isObj(cur[k]) && !Array.isArray(cur[k])) cur[k] = {}
      cur = cur[k] as Obj
    }
    const existing = cur[last]
    const val = structuredClone(value)
    if (op === '+') {
      if (Array.isArray(existing)) {
        for (const v of Array.isArray(val) ? val : [val]) if (!existing.some((x) => JSON.stringify(x) === JSON.stringify(v))) existing.push(v)
      } else if (isObj(existing) && isObj(val)) Object.assign(existing, val)
      else cur[last] = val
    } else if (op === '-') {
      if (Array.isArray(existing)) {
        const drop = Array.isArray(val) ? val : [val]
        cur[last] = existing.filter((x) => !drop.includes(x))
      } else delete cur[last]
    } else cur[last] = val
  }
}

const parseVal = (s: string): unknown => {
  const t = s.trim()
  if (t === 'true') return true
  if (t === 'false') return false
  if (t === "''" || t === '') return ''
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : t
}

export function test(w: World, c: Cond | undefined): boolean {
  if (c === undefined) return true
  if (typeof c !== 'string') {
    if ('all' in c) return c.all.every((x) => test(w, x))
    if ('any' in c) return c.any.some((x) => test(w, x))
    return !test(w, c.not)
  }
  const s = c.trim()
  if (s.startsWith('!')) return !test(w, s.slice(1))
  if (s.startsWith('@')) {
    const [fn, arg = ''] = s.slice(1).split(/\s+/, 2)
    if (fn === 'reach') return reach(w, arg).ok
    if (fn === 'resolve') return resolveName(w, arg).ok
    if (fn === 'app') return runApp(w, arg).ok
    throw new Error(`Unknown computed condition: ${s}`)
  }
  const m = /^(\S+)\s*(!=|=|>|<|~)\s*(.*)$/.exec(s)
  if (!m) return Boolean(get(w, s))
  const left = get(w, m[1])
  const right = parseVal(m[3])
  switch (m[2]) {
    case '=': return left === right || (left === undefined && right === false) || String(left) === String(right)
    case '!=': return !(left === right || (left === undefined && right === false) || String(left) === String(right))
    case '>': return Number(left) > Number(right)
    case '<': return Number(left) < Number(right)
    default: return Array.isArray(left) ? left.some((x) => String(x) === String(right)) : String(left ?? '').toLowerCase().includes(String(right).toLowerCase())
  }
}

/** What happens when an app is launched: scenario checks first, then behaviour derived from connectivity. */
export function runApp(w: World, id: string): { ok: boolean; text: string; name: string } {
  const spec = w.apps[id]
  const name = spec?.name ?? APP_NAMES[id] ?? id
  if (!w.pc.boots && (spec?.on ?? 'pc') === 'pc') return { ok: false, name, text: 'Windows is not running on this PC.' }
  const hit = spec?.checks.find((c) => test(w, c.when))
  return hit ? { ok: hit.ok, text: fill(w, hit.text), name } : { ...appBase(w, id), name }
}

export const APP_NAMES: Record<string, string> = {
  web: 'Browser: public website', intranet: 'Browser: intranet', track: 'KopjeTrack (freight system)', outlook: 'Outlook', teams: 'Teams', files: 'S: drive (file share)', print: 'Print a test page',
}

export const fill = (w: World, text: string): string =>
  text.replace(/\{\{([^}]+)\}\}/g, (_, p: string) => {
    const v = get(w, p.trim())
    if (v === undefined || v === null || v === '') return 'None'
    if (typeof v === 'boolean') return v ? 'Yes' : 'No'
    return Array.isArray(v) ? v.join(', ') || 'None' : String(v)
  })
