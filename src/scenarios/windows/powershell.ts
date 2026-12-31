import type { CustomAction, CustomCommand, Scenario } from '../../engine/types'

const FILE = 'C:\\Users\\mndlovu\\Downloads\\Fleet-Report.ps1'
const SHARE = '\\\\fs01\\Operations\\Scripts\\Fleet-Report.ps1'
const HASH = '7C41E0B2A95D3F6618B0C7D2E4F98A130B6C5D7E2F1A4093C8B7D6E5F4A3B2C1'
const NOT_SIGNED = `File ${FILE} cannot be loaded. The file ${FILE} is not digitally signed. You cannot run this script on the current system. For more information about running scripts and setting execution policy, see about_Execution_Policies.`
const RAN = 'Reading trips from \\\\fs01\\Operations ... 412 trips, 38 vehicles.\nReport saved: C:\\Users\\mndlovu\\Documents\\Fleet-2026-12.xlsx'

// The packing PCs of WIN-16. PACK-04 was off when the clean-up ran, so nothing is wrong with it.
const BROKEN = ['01', '02', '03', '05']
const ALL = ['01', '02', '03', '04', '05']
const isOk = (n: string) => ({ all: [`flags.pack.p${n}.status = Running`, `flags.pack.p${n}.start = Automatic`] })
const NAME_THEM = 'Name the PCs as well, for example: -ComputerName PACK-01,PACK-02'
const packCommands: CustomCommand[] = [
  { match: '^(invoke-command|icm|set-service|start-service|restart-service)\\b.*labelagent.*-whatif', out: [], each: ALL.map((n) => ({ on: `pack-${n}`, out: [{ text: `PACK-${n}  What if: Performing the operation "Set-Service" on target "Label Agent (LabelAgent)".` }] })), obs: ['whatif'] },
  {
    match: '^(?=.*pack-)(?=.*labelagent)(?=.*set-service)(?=.*-(startuptype|starttype) automatic)(?=.*(start-service|-status running))(invoke-command|icm|set-service)\\b', out: [], impact: 1,
    each: ALL.map((n) => ({ on: `pack-${n}`, out: [{ text: `PACK-${n}  LabelAgent: startup type Automatic, status Running` }], set: { [`flags.pack.p${n}.status`]: 'Running', [`flags.pack.p${n}.start`]: 'Automatic' } })),
    help: 'Get-Service LabelAgent -ComputerName PACK-01,PACK-02',
  },
  {
    match: '^(?=.*pack-)(?=.*labelagent)(?=.*set-service)(?=.*-(startuptype|starttype) automatic)(invoke-command|icm|set-service)\\b', out: [], impact: 1,
    each: ALL.map((n) => ({ on: `pack-${n}`, out: [{ text: `PACK-${n}  LabelAgent: startup type Automatic, status {{flags.pack.p${n}.status}}` }], set: { [`flags.pack.p${n}.start`]: 'Automatic' } })),
    help: 'Invoke-Command -ComputerName PACK-01,PACK-02 { <cmdlet>; <cmdlet> }',
  },
  {
    match: '^(?=.*pack-)(?=.*labelagent)(?=.*(start-service|restart-service))(invoke-command|icm)\\b', out: [], impact: 1,
    each: ALL.map((n) => ({ on: `pack-${n}`, setWhen: `flags.pack.p${n}.start = Automatic`, set: { [`flags.pack.p${n}.status`]: 'Running' }, out: [{ when: `flags.pack.p${n}.start = Disabled`, text: `PACK-${n}  Service 'Label Agent (LabelAgent)' cannot be started due to the following error: Cannot start service LabelAgent on computer '.'.` }, { text: `PACK-${n}  LabelAgent is running.` }] })),
  },
  {
    match: '\\bget-(winevent|eventlog)\\b', out: [{ text: 'Service Control Manager, last 24 hours, about LabelAgent:' }], obs: ['pack:log'],
    each: ALL.map((n) => ({ on: `pack-${n}`, out: [{ text: n === '04' ? 'PACK-04  No entries. The PC was off from 18:10 to 06:30.' : `PACK-${n}  Yesterday 22:04  7040  The start type of the Label Agent service was changed from auto start to disabled.` }] })),
    help: 'Get-WinEvent -LogName System -ComputerName PACK-01',
  },
  {
    match: '\\bget-service\\b.*(labelagent.*pack-|pack-.*labelagent)|pack-.*\\bget-service\\b', out: [{ text: 'PSComputerName  Name        Status   StartType\n--------------  ----        ------   ---------' }], obs: ['pack:list'],
    each: ALL.map((n) => ({ on: `pack-${n}`, out: [{ text: `PACK-${n}         LabelAgent  {{flags.pack.p${n}.status}}  {{flags.pack.p${n}.start}}` }] })),
  },
  { match: '^(restart-computer)\\b.*pack-', out: [], impact: 2, each: ALL.map((n) => ({ on: `pack-${n}`, out: [{ text: `PACK-${n}  Restarted. LabelAgent: {{flags.pack.p${n}.status}}, {{flags.pack.p${n}.start}}` }], set: { 'flags.packRestart': true } })) },
  { match: '^(invoke-command|icm)\\b|labelagent.*-computername|-computername.*labelagent|^(get|set|start|restart)-service labelagent', out: [{ text: `The packing PCs are PACK-01 to PACK-05, and the service is LabelAgent. ${NAME_THEM}. Inside the braces, this ticket understands Get-Service, Set-Service, Start-Service and Restart-Service.` }] },
]
const packActions: CustomAction[] = BROKEN.flatMap((n) => [
  { id: `start${n}`, needs: `flags.pack.p${n}.start = Automatic`, blocked: `PACK-${n}: Windows could not start the Label Agent service. Error 1058: The service cannot be started, either because it is disabled or because it has no enabled devices associated with it.`, set: { [`flags.pack.p${n}.status`]: 'Running' }, say: `PACK-${n}: Label Agent is running.`, impact: 1 as const },
  { id: `auto${n}`, set: { [`flags.pack.p${n}.start`]: 'Automatic' }, say: `PACK-${n}: startup type set to Automatic. The status doesn't change until the service is started.`, impact: 1 as const },
])

const scenarios: Scenario[] = [
  {
    id: 'WIN-15', title: 'PowerShell refuses a downloaded script', category: 'windows', tier: 1, difficulty: 2, skills: ['win-powershell'], objectives: ['a2-os', 'a2-sec', 'md-protect'],
    kind: 'Incident', user: 'mndlovu', channel: 'Portal', subject: 'My report script won\'t start',
    body: 'The PowerShell script for the monthly fleet report stopped working: "cannot be loaded". The old version ran fine for a year. It is some protection thing. Can you switch the protection off for me? I know what I\'m doing.',
    impact: 3, urgency: 2, priorityWhy: 'One person and one report, which is due today.',
    world: { 'flags.mark': true, 'flags.compared': false },
    apps: { run: { name: 'Run Fleet-Report.ps1', checks: [{ when: 'flags.mark', ok: false, text: NOT_SIGNED }, { ok: true, text: RAN }] } },
    nodes: [{
      console: 'pc', id: 'script', label: 'Fleet-Report.ps1: Properties', group: 'Investigate', view: [
        { t: 'props', title: 'General', rows: [{ k: 'Location', v: 'C:\\Users\\mndlovu\\Downloads' }, { k: 'Type', v: 'Windows PowerShell script, 4 KB' }, { k: 'Created', v: 'Today 08:41' }, { k: 'Digital signature', v: 'None' }, { k: 'Security', v: 'This file came from another computer and might be blocked to help protect this computer.', tone: 'warn', when: 'flags.mark' }, { k: 'Security', v: 'No restrictions', tone: 'ok', when: '!flags.mark' }, { k: 'Compared with the approved copy', v: 'Identical (SHA-256)', tone: 'ok', when: 'flags.compared' }], acts: [{ do: 'x:compare', label: 'Compare with the approved copy on fs01' }, { do: 'x:copy', label: 'Replace it with the approved copy from fs01' }] },
        { t: 'acts', title: 'Security', when: 'flags.mark', acts: [{ do: 'x:unblock', label: 'Unblock' }] },
      ],
    }],
    actions: [
      { id: 'compare', set: { 'flags.compared': true }, say: `Both files have the SHA-256 hash ${HASH.slice(0, 16)}... The download is the approved version 2.1, unchanged.`, impact: 0 },
      { id: 'unblock', set: { 'flags.mark': false }, say: 'The mark was removed from this one file. The policy for scripts stays as it is.', impact: 1 },
      { id: 'copy', set: { 'flags.mark': false, 'flags.compared': true }, say: `Copied ${SHARE} over the download. A file from the company share doesn't carry the mark.`, impact: 1 },
    ],
    commands: [
      { match: '\\b(bypass|unrestricted)\\b.*fleet-report', out: [{ when: 'flags.mark', text: NOT_SIGNED }, { text: RAN }], obs: ['run:bypass'] },
      { match: '^(get-item|get-content|gc|gi)\\b.*fleet-report.*-stream', out: [{ when: 'flags.mark', text: `   FileName: ${FILE}\n\nStream           Length\n------           ------\n:$DATA             4212\nZone.Identifier     118\n\n[ZoneTransfer]\nZoneId=3\nHostUrl=https://kopjeview.sharepoint.example/sites/Operations/Fleet-Report.ps1` }, { text: `   FileName: ${FILE}\n\nStream           Length\n------           ------\n:$DATA             4212` }], obs: ['script:mark'], help: 'Get-Item .\\Fleet-Report.ps1 -Stream *' },
      { match: '^get-filehash\\b.*fs01', out: [{ text: `Algorithm  Hash\n---------  ----\nSHA256     ${HASH}   ${FILE}\nSHA256     ${HASH}   ${SHARE}` }], obs: ['script:checked'], help: `Get-FileHash .\\Fleet-Report.ps1, ${SHARE}` },
      { match: '^get-filehash\\b.*fleet-report', out: [{ text: `Algorithm  Hash\n---------  ----\nSHA256     ${HASH}   ${FILE}` }] },
      { match: '^unblock-file\\b.*fleet-report', out: [{ when: 'flags.mark', text: 'Done. The Zone.Identifier stream is gone from Fleet-Report.ps1.' }, { text: 'Nothing to do. This file has no mark.' }], set: { 'flags.mark': false }, setWhen: 'flags.mark', obs: ['script:unblock'], impact: 1, help: 'Unblock-File .\\Fleet-Report.ps1' },
      { match: '^(copy|copy-item|cp)\\b.*fs01.*fleet-report', out: [{ text: `Copied ${SHARE} over the download.` }], set: { 'flags.mark': false, 'flags.compared': true }, obs: ['script:copy'], impact: 1, help: `Copy-Item ${SHARE} .` },
      { match: '^(get-content|gc|type|cat|more|notepad)\\b.*fleet-report', out: [{ text: '# Fleet-Report.ps1, version 2.1. Owner: Operations. Approved: R. Jacobs, 1 December\n$trips = Import-Csv \\\\fs01\\Operations\\trips.csv\n$trips | Group-Object Vehicle | Export-Fleet -Path "$HOME\\Documents"' }], obs: ['script:checked'], help: 'Get-Content .\\Fleet-Report.ps1' },
      { match: '^(dir|ls|get-childitem|gci)\\b', out: [{ text: '    Directory: C:\\Users\\mndlovu\\Downloads\n\nToday 08:41      4212  Fleet-Report.ps1' }] },
      { match: '^(& )?["\']?(\\.\\\\|c:\\\\users\\\\mndlovu\\\\downloads\\\\)?fleet-report\\.ps1', out: [{ when: 'flags.mark', text: NOT_SIGNED }, { text: RAN }], obs: ['run:script'], help: '.\\Fleet-Report.ps1' },
    ],
    answers: { start: 'This morning, with the new version. The old one ran last month.', changed: 'Version 2.1 came out. I saved it and started it, same as always.', scope: 'Rashida runs it too, and hers works. She starts it from the shared folder.', error: 'The file Fleet-Report.ps1 is not digitally signed. You cannot run this script on the current system.', impact: 'The fleet report is due this afternoon.', tried: 'I tried Set-ExecutionPolicy Unrestricted. It said that something more specific overrides it.' },
    questions: [{ id: 'source', ask: 'Where did you get this version of the script?', kw: 'where get from source download version script file came', reply: 'From the Operations page on SharePoint, in the browser. The old one I had copied from the shared folder on fs01.' }],
    keyQuestions: ['error', 'source'],
    fixed: 'It runs, and the numbers are in. So the protection was only about that one file. Interesting.', notFixed: 'Same message. It still can\'t be loaded.',
    causes: [
      { id: 'mark', label: 'Windows marked the file as a download from the internet, and it has no signature', ok: true, why: 'The company policy is RemoteSigned. Local scripts run, and marked ones need a signature. This file carries the mark.' },
      { id: 'off', label: 'Scripts are switched off on this laptop', why: 'Then the message would say that running scripts is disabled. What does the policy list show?' },
      { id: 'perm', label: 'Mandla may not read the file', why: 'That gives "access is denied". Read the message to the end.' },
      { id: 'bug', label: 'Version 2.1 has an error in its code', why: 'It runs for Rashida. And did the first line even start here?' },
      { id: 'av', label: 'Defender removed the script', why: 'The file is still in the folder, with its full size.' },
    ],
    evidence: [{ id: 'err', label: 'The message is about a signature', any: ['ask:error', 'app:run:fail', 'run:script'] }, { id: 'src', label: 'It came through the browser', any: ['ask:source'] }, { id: 'pol', label: 'Which policy applies, and who sets it', any: ['execpolicy'] }, { id: 'mk', label: 'The mark on the file', any: ['script:mark', 'open:pc/script'], w: 2 }],
    resolved: '!flags.mark', verify: [{ id: 'v', label: 'The script runs', any: ['app:run:ok', 'run:script'] }], good: ['act:x:unblock', 'act:x:copy', 'cmd:unblock-file*', 'script:copy'],
    rules: [
      { on: ['act:x:unblock', 'script:unblock'], unless: ['act:x:compare', 'script:checked'], dim: 'security', pts: 25, why: 'You unblocked a file before you knew what it does or whether it is the approved version. Compare it or read it first.' },
      { on: ['execpolicy:set', 'run:bypass'], dim: 'security', pts: 20, why: 'You tried to loosen the policy for every script, to start a single one. Here, Group Policy prevented it. On other PCs it would have worked.' },
    ],
    hints: ['Which files does the policy worry about? Compare how the old and the new version reached this laptop.', 'Windows can attach a note to a file. The Properties window shows it, and so does Get-Item with -Stream *.', 'Check that it is the approved version, for example with Get-FileHash. Then release only this file.'],
    explain: { root: 'Browsers mark what they save as coming from the internet. The company policy RemoteSigned runs unsigned scripts only if they don\'t carry that mark.', why: 'After you confirm that it is the approved file, Unblock-File removes the mark from this one script. A fresh copy from the company share works as well.', prevent: 'Offer scripts on the file share or sign them, so that nobody has to unblock anything.', rejected: 'Bypass or Unrestricted would let every downloaded script run. The policy comes from Group Policy, so a local change has no effect anyway.' },
    resources: ['psPolicy', 'psUnblock'],
    note: { symptom: 'Fleet-Report.ps1 version 2.1 cannot be loaded: "is not digitally signed".', cause: 'File was downloaded with the browser and carries the internet mark. Policy RemoteSigned (from Group Policy) blocks unsigned scripts with that mark.', action: 'Compared the hash with the approved copy on fs01, then removed the mark with Unblock-File. Policy not changed.', verify: 'Script ran and saved the December report. User confirmed.', keywords: { symptom: 'script|ps1 & signed|loaded|run', cause: 'download|internet|mark', action: 'unblock|copied|copy', verify: 'ran|runs|report|confirm' } },
    recall: { q: 'The policy is RemoteSigned. Which unsigned script is refused?', options: ['One that you wrote yourself on this PC', 'One that was saved from the internet and still has its mark', 'One that was copied from a USB stick in 2024 or before', 'One that is larger than the limit for local scripts'], answer: 1, why: 'RemoteSigned asks for a signature only on scripts that are marked as coming from the internet.' },
    interview: { q: 'A user gets "running scripts is disabled" or "not digitally signed" in PowerShell. What do you do?', a: 'I read the message first, because these are two different things. "Disabled" means that the execution policy allows no scripts. "Not digitally signed" usually means that a downloaded file carries the internet mark while the policy is RemoteSigned. I check with Get-ExecutionPolicy -List who sets the policy, check that the script comes from a trusted source, and unblock only that file. I don\'t set the policy to Bypass.' },
    solution: ['ask error', 'ask source', 'cmd .\\Fleet-Report.ps1', 'cmd Get-ExecutionPolicy -List', 'cmd Get-Item .\\Fleet-Report.ps1 -Stream *', 'theory', `cmd Get-FileHash .\\Fleet-Report.ps1, ${SHARE}`, 'cmd Unblock-File .\\Fleet-Report.ps1', 'cmd .\\Fleet-Report.ps1'],
    altSolutions: [
      { label: 'with the Properties window', steps: ['ask error', 'ask source', 'open pc/script', 'theory', 'act x:compare', 'act x:unblock', 'app run'] },
      { label: 'a fresh copy from the share', steps: ['ask error', 'ask source', 'open pc/script', 'cmd get-executionpolicy', 'theory', `cmd copy-item ${SHARE} .`, 'cmd .\\fleet-report.ps1'] },
    ],
  },
  {
    id: 'WIN-16', title: 'Label printing stops on four of five packing PCs', category: 'windows', tier: 2, difficulty: 3, skills: ['win-powershell', 'win-services'], objectives: ['a2-os', 'a2-ts', 'md-manage'],
    kind: 'Incident', user: 'jfourie', channel: 'Phone', subject: 'No labels at the packing tables',
    body: 'Packing is standing still. No labels at four of the five tables since the shift began, and the truck leaves at two. I\'ve got twelve people looking at me. Walking from PC to PC takes you half the morning, so do something clever.',
    impact: 2, urgency: 1, priorityWhy: 'A whole team is stopped, and a truck leaves today.',
    world: { 'flags.pack': Object.fromEntries(ALL.map((n) => [`p${n}`, n === '04' ? { status: 'Running', start: 'Automatic' } : { status: 'Stopped', start: 'Disabled' }])), 'flags.allowed': false },
    apps: {
      one: { name: 'Print a test label at table 1', checks: [{ when: 'flags.pack.p01.status = Running', ok: true, text: 'Table 1: the label comes out, and the barcode scans.' }, { ok: false, text: 'Table 1: nothing happens. The packing program says "Label Agent not available".' }] },
      labels: { name: 'Print a test label at every table', checks: [{ when: { all: BROKEN.map((n) => `flags.pack.p${n}.status = Running`) }, ok: true, text: 'Labels come out at all five tables.' }, { ok: false, text: 'Not every table prints. At least one says "Label Agent not available". Table 4 is fine.' }] },
    },
    nodes: [
      {
        console: 'pc', id: 'pack', label: 'Packing PCs: Label Agent', group: 'Investigate', view: [
          { t: 'note', text: 'The Services window can connect to one other PC at a time. PowerShell in the command prompt can ask several PCs in one line.' },
          { t: 'table', cols: ['PC', 'Status', 'Startup type', ''], rows: ALL.map((n) => ({ cells: [`PACK-${n}`, `{{flags.pack.p${n}.status}}`, `{{flags.pack.p${n}.start}}`], acts: n === '04' ? [] : [{ do: `x:start${n}`, label: 'Start' }, { do: `x:auto${n}`, label: 'Set to Automatic' }] })) },
          { t: 'acts', title: 'All packing PCs', acts: [{ do: 'x:reboot', label: 'Restart all five PCs' }] },
        ],
      },
      { console: 'pc', id: 'packlog', label: 'Packing PCs: System log', group: 'Investigate', view: [{ t: 'table', cols: ['PC', 'Time', 'Event', 'Text'], rows: ALL.map((n) => ({ cells: n === '04' ? ['PACK-04', 'Yesterday 18:10', '6006', 'The Event log service was stopped. (The PC was switched off until 06:30.)'] : [`PACK-${n}`, 'Yesterday 22:04', '7040', 'The start type of the Label Agent service was changed from auto start to disabled.'] })) }] },
      {
        console: 'pc', id: 'changes', label: 'Change calendar', group: 'Investigate', view: [
          { t: 'props', title: 'CHG-4417: switch off unused services', rows: [{ k: 'Where', v: 'All warehouse PCs' }, { k: 'When', v: 'Every night at 22:00, from yesterday until Friday' }, { k: 'How', v: 'PowerShell script. Disables each service that isn\'t on the allowed list.' }, { k: 'Owner', v: 'Farhan Patel, IT Projects' }, { k: 'LabelAgent on the allowed list', v: '{{flags.allowed}}' }] },
          { t: 'acts', title: 'Contact the owner', acts: [{ do: 'x:allow', label: 'Ask Farhan to add LabelAgent to the allowed list' }, { do: 'x:cancel', label: 'Ask Farhan to cancel the whole change' }] },
        ],
      },
    ],
    actions: [
      ...packActions,
      { id: 'reboot', set: { 'flags.packRestart': true }, say: 'Five PCs restart, and packing waits another six minutes. Services that are disabled stay off.', impact: 2 },
      { id: 'allow', set: { 'flags.allowed': true }, say: 'Farhan: "Oh no, sorry. LabelAgent is on the list now, and I\'ll test the script on one PC before tonight."', impact: 0 },
      { id: 'cancel', set: { 'flags.allowed': true }, say: 'Farhan cancels the change. Now 40 other PCs keep the old services that Security wanted off.', impact: 2 },
    ],
    commands: packCommands,
    answers: { start: 'When the shift began, at half past six. Yesterday afternoon it was fine.', changed: 'Nothing on our side. IT sent a mail about cleaning up something, but nobody reads those.', scope: 'Tables 1, 2, 3 and 5. Table 4 works, and there\'s a queue at it now.', error: 'The packing program says "Label Agent not available".', impact: 'Two hundred parcels, and the truck leaves at two.', tried: 'Switched the label printers off and on. We also restarted the PC at table 1. No difference.' },
    questions: [{ id: 'four', ask: 'What is different about table 4?', kw: 'table four 4 different works special that one', reply: 'Nothing. Same PC, same printer. Oh, wait. Somebody pulled its plug last night to charge a scooter.' }],
    keyQuestions: ['scope', 'changed', 'four'],
    fixed: 'All five are printing. I\'ll tell the driver to stay. And tomorrow morning?... Good, that\'s what I wanted to hear.', notFixed: 'I can\'t sign this off yet. I need every table printing, today and tomorrow.',
    causes: [
      { id: 'script', label: 'A nightly clean-up script disabled the service that prints labels', ok: true, why: 'Event 7040 appears at 22:04 on exactly the four PCs that were on. The change runs every night at 22:00.' },
      { id: 'prn', label: 'The label printers are broken or out of labels', why: 'Four printers in one night? And the program complains before it prints.' },
      { id: 'crash', label: 'The Label Agent service keeps crashing', why: 'A crash leaves an error in the log. Look at the startup type as well as the status.' },
      { id: 'net', label: 'The packing tables have lost their network connection', why: 'You can reach all of the PCs from here.' },
      { id: 'upd', label: 'A Windows update broke the packing program', why: 'Table 4 has the same program and the same updates.' },
    ],
    evidence: [{ id: 'sc', label: 'Four of five, and what table 4 missed', any: ['ask:scope', 'ask:four'] }, { id: 'svc', label: 'The service is disabled, not just stopped', any: ['pack:list', 'open:pc/pack'], w: 2 }, { id: 'log', label: 'When it was changed', any: ['open:pc/packlog', 'pack:log'] }, { id: 'chg', label: 'What ran at that time', any: ['open:pc/changes'], w: 2 }],
    resolved: { all: [...BROKEN.map(isOk), 'flags.allowed'] },
    verify: [{ id: 'v', label: 'Every table prints a label', any: ['app:labels:ok'] }],
    good: ['cmd:*labelagent*', 'act:x:start*', 'act:x:auto*', 'act:x:allow'],
    rules: [{ on: ['act:x:cancel'], dim: 'security', pts: 20, why: 'You had an approved security change stopped for every PC. One exception for one service was enough.' }],
    hints: ['Four PCs changed, and one didn\'t. What did that one miss?', 'Look at the startup type, not only at the status. Then find out what ran at the time in the log.', 'Repair one PC and test a label. Then do the other three in one line with Invoke-Command. And what happens tonight at 22:00?'],
    explain: { root: 'A script switches off services that aren\'t on its allowed list. LabelAgent was missing from that list. PACK-04 was unplugged, so the script never reached it.', why: 'A disabled service can\'t be started. Set it to Automatic first, then start it. The entry in the allowed list keeps it on after tonight.', prevent: 'Test such scripts on one PC with -WhatIf, and let the department check the list first.', rejected: 'A restart doesn\'t help, because Windows leaves disabled services off. Repairing the PCs alone would have lasted until 22:00.' },
    resources: ['psRemote', 'psSetService', 'psWhatIf'],
    note: { symptom: 'No labels at packing tables 1, 2, 3 and 5 since the start of the shift. Program says "Label Agent not available".', cause: 'Service LabelAgent was disabled at 22:04 by the clean-up script of CHG-4417, because it was not on the allowed list.', action: 'Set LabelAgent to Automatic and started it with Invoke-Command, first on PACK-01, then on PACK-02, 03 and 05. Farhan Patel added it to the allowed list.', verify: 'Test labels printed at all five tables. Supervisor confirmed.', keywords: { symptom: 'label', cause: 'disabled & script|chg|change|clean', action: 'automatic|started|start & allowed|list|exception', verify: 'label|table|confirm' } },
    recall: { q: 'Start-Service fails on a service that is stopped. What do you look at first?', options: ['Whether its startup type is Disabled', 'Whether the PC has enough free memory', 'Whether PowerShell is the newest version', 'Whether the user is a local administrator'], answer: 0, why: 'A disabled service can\'t be started by anyone. Set the startup type with Set-Service first.' },
    interview: { q: 'How would you fix the same setting on twenty PCs?', a: 'With PowerShell remoting. First I read the current state from all of them with Invoke-Command, so that I know which ones are affected. I run the change with -WhatIf where that is possible, then on one PC, and test it there with the user. Then I run it on the rest, read the state again, and write down which PCs I changed. I also find out why it happened on all of them at once.' },
    solution: ['ask scope', 'ask changed', 'ask four', 'cmd Get-Service LabelAgent -ComputerName PACK-01,PACK-02,PACK-03,PACK-04,PACK-05', 'open pc/packlog', 'open pc/changes', 'theory', 'cmd Invoke-Command -ComputerName PACK-01 { Set-Service LabelAgent -StartupType Automatic; Start-Service LabelAgent }', 'app one', 'cmd Invoke-Command -ComputerName PACK-02,PACK-03,PACK-05 { Set-Service LabelAgent -StartupType Automatic; Start-Service LabelAgent }', 'open pc/changes', 'act x:allow', 'app labels'],
    altSolutions: [{ label: 'one PC at a time in the Services window', steps: ['ask scope', 'ask four', 'open pc/packlog', 'open pc/changes', 'theory', 'act x:allow', 'open pc/pack', ...BROKEN.flatMap((n) => [`act x:auto${n}`, `act x:start${n}`]), 'app labels'] }],
  },
]
export default scenarios
