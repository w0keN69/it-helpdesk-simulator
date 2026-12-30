import type { Scenario } from '../engine/types'

// Any .ts file placed in a category folder is picked up automatically. A file may export one
// scenario or a list. No other file needs to change. See docs/SCENARIOS.md.
const files = import.meta.glob<{ default: Scenario | Scenario[] }>(['./*/*.ts', '!./_template/*.ts'], { eager: true })

const ORDER = ['windows', 'networking', 'm365', 'identity', 'azure', 'security', 'hardware']

export const SCENARIOS: Scenario[] = Object.values(files)
  .flatMap((f) => f.default)
  .sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category) || a.id.localeCompare(b.id))

export const scenarioById = (id: string): Scenario | undefined => SCENARIOS.find((s) => s.id === id)
