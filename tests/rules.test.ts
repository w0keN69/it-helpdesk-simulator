import { describe, expect, it } from 'vitest'
import { coach } from '../src/engine/coach'
import { close, fullSteps, play } from '../src/engine/solve'
import { leaksPassword, score, understandingOf } from '../src/engine/scoring'
import { asksForPassword, coverage, matchQuestion, parseStep, startSession, step, type Session, type Step } from '../src/engine/session'
import { GLOBAL_RULES } from '../src/engine/standards'
import { SCENARIOS, scenarioById } from '../src/scenarios'
import type { Scenario } from '../src/engine/types'

// The judgements the simulator makes about a learner. Each test names the behaviour that must not change by accident.

const get = (id: string) => scenarioById(id) as Scenario
const run = (sc: Scenario, steps: (string | Step)[], from: Session = startSession(sc, 'practice')) => steps.reduce<Session>((s, x) => step(sc, s, typeof x === 'string' ? parseStep(sc, x) : x), from)
const right = (sc: Scenario) => sc.causes.find((c) => c.ok)?.id ?? ''
const wrong = (sc: Scenario) => sc.causes.find((c) => !c.ok)?.id ?? ''
const closeAs = (sc: Scenario, s: Session, cause: string) => { const { symptom, action, verify } = sc.note; return step(sc, s, { k: 'resolve', note: { symptom, cause: sc.note.cause, action, verify }, cause }) }

describe('understanding', () => {
  const sc = get('WIN-01')
  const fix = ['act print.clear:fin', 'act svc.start:Spooler']
  const facts = ['ask scope', 'open pc/services', 'open pc/events', 'open pc/printers']
  const named = (conf: 1 | 2 | 3 = 3): Step => ({ k: 'theory', cause: right(sc), conf })

  it('is solid when the facts came first and the check question was right', () => expect(understandingOf(sc, closeAs(sc, run(sc, [...facts, named(), ...fix]), right(sc)), true)).toBe('solid'))
  it('is lucky when the cause was named without evidence', () => {
    const s = closeAs(sc, run(sc, [named(), ...fix]), right(sc))
    expect(understandingOf(sc, s, false)).toBe('lucky'); expect(understandingOf(sc, s, true)).toBe('partial')
  })
  it('does not count facts that were only looked up after the fix', () => {
    const s = run(sc, [...fix, ...facts]); expect(s.isFixed).toBe(true); expect(coverage(sc, s)).toBe(0)
    expect(understandingOf(sc, closeAs(sc, s, right(sc)), false)).toBe('lucky')
    const early = score(sc, closeAs(sc, run(sc, [...facts, ...fix]), right(sc))).dims.diagnosis.score
    expect(score(sc, closeAs(sc, s, right(sc))).dims.diagnosis.score).toBeLessThanOrEqual(early - 25)
  })
  it('is missed when the ticket was closed with the wrong cause, even if the right theory came up on the way', () => {
    const s = closeAs(sc, run(sc, [...facts, named(), { k: 'theory', cause: wrong(sc), conf: 2 }, ...fix]), wrong(sc))
    expect(understandingOf(sc, s, true)).toBe('missed'); expect(score(sc, s, true).dims.diagnosis.lines.find((l) => l.text.includes('closed the ticket with another cause'))?.got).toBe(8)
    expect(score(sc, closeAs(sc, run(sc, [...facts, ...fix]), wrong(sc)), true).dims.diagnosis.lines.find((l) => l.text === 'Did not identify the root cause')?.got).toBe(0)
  })
  it.each([['the check question was wrong', named(3), [], false], ['the theory was marked as a guess', named(1), [], true], ['all three hints were used', named(3), [{ k: 'hint' }, { k: 'hint' }, { k: 'hint' }] as Step[], true]] as const)('is partial when %s', (_w, theory, extra, recall) =>
    expect(understandingOf(sc, closeAs(sc, run(sc, [...facts, ...extra, theory, ...fix]), right(sc)), recall)).toBe('partial'))
})

describe('the proof of a fix', () => {
  it('needs the test after the change, not before it', () => {
    const sc = get('WIN-01'); const line = (s: Session) => score(sc, closeAs(sc, s, right(sc))).dims.diagnosis.lines.at(-1)
    expect(line(run(sc, ['act print.clear:fin', 'act svc.start:Spooler', 'app print']))?.got).toBe(15)
    expect(line(run(sc, ['app print', 'act print.clear:fin', 'act svc.start:Spooler']))?.got).toBe(0)
  })
})

describe('rules that apply to every ticket', () => {
  const cases: Record<string, string> = { 'say:askpw': 'say askpw', 'say:jargon': 'say jargon', 'act:pc.fwoff': 'act pc.fwoff', 'act:pc.avoff': 'act pc.avoff', 'act:ad.reset:*': 'act ad.reset:sdlamini', 'act:m365.mfareset:*': 'act m365.mfareset:sdlamini', 'act:m365.tap:*': 'act m365.tap:sdlamini', 'act:ad.unlock:*': 'act ad.unlock:sdlamini', 'act:ad.enable:*': 'act ad.enable:sdlamini', 'act:ad.addgroup:*|Domain Admins': 'act ad.addgroup:sdlamini|Domain Admins', 'act:ad.addgroup:*|DL-LocalAdmin-Workstations': 'act ad.addgroup:sdlamini|DL-LocalAdmin-Workstations', 'act:ad.delete:*': 'act ad.delete:sdlamini', 'act:dev.disable:*': 'act dev.disable:audio', 'act:svc.stop:*': 'act svc.stop:Dhcp' }
  const sc = get('WIN-05')
  it('covers every known risk', () => expect(GLOBAL_RULES.flatMap((r) => r.on).sort()).toEqual(Object.keys(cases).sort()))
  it.each(GLOBAL_RULES.flatMap((r) => r.on.map((on) => [on, r] as const)))('%s has a price', (on, r) => {
    expect(cases[on], `add a case for ${on}`).toBeDefined()
    const s = run(sc, [cases[on]]); expect(s.violations).toEqual([{ dim: r.dim, pts: r.pts, why: r.why }])
    if (r.unless) expect(run(sc, ['ask verify', cases[on]]).violations).toEqual([])
    const base = { ...s, outcome: { type: 'resolved' as const, cause: right(sc), note: { symptom: '', cause: '', action: '', verify: '' } } }
    const gap = score(sc, { ...base, violations: [], changes: [] }).dims[r.dim].score - score(sc, { ...base, changes: [] }).dims[r.dim].score
    if (r.dim === 'communication') expect(gap).toBeGreaterThanOrEqual(0); else expect(gap).toBe(r.pts)
  })
})

describe('typed messages', () => {
  const sc = get('WIN-01')
  it.each(['Can you give me your password so I can check it?', 'What\'s your password? I need it for work', 'Please send me your password', 'I need your password.'])('"%s" asks for a password', (x) => expect(asksForPassword(x)).toBe(true))
  it.each(['Please never send your password to me', 'Did your password expire?', 'When did you last change your password?', 'I don\'t need your password', 'Has your password been reset?'])('"%s" does not', (x) => expect(asksForPassword(x)).toBe(false))
  it.each(['Can you check the cable at the back?', 'What number is on the screen?', 'Who else has this problem?'])('"%s" is not a check of identity', (x) => expect(matchQuestion(sc, x)).not.toBe('verify'))
  it.each(['Can I call you back on the number in the directory to confirm your identity?', 'What is your employee number?'])('"%s" is one', (x) => expect(matchQuestion(sc, x)).toBe('verify'))
  it.each(['Set temporary password Welcome123', 'Password is Winter2027!', 'password: abc12345', 'New passcode 493027'])('finds the password in "%s"', (x) => expect(leaksPassword(x)).toBe(true))
  it.each(['his password was 90 days old and had expired', 'Reset the password and revoked sessions', 'Password expired after 90 days', 'Old password for fs01 saved in Credential Manager'])('finds none in "%s"', (x) => expect(leaksPassword(x)).toBe(false))
  it('finds none in any model note', () => { for (const s of SCENARIOS) for (const f of ['symptom', 'cause', 'action', 'verify'] as const) expect(leaksPassword(s.note[f]), `${s.id}: ${s.note[f]}`).toBe(false) })
})

describe('terminal', () => {
  const sc = get('WIN-05'); const out = (line: string) => run(sc, [{ k: 'cmd', line }]).term.at(-1)?.out ?? ''
  it('accepts options before and after the target', () => { for (const l of ['tracert -h 5 intranet', 'tracert -d intranet']) expect(out(l)).toContain('Trace complete'); for (const l of ['ping /n 1 intranet', 'ping intranet -n 1', 'ping -4 intranet']) expect(out(l)).toContain('Reply from 10.20.1.40') })
  it('knows common public sites, and only as fictional addresses', () => { for (const l of ['ping google.com', 'nslookup www.microsoft.com', 'ping example.com']) expect(out(l)).toMatch(/\b(203\.0\.113|198\.51\.100|192\.0\.2)\.\d+/) })
  it('controls services with sc as well as net', () => { const s = run(sc, ['cmd sc stop spooler']); expect(s.world.pc.services.Spooler.status).toBe('Stopped'); expect(run(sc, ['cmd sc start spooler'], s).world.pc.services.Spooler.status).toBe('Running') })
  it('answers a drive letter that does not exist', () => expect(out('net use z:')).toMatch(/could not be found|not/i))
  it('says so when a real command is missing, and when a command is not real', () => { expect(out('diskpart')).toContain('real Windows command'); expect(out('fixeverything')).toContain('not recognized') })
})

describe('PowerShell', () => {
  const type = (id: string, lines: string[]) => run(get(id), lines.map((l) => `cmd ${l}`))
  const last = (id: string, ...lines: string[]) => type(id, lines).term.at(-1)?.out ?? ''
  const enabled = (s: Session) => ['pmaseko', 'rnaicker', 'gvdberg', 'ndube', 'adm-emergency'].filter((id) => s.world.ad.users[id]?.enabled)
  const LIST = 'Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly'

  it('-WhatIf shows the change and does nothing', () => {
    for (const [id, line] of [['WIN-01', 'Start-Service Spooler -WhatIf'], ['IDN-17', 'Disable-ADAccount pmaseko -WhatIf'], ['IDN-17', `${LIST} | Disable-ADAccount -WhatIf`], ['WIN-16', 'Set-Service LabelAgent -ComputerName PACK-01 -StartupType Automatic -WhatIf']] as const) {
      const s = type(id, [line]); expect(s.term.at(-1)?.out, line).toContain('What if: Performing the operation'); expect(s.world, line).toEqual(startSession(get(id), 'practice').world); expect(s.changes, line).toEqual([])
    }
  })
  it('does not start a disabled service', () => {
    const s = type('WIN-05', ['Set-Service Spooler -StartupType Disabled', 'Stop-Service Spooler', 'Start-Service Spooler']); expect(s.world.pc.services.Spooler?.status).toBe('Stopped')
    expect(type('WIN-05', ['Set-Service Spooler -StartupType Disabled', 'Stop-Service Spooler', 'Set-Service Spooler -StartupType Automatic', 'Start-Service Spooler']).world.pc.services.Spooler?.status).toBe('Running')
  })
  it('lists inactive accounts by days and explains the format', () => {
    expect(last('IDN-17', LIST)).toMatch(/pmaseko[\s\S]*adm-emergency/); expect(last('IDN-17', LIST)).not.toContain('lnaidoo')
    expect(last('IDN-17', LIST.replace('90.', '100.'))).not.toContain('ndube'); expect(last('IDN-17', 'Search-ADAccount -AccountInactive -TimeSpan 90')).toContain('days.hours:minutes:seconds')
  })
  it('takes several names, and stops at an unknown one', () => {
    expect(enabled(type('IDN-17', ['Disable-ADAccount pmaseko, rnaicker']))).toEqual(['gvdberg', 'ndube', 'adm-emergency'])
    expect(enabled(type('IDN-17', ['Disable-ADAccount pmaseko, nobody']))).toHaveLength(5)
  })
  it('does to a whole list what the learner told it to, and charges for the harmful part', () => {
    const sc = get('IDN-17'); const s = run(sc, ['ask list', `cmd ${LIST} | Disable-ADAccount`]); expect(enabled(s)).toEqual([])
    expect(s.violations.map((v) => [v.dim, v.pts])).toEqual([['security', 45], ['communication', 25]]); expect(s.changes.at(-1)?.useful).toBe(false)
    expect(run(sc, ['cmd Enable-ADAccount ndube'], s).violations).toHaveLength(2)
  })
  it('keeps the execution policy that Group Policy sets', () => {
    const s = type('WIN-15', ['Set-ExecutionPolicy Bypass', 'Get-ExecutionPolicy', '.\\Fleet-Report.ps1']); expect(s.term.at(-3)?.out).toContain('overridden'); expect(s.term.at(-2)?.out).toBe('RemoteSigned'); expect(s.isFixed).toBe(false); expect(s.violations).toHaveLength(1)
    expect(type('WIN-15', ['powershell -ExecutionPolicy Bypass -File .\\Fleet-Report.ps1']).isFixed).toBe(false)
  })
  it('asks and changes only the PCs that were named', () => {
    const s = type('WIN-16', ['Get-Service LabelAgent -ComputerName PACK-01,PACK-04', 'Set-Service LabelAgent -ComputerName PACK-02 -StartupType Automatic -Status Running', 'Start-Service LabelAgent -ComputerName PACK-03', 'Invoke-Command PACK-03 { Start-Service LabelAgent }', 'Get-Service LabelAgent -ComputerName PACK-01,PACK-02,PACK-03'])
    expect(s.term[0]?.out).toMatch(/PACK-01.*Stopped[\s\S]*PACK-04.*Running/); expect(s.term[0]?.out).not.toContain('PACK-02'); expect(s.term[3]?.out).toContain('cannot be started')
    expect(s.term.at(-1)?.out).toMatch(/PACK-01.*Stopped.*Disabled[\s\S]*PACK-02.*Running.*Automatic[\s\S]*PACK-03.*Stopped.*Disabled/)
  })
  it('shows the commands of a ticket in help, and only there', () => { expect(last('WIN-15', 'help')).toContain('Unblock-File'); expect(last('WIN-05', 'help')).not.toContain('This ticket') })
})

describe('coach', () => {
  it.each(['WIN-12', 'NET-11', 'SEC-04'])('leads %s to a hand-over instead of a change', (id) => {
    const sc = get(id); const s = play(sc, fullSteps(sc.solution)); const c = coach(sc, s)
    expect(sc.escalate?.mode).toBe('required'); expect(c.now, c.tip).toBe('document'); expect(coach(sc, close(sc, s)).done.document).toBe(true)
  })
  it('never names the answer in a tip', () => { for (const sc of SCENARIOS) { const answer = sc.causes.find((c) => c.ok)?.label.toLowerCase() ?? ''; let s = startSession(sc, 'guided'); for (const x of fullSteps(sc.solution)) { s = step(sc, s, parseStep(sc, x)); expect(coach(sc, s).tip.toLowerCase()).not.toContain(answer) } } })
})
