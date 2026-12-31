// The complete data model for the simulator. Scenarios are plain data (JSON-serialisable);
// nothing in a scenario file is executable, which keeps them safe to share and easy to validate.

export type Category = 'windows' | 'networking' | 'm365' | 'identity' | 'azure' | 'security' | 'hardware'

export type SkillId =
  | 'win-services' | 'win-performance' | 'win-storage' | 'win-drivers' | 'win-updates' | 'win-profiles' | 'win-powershell' | 'printing'
  | 'net-ip' | 'net-dns' | 'net-dhcp' | 'net-wifi' | 'net-vpn' | 'net-physical'
  | 'm365-mail' | 'm365-files' | 'm365-teams' | 'm365-licensing'
  | 'id-accounts' | 'id-sspr' | 'id-access' | 'id-mfa' | 'id-domain' | 'id-lifecycle'
  | 'az-compute' | 'az-network' | 'az-storage' | 'az-governance' | 'az-monitor' | 'az-backup'
  | 'sec-phishing' | 'sec-response' | 'sec-hygiene'
  | 'hw-boot' | 'hw-components' | 'hw-peripherals'

export type Priority = 1 | 2 | 3 | 4
export type Tone = 'ok' | 'warn' | 'bad' | 'muted'

/**
 * A condition over the simulated world.
 * String forms: `path`, `!path`, `path = value`, `path != value`, `path > n`, `path < n`, `path ~ text`
 * (contains, works on lists), and computed checks: `@reach host`, `@resolve host`, `@app id`.
 */
export type Cond = string | { all: Cond[] } | { any: Cond[] } | { not: Cond }

/**
 * State changes. Keys are dotted paths. A leading `+` appends to a list, `-` removes from a list or deletes a key.
 */
export type Patch = Record<string, unknown>

/** 0 = read-only or harmless, 1 = minor, 2 = disruptive, 3 = dangerous */
export type Impact = 0 | 1 | 2 | 3

export interface Act {
  /** `verb:arg1|arg2` */
  do: string
  label: string
  impact?: Impact
  /** Adds a select. The chosen value is appended as the last argument. */
  choose?: { label: string; options: { v: string; label: string }[] }
  /** Adds text inputs. Values are appended as arguments in order. */
  inputs?: { label: string; value: string }[]
  confirm?: string
}

export type Cell = string | { text: string; tone?: Tone; meter?: number }

export type Block =
  | { t: 'note'; tone?: Tone; text: string; when?: Cond }
  | { t: 'props'; title?: string; rows: { k: string; v: string; tone?: Tone; when?: Cond }[]; acts?: Act[]; when?: Cond }
  | { t: 'table'; title?: string; cols: string[]; rows: { cells: Cell[]; acts?: Act[]; go?: string; when?: Cond }[]; empty?: string; when?: Cond }
  | { t: 'acts'; title: string; text?: string; acts: Act[]; when?: Cond }

export type ConsoleId = 'pc' | 'net' | 'ad' | 'm365' | 'azure' | 'sec' | 'bench'

export interface NodeDef { id: string; label: string; group: string }

export interface CustomNode extends NodeDef {
  console: ConsoleId
  when?: Cond
  /** Text supports `{{path}}` interpolation from the world. */
  view: Block[]
}

export interface CustomAction {
  /** Referenced from blocks as `x:<id>` */
  id: string
  set?: Patch
  /** Output shown to the learner. First match wins. */
  say: string | { when?: Cond; text: string }[]
  /** If present and false, nothing is changed and `blocked` is shown. */
  needs?: Cond
  blocked?: string
  impact?: Impact
}

export interface CustomCommand {
  /** Case-insensitive regular expression matched against the normalised command line. */
  match: string
  out: { when?: Cond; text: string }[]
  set?: Patch
  setWhen?: Cond
  obs?: string[]
  impact?: Impact
  /**
   * Parts for a command that can name several targets, such as computers. A part counts if the line contains `on`
   * (in lower case), or always if `on` is left out. Its text is added below `out`, and its `set` is applied.
   */
  each?: { on?: string; out?: { when?: Cond; text: string }[]; set?: Patch; setWhen?: Cond }[]
  /** One line for the `help` command in this ticket, for example `Get-Item <file> -Stream *`. */
  help?: string
}

export interface Question {
  id: string
  ask: string
  /** Extra words that help free-text matching. */
  kw?: string
  reply: string
  /** Reply once the issue is resolved, if it differs. */
  after?: string
}

export interface Cause { id: string; label: string; ok?: boolean; why: string }

export interface Evidence { id: string; label: string; any: string[]; w?: number }

export interface Rule {
  on: string[]
  /** Only counts if none of these happened earlier. */
  unless?: string[]
  when?: Cond
  dim: 'security' | 'efficiency' | 'communication'
  pts: number
  why: string
}

export interface Recall {
  q: string
  options: string[]
  answer: number
  why: string
}

export type Team = 'Desktop Engineering' | 'Network Team' | 'Security Team' | 'Cloud Team' | 'Server Team' | 'Hardware Vendor'

export interface Scenario {
  id: string
  title: string
  category: Category
  tier: 1 | 2
  difficulty: 1 | 2 | 3 | 4 | 5
  skills: SkillId[]
  objectives: string[]
  kind: 'Incident' | 'Service request' | 'Security incident'
  /** Employee id from the directory. */
  user: string
  asset?: string
  channel: 'Phone' | 'Portal' | 'Email' | 'Walk-in' | 'Monitoring'
  subject: string
  body: string
  impact: 1 | 2 | 3
  urgency: 1 | 2 | 3
  priorityWhy: string
  world: Patch
  nodes?: CustomNode[]
  actions?: CustomAction[]
  commands?: CustomCommand[]
  /** App launches and tests. First match wins, evaluated before built-in rules. `on` moves a test from the user's PC to an admin console. */
  apps?: Record<string, { name?: string; on?: ConsoleId; checks: { when?: Cond; ok: boolean; text: string }[] }>
  /** Automatic reactions, evaluated after each step. */
  react?: { on?: string[]; when?: Cond; once?: boolean; set?: Patch; say?: string }[]
  /** Answers to the standard questions every technician should know how to ask. */
  answers: { start: string; changed: string; scope: string; error: string; impact: string; tried?: string; verify?: string }
  questions?: Question[]
  /** Question ids that genuinely help here. */
  keyQuestions: string[]
  fixed: string
  notFixed: string
  causes: Cause[]
  evidence: Evidence[]
  /** World condition that means the issue is genuinely resolved. */
  resolved: Cond
  escalate?: { team: Team; mode: 'required' | 'accepted'; when?: Cond; why: string }
  /** Checks that prove the fix, performed after resolution. */
  verify: Evidence[]
  /** Action or command patterns that are part of a sensible path and never penalised. */
  good: string[]
  rules?: Rule[]
  hints: [string, string, string]
  explain: { root: string; why: string; prevent: string; rejected: string }
  /** For problems that came up recently: why the learner will meet this now, with dates. `source` is a resource id. Shown after closing. */
  now?: { text: string; source: string }
  resources: string[]
  note: { symptom: string; cause: string; action: string; verify: string; keywords: { symptom: string; cause: string; action: string; verify: string } }
  recall: Recall
  interview: { q: string; a: string }
  solution: string[]
  altSolutions?: { label: string; steps: string[] }[]
}
