import type { Category, Scenario } from '../engine/types'
import type { Attempt, Progress } from '../learning/progress'

// The path from beginner to Tier 2. Each stage is measured from real attempts, not from time spent.

export interface Check { label: string; have: number; need: number; unit?: string }
export interface Stage {
  id: string; label: string; weeks: string; goal: string
  can: string[]
  outside: string[]
  match: (s: Scenario) => boolean
  checks: (p: Progress, solid: Attempt[], pool: Scenario[]) => Check[]
}

const best = (p: Progress): Map<string, Attempt> => {
  const m = new Map<string, Attempt>()
  for (const a of p.attempts) { const b = m.get(a.scenarioId); if (!b || a.total > b.total) m.set(a.scenarioId, a) }
  return m
}
/** Best attempts that show understanding: 70% or more, and not closed on a guess. */
export const solidAttempts = (p: Progress): Attempt[] => [...best(p).values()].filter((a) => a.total >= 70 && a.understanding !== 'lucky')
const inPool = (solid: Attempt[], pool: Scenario[]) => solid.filter((a) => pool.some((s) => s.id === a.scenarioId)).length
const recentAvg = (p: Progress, f: (a: Attempt) => number, n = 10) => { const l = p.attempts.slice(-n); return l.length ? Math.round(l.reduce((x, a) => x + f(a), 0) / l.length) : 0 }
const cats = (solid: Attempt[], pool: Scenario[], wanted: Category[]) => wanted.filter((c) => solid.some((a) => pool.find((s) => s.id === a.scenarioId)?.category === c)).length

export const STAGES: Stage[] = [
  {
    id: 'foundations', label: 'Foundations', weeks: 'About 3 weeks', goal: 'Work any simple ticket in the same seven steps, without guessing.',
    can: ['Read ipconfig, and tell an address problem from a DNS problem', 'Use Task Manager, Services, Printers and Event Viewer to find a cause', 'Write a note that another technician can use'],
    outside: ['Start the A+ Core 1 objectives: networking and hardware', 'Install Windows 11 in a free virtual machine, and break and repair it'],
    match: (s) => s.difficulty <= 2 && (s.category === 'windows' || s.category === 'networking' || s.category === 'hardware'),
    checks: (_p, solid, pool) => [{ label: 'Easy tickets closed with understanding', have: inPool(solid, pool), need: 10 }, { label: 'Areas covered: Windows, networking, hardware', have: cats(solid, pool, ['windows', 'networking', 'hardware']), need: 3 }],
  },
  {
    id: 'tier1', label: 'Tier 1 core', weeks: 'About 5 weeks', goal: 'Handle the tickets that a first-line desk sees every day.',
    can: ['Reset accounts and MFA safely, after verifying the caller', 'Solve common Outlook, Teams and OneDrive problems', 'Recognise phishing, and contain it before you escalate'],
    outside: ['Finish A+ Core 1, then Core 2: operating systems and security', 'Keep a public or private log of what you fix in your own lab'],
    match: (s) => s.tier === 1,
    checks: (p, solid, pool) => [{ label: 'Tier 1 tickets closed with understanding', have: inPool(solid, pool), need: 28 }, { label: 'Areas covered', have: cats(solid, pool, ['windows', 'networking', 'm365', 'identity', 'security', 'hardware']), need: 6 }, { label: 'Security score, last 10 tickets', have: recentAvg(p, (a) => a.dims.security), need: 85, unit: '%' }],
  },
  {
    id: 'ready', label: 'Tier 1 job ready', weeks: 'About 2 weeks', goal: 'Perform under time pressure, and explain how you work.',
    can: ['Prioritise several tickets and keep users informed', 'Answer common interview questions with an honest example', 'Work without guided help'],
    outside: ['Apply. You don\'t need to finish every certificate first', 'Practise two STAR stories out loud from your current or past work'],
    match: (s) => s.tier === 1 && s.difficulty >= 2,
    checks: (p) => [{ label: 'Mock shifts at 75% or more', have: p.shifts.filter((s) => s.score >= 75).length, need: 3 }, { label: 'Interview questions rated good or strong', have: Object.values(p.interview).filter((r) => r.rating >= 2).length, need: 15 }, { label: 'Independent tickets at 80% or more', have: new Set(p.attempts.filter((a) => a.mode !== 'guided' && a.total >= 80 && a.understanding === 'solid').map((a) => a.scenarioId)).size, need: 15 }],
  },
  {
    id: 'tier2', label: 'Tier 2 skills', weeks: 'About 6 weeks', goal: 'Find root causes across several systems.',
    can: ['Trace faults through DHCP, DNS, VLANs and VPN', 'Repair domain trust, profiles and Group Policy problems', 'Run a clean joiner, mover and leaver process'],
    outside: ['Study Network+, or MD-102 if you work with Intune', 'Build a small lab: one server, one client, a domain'],
    match: (s) => s.tier === 2 && s.category !== 'azure',
    checks: (p, solid, pool) => [{ label: 'Tier 2 tickets closed with understanding', have: inPool(solid, pool), need: 14 }, { label: 'Diagnosis score, last 10 tickets', have: recentAvg(p, (a) => a.dims.diagnosis), need: 80, unit: '%' }],
  },
  {
    id: 'azure', label: 'Azure support', weeks: 'Alongside AZ-900, then AZ-104', goal: 'Support cloud resources without creating risk or cost.',
    can: ['Tell a role, a policy and a lock problem apart', 'Trace a connection through NSGs, peering and DNS', 'Explain an unexpected bill'],
    outside: ['Take AZ-900 first, then AZ-104 with hands-on labs', 'Use a free Azure account with a budget alert, and delete resources after each lab'],
    match: (s) => s.category === 'azure',
    checks: (_p, solid, pool) => [{ label: 'Azure tickets closed with understanding', have: inPool(solid, pool), need: 8 }],
  },
]

export interface StageState { stage: Stage; checks: Check[]; done: boolean; share: number }
export function roadmap(p: Progress, all: Scenario[]): StageState[] {
  const solid = solidAttempts(p)
  return STAGES.map((stage) => {
    const checks = stage.checks(p, solid, all.filter(stage.match))
    return { stage, checks, done: checks.every((c) => c.have >= c.need), share: checks.reduce((n, c) => n + Math.min(1, c.have / c.need), 0) / checks.length }
  })
}
