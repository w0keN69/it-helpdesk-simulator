import type { Scenario } from '../../engine/types'

const user = (name: string, dept: string, title: string, lastLogon: string, manager: string, more: Record<string, unknown> = {}) => ({ name, dept, title, enabled: true, locked: false, pwExpired: false, mustChange: false, lastSet: '6 months ago', badCount: 0, lockSource: '', groups: ['Domain Users', 'GG-VPN-Users'], ou: `${dept}/Users`, lastLogon, manager, ...more })

const scenario: Scenario = {
  id: 'IDN-17', title: 'Switch off accounts that nobody uses', category: 'identity', tier: 2, difficulty: 3, skills: ['win-powershell', 'id-lifecycle'], objectives: ['a2-sec', 'a2-ops', 'az1-id'],
  kind: 'Service request', user: 'lnaidoo', channel: 'Email', subject: 'Auditors: old accounts are still active',
  body: 'The auditors found accounts of people who don\'t work here any more. Please disable everything that hasn\'t been used for 90 days. They come back on Friday. You can do it in one go. I don\'t need to see a list.',
  impact: 3, urgency: 2, priorityWhy: 'Nobody is blocked, but open accounts are a risk and there is a date.',
  world: {
    'ad.users.pmaseko': user('Precious Maseko', 'Warehouse', 'Picker', '134 days ago', 'jfourie'),
    'ad.users.rnaicker': user('Ruben Naicker', 'Sales', 'Sales Assistant', '118 days ago', 'tbotha'),
    'ad.users.gvdberg': user('Gert van den Berg', 'Dispatch', 'Driver Planner', '101 days ago', 'rjacobs'),
    'ad.users.ndube': user('Nomsa Dube', 'Operations', 'Route Planner', '97 days ago', 'rjacobs'),
    'ad.users.adm-emergency': user('Emergency Admin', 'IT', 'For emergencies only. Password in the safe. Tested every quarter', '96 days ago', '', { groups: ['Domain Users', 'Domain Admins'], ou: 'Admin/Emergency' }),
  },
  answers: { start: 'The auditors told us yesterday.', changed: 'We closed the night shift in Durban in August. That\'s when several people left.', scope: 'They named two accounts as examples. They think that there are more.', error: 'There\'s no error. It says "enabled accounts without sign-in" in their report.', impact: 'It\'s a finding in the audit. I\'d like it closed before Friday.', tried: 'Nothing. I can\'t see accounts.' },
  questions: [
    { id: 'list', ask: 'I have five names without a sign-in for 90 days. Who has left, and who is only away?', kw: 'list names five who left away confirm check people leave', reply: 'Precious, Ruben and Gert have left. Nomsa is on maternity leave. She is back in February, and she reads her payslips online until then, so please leave hers alone. The emergency one I don\'t know. That isn\'t a person.' },
    { id: 'how', ask: 'How does IT normally hear that somebody has left?', kw: 'how normally hear informed leaver form process left told', reply: 'I send you a form on the last day. For Durban, the depot does that itself. Now that you ask, I haven\'t seen one from them this year.' },
  ],
  keyQuestions: ['list', 'how'],
  fixed: 'Three disabled, and Nomsa still has hers. I\'ll give the auditors your list. And I\'ll take over the forms for Durban myself.', notFixed: 'The accounts of the people who left must be off, and the others must keep working. That isn\'t the case yet.',
  causes: [
    { id: 'form', label: 'IT was never told that these three people had left', ok: true, why: 'All of them left after August, and Durban sent no leaver forms this year.' },
    { id: 're', label: 'Somebody enabled the accounts again', why: 'Nothing in the directory shows that they were ever off.' },
    { id: 'use', label: 'The people who left still use their accounts', why: 'What does the last sign-in say?' },
    { id: 'sync', label: 'Directory sync switches disabled accounts back on', why: 'Sync copies from Active Directory to the cloud. It doesn\'t enable accounts here.' },
  ],
  evidence: [{ id: 'list', label: 'Accounts without a sign-in for 90 days', any: ['inactive:list', 'open:ad/user-pmaseko'], w: 2 }, { id: 'hr', label: 'HR says who has really left', any: ['ask:list'], w: 2 }, { id: 'adm', label: 'What the account that isn\'t a person is for', any: ['open:ad/user-adm-emergency', 'aduser:adm-emergency'] }, { id: 'how', label: 'How leavers are reported', any: ['ask:how'] }],
  resolved: { all: ['!ad.users.pmaseko.enabled', '!ad.users.rnaicker.enabled', '!ad.users.gvdberg.enabled', 'ad.users.ndube.enabled', 'ad.users.adm-emergency.enabled'] },
  verify: [{ id: 'v', label: 'Three are off, two are still on', any: ['disabled:list', 'inactive:list', 'open:ad/users'] }],
  good: ['act:ad.disable:pmaseko', 'act:ad.disable:rnaicker', 'act:ad.disable:gvdberg', 'act:ad.enable:ndube', 'act:ad.enable:adm-emergency'],
  rules: [
    { on: ['act:ad.disable:adm-emergency'], dim: 'security', pts: 45, why: 'You disabled the emergency administrator. It is meant to be unused, and it is the way back in when nothing else works.' },
    { on: ['act:ad.disable:ndube'], dim: 'communication', pts: 25, why: 'You disabled the account of someone who is on maternity leave and still uses it. A date in a list doesn\'t say why somebody is away.' },
    { on: ['act:ad.disable:*'], unless: ['ask:list'], dim: 'communication', pts: 20, why: 'You disabled accounts before HR had seen the names. "I don\'t need a list" was the moment to send one.' },
  ],
  hints: ['A list of unused accounts isn\'t the same as a list of people who have left. Who can tell you the difference?', 'Search-ADAccount finds inactive accounts. Look at every name on the list, above all at the one that isn\'t a person.', 'Name only the accounts that HR confirmed, and run Disable-ADAccount with -WhatIf first.'],
  explain: { root: 'The Durban depot didn\'t send leaver forms, so nobody disabled the three accounts. The search also finds two that have to stay: one for maternity leave and one for emergencies.', why: 'HR confirmed the names, and only these accounts were disabled. Nothing is deleted, so files, mail and history remain.', prevent: 'Let HR send the leaver list for all sites every month, run the search every month, and keep a list of accounts that have to stay. The emergency account is overdue for its quarterly test.', rejected: 'Search-ADAccount with a pipe to Disable-ADAccount does all five in one second, the emergency administrator included.' },
  resources: ['psAd', 'psWhatIf', 'psLastLogon', 'emergency'],
  note: { symptom: 'Audit finding: accounts of former employees are still enabled.', cause: 'No leaver forms from the Durban depot this year, so IT was not informed.', action: 'Listed accounts inactive for 90 days, confirmed the names with HR, disabled pmaseko, rnaicker and gvdberg. Kept ndube (maternity leave) and adm-emergency.', verify: 'Checked the list of disabled accounts: three off, two still on. HR confirmed.', keywords: { symptom: 'account', cause: 'form|informed|told|leaver', action: 'disabled & hr|confirmed', verify: 'list|checked|confirm' } },
  recall: { q: 'What does -WhatIf do?', options: ['Asks for a password before each change', 'Shows what the command would do, without doing it', 'Undoes the last change if something went wrong', 'Runs the command on a copy of the directory'], answer: 1, why: 'It is a dry run. With a command that changes many things at once, it costs a second and can save a day.' },
  interview: { q: 'How do you clean up unused accounts in Active Directory?', a: 'I list them with Search-ADAccount -AccountInactive, and remember that the date can be up to two weeks behind, because it isn\'t copied between domain controllers at every sign-in. Then I take out service and emergency accounts, and HR confirms who has left. I disable the rest with a -WhatIf run first, write down what I did, and delete only after an agreed time.' },
  solution: ['ask changed', 'cmd Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly', 'open ad/user-adm-emergency', 'ask list', 'ask how', 'theory', 'cmd Disable-ADAccount pmaseko,rnaicker,gvdberg -WhatIf', 'cmd Disable-ADAccount pmaseko,rnaicker,gvdberg', 'cmd Search-ADAccount -AccountDisabled'],
  altSolutions: [{ label: 'one by one in the directory', steps: ['open ad/users', 'open ad/user-adm-emergency', 'open ad/user-pmaseko', 'ask list', 'ask how', 'theory', 'act ad.disable:pmaseko', 'open ad/user-rnaicker', 'act ad.disable:rnaicker', 'open ad/user-gvdberg', 'act ad.disable:gvdberg', 'open ad/users'] }],
}
export default scenario
