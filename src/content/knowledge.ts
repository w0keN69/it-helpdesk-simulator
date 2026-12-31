import type { Category, SkillId } from '../engine/types'

// Knowledge base. Original text, written for this simulator. `resources` point to the publisher's own page.

export interface Section { h: string; p?: string; list?: string[]; steps?: string[]; cmds?: { c: string; d: string }[] }
export interface Article { id: string; title: string; topic: Category | 'service'; skills: SkillId[]; summary: string; sections: Section[]; resources: string[] }

export const TOPICS: { id: Article['topic']; label: string }[] = [
  { id: 'service', label: 'Working on the desk' }, { id: 'networking', label: 'Networking' }, { id: 'windows', label: 'Windows' }, { id: 'm365', label: 'Microsoft 365' },
  { id: 'identity', label: 'Accounts and access' }, { id: 'azure', label: 'Azure' }, { id: 'security', label: 'Security' }, { id: 'hardware', label: 'Hardware' },
]

export const ARTICLES: Article[] = [
  {
    id: 'method', title: 'Work every ticket in seven steps', topic: 'service', skills: [], summary: 'A repeatable order that stops you from guessing.', resources: ['method'],
    sections: [
      { h: 'The steps', steps: ['Identify: read the ticket, greet the user, and get the exact symptom.', 'Gather: ask what changed, who else is affected and when it started. Look at the device.', 'Theory: name the most likely cause that fits all the facts, not only the first one.', 'Test: find a check that would prove your theory wrong. Run it before you change anything.', 'Fix: make one change at a time, starting with the one that is easiest to undo.', 'Verify: repeat the test that failed earlier, then ask the user to confirm.', 'Document: write down symptom, cause, action and proof.'] },
      { h: 'If you study for A+ or Network+', p: 'The A+ method has six steps: identify, theory, test, plan and carry out, verify, document. Network+ counts seven, because it separates the plan from carrying it out. The order is the same as here. This list only makes gathering facts a step of its own.' },
      { h: 'When a theory fails', p: 'That is progress, because you have ruled something out. Undo the change if it didn\'t help, return to the facts, and look for the one that your theory didn\'t explain.' },
      { h: 'Three questions that split most problems', list: ['Does it affect one person or several? This separates a device from a service.', 'Does it follow the user to another PC? This separates an account from a device.', 'What changed just before it started? Most faults follow a change.'] },
    ],
  },
  {
    id: 'triage', title: 'Set priority from impact and urgency', topic: 'service', skills: [], summary: 'Priority is worked out, not felt. The loudest user isn\'t always first.', resources: [],
    sections: [
      { h: 'Two separate questions', list: ['Impact: how much of the business is affected? The whole site, a team or shared service, or one person.', 'Urgency: how quickly does it get worse? Work stopped now, needed today, or can wait.'] },
      { h: 'The matrix used in this simulator', list: ['P1 Critical: the whole site, and work is stopped or damage is growing.', 'P2 High: a team is stopped, data or safety is at risk now, or the whole site needs it today.', 'P3 Medium: one person who is stopped or needs it today, or a team that can still work.', 'P4 Low: one person, and it can wait.'], p: 'Every company has its own version. Use theirs, and say in the ticket why you chose the value.' },
      { h: 'Security changes the answer', p: 'A stolen laptop affects one person, but the risk is to the whole company. Treat an active security or safety problem as at least a team-level impact, even when only one user reports it.' },
      { h: 'Several tickets at once', steps: ['Read all of them before you start one.', 'Acknowledge the critical one first, then the rest in order.', 'Contain before you repair: stop damage from spreading.', 'Use waiting time on one ticket to start the next.'] },
    ],
  },
  {
    id: 'notes', title: 'Write notes that the next technician can use', topic: 'service', skills: [], summary: 'Four short lines: symptom, cause, action, proof.', resources: ['method'],
    sections: [
      { h: 'What each line needs', list: ['Symptom: what the user saw, with the exact message or code and the device name.', 'Root cause: what was really wrong, and how you know.', 'Action: what you changed, including settings and values.', 'Verification: which test passed afterwards, and that the user confirmed.'] },
      { h: 'Compare', list: ['Weak: "Fixed printer. Works now."', 'Strong: "Print Spooler service was stopped on FIN-LT-014 after a restart. Started it and set it to Automatic. Test page and invoice printed. User confirmed."'] },
      { h: 'Never write these down', list: ['Passwords, recovery keys or one-time codes', 'Opinions about the user', 'Personal or medical details that aren\'t needed for the fix'] },
    ],
  },
  {
    id: 'talk', title: 'Talk to users so that they trust you', topic: 'service', skills: [], summary: 'First reply, updates, bad news and how to say no.', resources: [],
    sections: [
      { h: 'First reply', p: 'Use their name, show that you understand the effect on their work, and say what happens next. You don\'t need a solution yet.' },
      { h: 'Ask one thing at a time', p: 'Ask questions that they can answer by looking: "What does the message say, word for word?" works better than "Is it a DNS error?"' },
      { h: 'Explain without jargon', list: ['Instead of "Your DHCP lease failed", say "Your laptop didn\'t get a network address."', 'Instead of "The token expired", say "Your sign-in was too old, so I refreshed it."', 'Say what it means for them, and what to do if it returns.'] },
      { h: 'Saying no', p: 'Give the reason, then what you can do instead. "I can\'t give you administrator rights, but I can install that tool for you in ten minutes."' },
      { h: 'Angry users', p: 'Let them finish. Acknowledge the effect, not the blame. Give a time for the next update, and keep it even if you have no news.' },
    ],
  },
  {
    id: 'escalate', title: 'Escalate at the right moment', topic: 'service', skills: ['sec-response'], summary: 'What belongs to another team, and what they need from you.', resources: [],
    sections: [
      { h: 'Escalate when', list: ['the failing part belongs to another team, such as the switch, the server or the internet line', 'you don\'t have the rights, and shouldn\'t have them', 'there are signs of an attack or a data leak', 'several people have the same problem', 'the time limit is near and you have no working theory'] },
      { h: 'Before you hand over', steps: ['Contain any immediate risk that you are allowed to contain.', 'Confirm the scope: who is affected and who isn\'t.', 'List what you tested, with results.', 'Say what you think it is, and what you need from the team.', 'Tell the user who has the ticket and when they will hear more.'] },
      { h: 'Don\'t escalate', p: 'If you haven\'t asked the user anything yet, or because the ticket is unfamiliar. The team will send it back, and the user has waited for nothing.' },
    ],
  },
  {
    id: 'verify-caller', title: 'Verify a caller before you touch their account', topic: 'service', skills: ['id-accounts', 'sec-phishing'], summary: 'Attackers phone help desks because it works.', resources: ['cisaHelpdesk', 'tap'],
    sections: [
      { h: 'How to verify', steps: ['Ask for their name and employee number to find the right record. This proves nothing on its own, because attackers often know it. The call-back is the proof.', 'Hang up and call back on the number in the directory, not the one they give you.', 'If they can\'t be reached there, ask their manager to confirm, through a number you look up yourself.', 'Record how you verified them.'] },
      { h: 'Warning signs', list: ['Great hurry, and pressure through rank', 'A new phone number and a lost phone in the same call', 'A request to skip a step "just this once"', 'Annoyance when you mention a call-back'] },
      { h: 'Needs verification every time', list: ['Password resets', 'New or reset MFA methods', 'Unlocking or enabling accounts', 'BitLocker recovery keys'] },
    ],
  },
  {
    id: 'current', title: 'What changed lately, and what breaks because of it', topic: 'service', skills: [], summary: 'Dates and sources, checked on 31 December 2026.', resources: ['smsEnd', 'smtpAuth', 'secureBoot', 'rc4', 'azOutbound', 'newOutlook', 'win10Esu', 'winHealth'],
    sections: [
      { h: 'Sign-in', list: ['September 2026: passkeys are the default in Microsoft Entra.', '1 February 2027: Microsoft stops its own SMS and voice codes. Global administrators and external users follow on 1 July 2027.', 'April to July 2026: domain controllers stop using RC4 by default. Old service accounts and old network storage fail.'] },
      { h: 'Attacks', list: ['ClickFix: a fake robot check makes the user paste a command.', 'Fake IT support in Teams, often after a flood of newsletters. Microsoft counted about 141,000 malicious Teams calls in the third quarter of 2026.', 'Device codes: a "meeting code" signs in the attacker.'] },
      { h: 'Windows', list: ['October 2025: last regular updates for Windows 10.', 'June to October 2026: the Secure Boot certificates from 2011 expired.', 'October 2026: last updates for Windows 11 24H2 Home and Pro.', 'Every month: check release health before you blame the hardware.'] },
      { h: 'Microsoft 365 and Azure', list: ['Around the turn of 2026 to 2027: scanners and programs that send mail with only a password are switched off by default.', 'New Outlook doesn\'t run COM add-ins. The automatic switch that was planned for March 2027 was dropped.', 'Copilot makes old, too wide permissions visible.', 'Since 31 March 2026: new Azure networks have no way out to the internet by default.'] },
      { h: 'Stay up to date in ten minutes a month', steps: ['Read the known issues of your Windows versions in Windows release health.', 'Skim the message centre in the Microsoft 365 admin centre for words such as "retire" and "action required".', 'Look at the newest posts of the Microsoft Security blog for the trick that is going around.', 'Tell your users about one of them, in two sentences.'] },
    ],
  },
  {
    id: 'ipconfig', title: 'Read ipconfig in one minute', topic: 'networking', skills: ['net-ip', 'net-dhcp'], summary: 'Address, mask, gateway, DNS: what is normal and what each fault looks like.', resources: ['ipconfig', 'apipa'],
    sections: [
      { h: 'Normal at Midrand HQ', list: ['Address: 10.20.10.x', 'Mask: 255.255.255.0', 'Gateway: 10.20.10.1', 'DNS: 10.20.1.10 and 10.20.1.11', 'DHCP: enabled'] },
      { h: 'What the address tells you', list: ['169.254.x.x: Windows didn\'t get an address from DHCP. Look at the cable, the Wi-Fi or the DHCP server.', 'A range from another site or 10.50.0.x: wrong network, or a manual setting left behind.', 'No address and "Media disconnected": nothing is plugged in, or the port is dead.'] },
      { h: 'What the rest tells you', list: ['Wrong mask: some neighbours are reachable and others aren\'t.', 'Wrong or missing gateway: the local network works, but nothing outside it does.', 'Wrong DNS: addresses work, but names don\'t.'] },
      { h: 'Commands', cmds: [{ c: 'ipconfig /all', d: 'Show everything, including DHCP and DNS servers' }, { c: 'ipconfig /release', d: 'Give up the current address' }, { c: 'ipconfig /renew', d: 'Ask DHCP for an address' }] },
    ],
  },
  {
    id: 'dns', title: 'Prove a DNS problem', topic: 'networking', skills: ['net-dns'], summary: 'If the address works and the name doesn\'t, it is name resolution.', resources: ['nslookup', 'ping'],
    sections: [
      { h: 'The test', steps: ['Ping an address, such as 8.8.8.8 or the gateway.', 'Ping a name.', 'If only the address answers, run nslookup with the name. Note which server answers.', 'Ask another DNS server the same question, and compare.'] },
      { h: 'Where a wrong answer comes from', list: ['The hosts file, which Windows reads before it asks DNS', 'The local DNS cache, which remembers old answers', 'A DNS server that was typed in by hand', 'An outdated record on the DNS server itself'], p: 'nslookup asks the server directly. It ignores the hosts file and the cache. If nslookup is right and ping is wrong, the fault is on the PC.' },
      { h: 'Commands', cmds: [{ c: 'nslookup intranet.corp.kopjeview.example', d: 'Ask the configured DNS server' }, { c: 'nslookup intranet.corp.kopjeview.example 10.20.1.11', d: 'Ask a specific server' }, { c: 'ipconfig /displaydns', d: 'Show cached answers' }, { c: 'ipconfig /flushdns', d: 'Clear the cache' }] },
    ],
  },
  {
    id: 'dhcp', title: 'When DHCP gives out no address', topic: 'networking', skills: ['net-dhcp', 'net-ip'], summary: 'One PC or many? This decides where you look.', resources: ['apipa', 'ipconfig'],
    sections: [
      { h: 'Several PCs with 169.254', steps: ['Open the DHCP scope and look at the number of free addresses.', 'If none are free, look for leases that belong to devices that left long ago.', 'Check that the DHCP service is running.', 'After the fix, renew the address on one affected PC and confirm.'] },
      { h: 'One PC with 169.254', steps: ['Check the cable or Wi-Fi.', 'Run ipconfig /renew and read the message.', 'Check the switch port and its VLAN.', 'Test the socket with a laptop that works.'] },
      { h: 'Static address or reservation', p: 'Use a reservation for printers and similar devices. DHCP then always gives the same address, and never gives it to anyone else. An address that is typed in by hand inside the DHCP range causes conflicts sooner or later.' },
    ],
  },
  {
    id: 'path', title: 'Test the path step by step', topic: 'networking', skills: ['net-ip', 'net-physical'], summary: 'Yourself, gateway, server, internet: the first step that fails is where you look.', resources: ['ping', 'tracert', 'tracertUse'],
    sections: [
      { h: 'Order', steps: ['ping 127.0.0.1 tests the network software on the PC.', 'ping your own address shows that the address is set. It doesn\'t leave the PC, so it doesn\'t test the cable.', 'ping the gateway tests cable, switch and Wi-Fi.', 'ping a server in another network tests routing.', 'ping 8.8.8.8 tests the internet line.', 'ping a name tests DNS.'] },
      { h: 'Reading the results', list: ['"Request timed out": no reply. The target may be down, or it ignores ping.', '"Destination host unreachable" from your own address: the PC can\'t find the target on the local network.', 'Lost replies on the way to the gateway: suspect the cable, port or Wi-Fi.'], p: 'One star in a tracert is normal, since many routers don\'t reply. Everything failing from a certain hop onwards is a finding.' },
    ],
  },
  {
    id: 'links', title: 'Cables, ports and Wi-Fi', topic: 'networking', skills: ['net-physical', 'net-wifi'], summary: 'Check the physical link before you change any settings.', resources: ['wifi'],
    sections: [
      { h: 'Wired', list: ['Look for the link light on both ends.', 'A link at 100 Mbps where 1 Gbps is normal often points to a damaged cable.', 'Rising error counters on the switch port also point to the cable or plug.', 'A PC that gets an address from the wrong range may be on the wrong VLAN.'] },
      { h: 'Wi-Fi', list: ['Weak signal in one room: the access point there is off, or too far away.', 'Everyone in one area is affected: look at the access point and the power it gets from the switch.', 'Connected to the guest network: internet works, but company systems don\'t.'] },
      { h: 'Swap one thing at a time', p: 'Use a known good cable, then a known good port. If you change both together, you won\'t know which one was faulty.' },
    ],
  },
  {
    id: 'vpn', title: 'Remote worker can\'t connect', topic: 'networking', skills: ['net-vpn'], summary: 'Separate internet, sign-in and name problems.', resources: [],
    sections: [
      { h: 'Three stages', steps: ['Does the internet work without the VPN? If it doesn\'t, start with the home or hotel network.', 'Does the VPN connect? Error 691 means that the sign-in was refused: check for an expired password, a locked account or a missing group.', 'The VPN is connected, but company systems fail? Compare an address with a name. If only names fail, look at the DNS settings.'] },
      { h: 'Expired passwords', p: 'Remote workers often miss the reminder that shows up in the office. After verification, reset the password. The user stays signed in, connects the VPN with the temporary password and sets a new one there. Then they lock and unlock the laptop with the VPN connected, so that Windows learns the new password too.' },
    ],
  },
  {
    id: 'printing', title: 'Printing problems', topic: 'windows', skills: ['printing', 'win-services'], summary: 'One PC, one printer, or everyone?', resources: ['printerFix', 'spooler', 'printStuck', 'printerOffline'],
    sections: [
      { h: 'Narrow it down', list: ['Everyone fails: printer, print server or network.', 'One PC fails on all printers: the Print Spooler service on that PC.', 'One PC fails on one printer: queue, driver or address.', 'It prints in the wrong place: the default printer changed.'] },
      { h: 'Checks', steps: ['Open Printers and look at status and queue.', 'Look for a stuck job at the top of the queue.', 'Check that the Print Spooler service is running, and that it starts automatically.', 'If a job keeps crashing it: stop the service, delete the files in C:\\Windows\\System32\\spool\\PRINTERS, and start it again.', 'Print a test page, then the user\'s real document.'] },
      { h: 'Confidential prints', p: 'If a document came out on the wrong printer, collecting it comes before the fix.' },
      { h: 'Commands', cmds: [{ c: 'sc query spooler', d: 'Show whether the service is running' }, { c: 'net start spooler', d: 'Start the service' }] },
    ],
  },
  {
    id: 'slow', title: 'Slow computer', topic: 'windows', skills: ['win-performance'], summary: 'Find which resource is full, then find who is using it.', resources: ['perf'],
    sections: [
      { h: 'Look before you clean', steps: ['Ask what is slow, and since when: everything, one app, or only starting up?', 'Open Task Manager. Which of CPU, memory or disk is near 100%?', 'Sort by that column and find the process.', 'Find out what the process is before you end it.', 'Check the up time. A PC that hasn\'t restarted for weeks deserves a restart.'] },
      { h: 'Make the fix last', p: 'Ending a process helps today. If it starts with Windows, it will be back tomorrow, so look at startup apps as well.' },
    ],
  },
  {
    id: 'updates', title: 'Windows Update fails', topic: 'windows', skills: ['win-updates', 'win-services', 'win-storage'], summary: 'Read the code, then check service, space, network and time.', resources: ['updateSpace', 'winHealth', 'winVersions', 'secureBoot'],
    sections: [
      { h: 'New fault after an update, on several PCs', p: 'Look at Windows release health first: Microsoft 365 admin centre, Health. It lists confirmed faults, and the update that repairs them. Uninstalling a security update is the last resort.' },
      { h: 'Common causes', list: ['0x80070422: the Windows Update service is disabled.', 'Not enough space: free some, then try again.', 'Waiting for a restart: an earlier update has to finish first.', 'Paused updates: someone postponed them.', 'Damaged system files: DISM and SFC can repair them.'] },
      { h: 'Version without support', p: 'A Windows version stops getting updates on a fixed date. Windows 10 ended in October 2025, unless the company pays for extended updates. Windows 11 24H2 Home and Pro ended in October 2026. If Windows 11 is refused because no TPM was found, check whether it is only switched off in the firmware.' },
      { h: 'Secure Boot certificates', p: 'The certificates from 2011 expired in 2026. In the System log, event 1808 means that the new ones are in place, and 1801 that they are not. If 1801 stays, look for a firmware update. Suspend BitLocker before you install it.' },
      { h: 'Unknown code', p: 'Look it up on the vendor\'s site rather than the first forum post. Check that the page is about your Windows version, and that you can undo what it suggests.' },
      { h: 'Commands', cmds: [{ c: 'sc query wuauserv', d: 'State of the Windows Update service' }, { c: 'sfc /scannow', d: 'Check and repair system files' }, { c: 'dism /online /cleanup-image /restorehealth', d: 'Repair the store that SFC repairs from' }] },
    ],
  },
  {
    id: 'events', title: 'Use Event Viewer and stop codes', topic: 'windows', skills: ['win-performance', 'win-drivers', 'hw-boot'], summary: 'Find the entry just before the failure.', resources: ['startupRepair', 'recovery'],
    sections: [
      { h: 'How to read it', steps: ['Note the exact time of the failure.', 'Open System for hardware, drivers and services, or Application for programs.', 'Look at errors in the minute before, not after.', 'Read source, event ID and the module or driver that is named.'] },
      { h: 'Worth remembering', list: ['41 Kernel-Power: the PC didn\'t shut down cleanly. It doesn\'t say why.', '1000 Application Error: names the program and the faulting module.', '7 disk: bad block. Save the data first.', '1014 DNS Client: names couldn\'t be resolved.'] },
      { h: 'Blue screen on every start', p: 'Note the stop code and the driver name. Start in safe mode or the recovery environment, and undo the last change: a driver or an update. On Windows 11 24H2 and later the screen is black, not blue, and shows the same details.' },
    ],
  },
  {
    id: 'space', title: 'Free disk space safely', topic: 'windows', skills: ['win-storage'], summary: 'Temporary files first, and never delete a user\'s files without asking.', resources: ['storage', 'updateSpace'],
    sections: [
      { h: 'Order', steps: ['See what uses the space, by category.', 'Remove temporary files and old update files.', 'Ask before you empty the recycle bin. Some people store files in it.', 'Move large user files to OneDrive with the user, or make them online-only.', 'Find out what is filling the disk, or it will be full again next week.'] },
      { h: 'Never', list: ['Delete folders in Windows or Program Files by hand', 'Remove files from a user\'s profile without their agreement'] },
    ],
  },
  {
    id: 'profiles', title: 'Profiles, mapped drives and saved passwords', topic: 'windows', skills: ['win-profiles'], summary: 'Empty desktop, missing drive or a password that Windows keeps getting wrong.', resources: ['gpo'],
    sections: [
      { h: 'Signed in to an empty desktop', p: 'This is usually a temporary profile. The files are still there, in the real profile folder. Tell the user this first, and ask them not to save anything until it is repaired.' },
      { h: 'Shared drive refuses the password', p: 'After a password change, Windows may keep sending the old one from Credential Manager. Remove the saved entry and connect again.' },
      { h: 'Drive letter is missing', list: ['Test the path directly: can they open \\\\fs01\\Finance?', 'If they can, the mapping is missing. If they can\'t, look at groups or the network.', 'Mapped by Group Policy? Then check whether the user is in the right group and OU.'] },
      { h: 'Commands', cmds: [{ c: 'net use', d: 'List mapped drives' }, { c: 'cmdkey /list', d: 'List saved credentials' }, { c: 'gpresult /r', d: 'Show which policies applied' }] },
    ],
  },
  {
    id: 'powershell', title: 'PowerShell for the service desk', topic: 'windows', skills: ['win-powershell'], summary: 'Read first, dry run second, change last. Then do it on many PCs.', resources: ['psHelp', 'psPolicy', 'psUnblock', 'psRemote', 'psWhatIf'],
    sections: [
      { h: 'How a command is built', p: 'Verb, dash, noun: Get-Service, Set-Service, Disable-ADAccount. Get only reads. Set, Start, Stop, Enable and Disable change something.', cmds: [{ c: 'Get-Service Spooler | Select-Object Name, Status, StartType', d: 'State and startup type of one service' }, { c: 'Set-Service Spooler -StartupType Automatic', d: 'Has to come first when a service is disabled' }, { c: 'Search-ADAccount -LockedOut', d: 'Every locked account' }, { c: 'Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly', d: 'Accounts without a sign-in for 90 days' }] },
      { h: 'A script doesn\'t start', p: 'Read the whole message. "Running scripts is disabled" is about the policy. "Is not digitally signed" is about this file: under RemoteSigned, an unsigned script from the internet is blocked and your own one isn\'t.', cmds: [{ c: 'Get-ExecutionPolicy -List', d: 'Who sets the policy. Group Policy wins over your own setting' }, { c: 'Get-Item .\\script.ps1 -Stream *', d: 'Shows Zone.Identifier if the file has the internet mark' }, { c: 'Unblock-File .\\script.ps1', d: 'Removes the mark from one file, after you have checked where it comes from' }] },
      { h: 'Before you change many things at once', steps: ['List what the command will touch, and read every name.', 'Take out the exceptions: service accounts, emergency accounts, people on leave.', 'Run the change with -WhatIf. It shows what would happen and does nothing.', 'Do one, and test it. Then do the rest.', 'Run the list again as proof, and paste it into the ticket.'] },
      { h: 'Several PCs in one line', p: 'Invoke-Command runs whatever is between the braces on each PC that you name.', cmds: [{ c: 'Invoke-Command -ComputerName PC1,PC2 { Get-Service Spooler }', d: 'Ask both PCs' }] },
    ],
  },
  {
    id: 'outlook', title: 'Outlook and mailbox problems', topic: 'm365', skills: ['m365-mail', 'm365-licensing'], summary: 'Outlook on the web is your best test.', resources: ['outlookIssues', 'outlookSend', 'outlookProfile', 'sharedMailbox', 'newOutlook', 'smtpDevices'],
    sections: [
      { h: 'Try Outlook on the web', p: 'If it works in the browser, mailbox and account are fine, and the fault is in the app or on the PC. If it fails there too, look at the mailbox, licence or service.' },
      { h: 'Common patterns', list: ['Receives, but can\'t send: mailbox is over its limit, or the account is blocked for sending.', 'Closes on start: an add-in. Test classic Outlook with outlook.exe /safe. The new Outlook doesn\'t load COM add-ins.', 'Can read a shared mailbox, but can\'t reply from it: Send As permission is missing.', 'Expected email never arrives: check quarantine and junk before you blame the sender.'] },
      { h: 'New or classic Outlook?', p: 'They are two programs. The new one runs web add-ins, but no COM add-ins, so a company button may be missing after somebody turns on the "New Outlook" switch. The same switch takes them back.' },
      { h: 'Scanner or program can\'t send email', p: 'Error 535 5.7.139 or 550 5.7.30 means that Microsoft 365 no longer accepts a user name and password for sending. Use a device that supports OAuth, send directly to your own mail endpoint (own mailboxes only), or create a relay connector for your fixed address (customers too).' },
      { h: 'Releasing from quarantine', p: 'Find out why it was held. Check sender, links and attachments. Release one message instead of allowing the whole domain, unless the reason is clear.' },
    ],
  },
  {
    id: 'files', title: 'OneDrive and SharePoint', topic: 'm365', skills: ['m365-files', 'm365-teams'], summary: 'Sync errors, deleted files and sharing links.', resources: ['oversharing', 'odSync', 'odFind', 'odRestore', 'spSharing'],
    sections: [
      { h: 'Copilot shows a confidential file', p: 'Copilot reads what the signed-in person may open, and nothing else. So look at the permissions: a group such as "Everyone except external users", or a link for the whole company. Test by opening the file as that person, without Copilot.' },
      { h: 'Sync errors', list: ['Path or name is too long, or has characters that aren\'t allowed', 'File is open in another program', 'Storage is full', 'Signed in with the wrong account'] },
      { h: 'Deleted files', steps: ['Look in the user\'s or site\'s recycle bin.', 'Then look in the second-stage recycle bin, which the site administrator can open.', 'Items stay for 93 days in total.', 'After that, or for many files at once, use a restore to an earlier date.'] },
      { h: 'Sharing outside the company', p: 'Share the single file with the named person. "Anyone" links can be forwarded, so avoid them for customer or financial data.' },
    ],
  },
  {
    id: 'accounts', title: 'Locked, expired or disabled?', topic: 'identity', skills: ['id-accounts', 'id-lifecycle'], summary: 'Three states that look the same to a user and need different fixes.', resources: ['kerberos'],
    sections: [
      { h: 'Check the account first', list: ['Locked: too many wrong passwords. It unlocks after a while or by hand. Ask what keeps sending the wrong one.', 'Password expired: the password is old, and the user has to set a new one.', 'Disabled: someone switched it off on purpose. Find out who and why before you enable it.'] },
      { h: 'Keeps locking', p: 'Something still has the old password: a phone, a mapped drive, a service or a second PC. The lockout event names the source device.' },
      { h: 'Commands', cmds: [{ c: 'net user <name> /domain', d: 'Account status, password dates and groups' }, { c: 'whoami /groups', d: 'Groups in the current sign-in' }] },
    ],
  },
  {
    id: 'mfa', title: 'MFA and Conditional Access', topic: 'identity', skills: ['id-mfa'], summary: 'Passkeys, new phones, blocked sign-ins and unexpected prompts.', resources: ['tap', 'smsEnd', 'passkeyApp', 'cisaHelpdesk'],
    sections: [
      { h: 'Passkeys, and the end of SMS codes', p: 'A passkey signs in with the fingerprint, face or PIN of the device, and only on the real site. It is the default in Microsoft Entra since September 2026. Microsoft\'s own SMS and voice codes end on 1 February 2027 (global administrators and external users: 1 July 2027). Someone whose only method is SMS needs a Temporary Access Pass to register a passkey. In the Authenticator app that takes Android 14 or iOS 17, or newer.' },
      { h: 'New or lost phone', steps: ['Verify the user by call-back.', 'Remove the old method and revoke sessions, because the old phone may still be signed in.', 'Issue a Temporary Access Pass that is short and works once.', 'Let the user register the new phone, and test it.'], p: 'Don\'t switch MFA off, not even for a day.' },
      { h: 'Read the sign-in log', p: 'It shows the time, app, device, location and which policy blocked the attempt. "Device must be compliant" is a device problem, not a password problem.' },
      { h: 'Work email on a private phone', p: 'An app protection policy covers the work data inside apps such as Outlook. The phone itself isn\'t enrolled. On Android, Company Portal has to be installed for this. Tell the owner what IT can\'t see (photos, messages, private apps) and what it can remove (only the work data) before you set anything up.' },
      { h: 'Prompts that the user didn\'t start', p: 'Someone has the password. Tell the user to deny, reset the password, revoke sessions and inform Security.' },
    ],
  },
  {
    id: 'sspr', title: 'Self-service password reset', topic: 'identity', skills: ['id-sspr', 'id-accounts'], summary: 'The code on the page tells you which part is missing.', resources: ['ssprHelp', 'ssprSetup', 'ssprWriteback', 'pwBan', 'smsEnd'],
    sections: [
      { h: 'What has to be in place', list: ['Password reset is switched on for this user.', 'The user has registered enough methods, for example the Authenticator app and an email address. SMS and voice codes from Microsoft end on 1 February 2027, and security questions in March 2027.', 'For accounts from Active Directory, password writeback is on and connected.', 'The new password follows the rules.'] },
      { h: 'Find the step that fails', steps: ['Before the codes: "You haven\'t registered the necessary security information" (SSPR_0014). Look at the methods on file.', 'At the new password: "contains words or characters that have been blocked by your administrator". The password is built on a banned word.', 'After the new password: "Your on-premises environment is experiencing a poor network connection" (SSPR_0030). Writeback can\'t reach Active Directory.'] },
      { h: 'Banned words', p: 'Capitals are ignored, and swaps such as 0 for o are read as letters. A banned word counts as one point, and so does every other character. A password needs five points. Explain the rule and suggest a few unrelated words. Never ask for the password.' },
      { h: 'Writeback is down', p: 'Directory sync can be healthy at the same time, because it uses other addresses. On the Entra Connect server, look in the Application log for event 31034, and check that these are allowed on port 443: *.passwordreset.microsoftonline.com and *.servicebus.windows.net. Afterwards, restart the sync service.' },
      { h: 'When you reset it yourself', p: 'Verify the person first, by calling back on the number in the directory. Then help them register while they are on the line, so that they can do it alone next time.' },
    ],
  },
  {
    id: 'groups', title: 'Groups and permissions', topic: 'identity', skills: ['id-access', 'id-lifecycle'], summary: 'Give access through a group, with approval, and only as much as needed.', resources: ['gpo'],
    sections: [
      { h: 'Steps', steps: ['Ask what the user needs to do, for how long, and who owns the data.', 'Get the owner\'s approval in writing.', 'Pick the smallest group that covers it, such as read-only.', 'Add the user, and record the approval and end date.', 'Ask the user to sign out and in. Group membership is read at sign-in.'] },
      { h: 'New starters', steps: ['Create the account from the joiner checklist: name, manager, department, start date.', 'Move it to the OU of the department. An OU that isn\'t synced keeps the account out of Microsoft 365.', 'Add the department groups. They bring drives, licences and apps.', 'Check that the laptop is registered with Autopilot and has a profile.', 'Test the cloud sign-in before the first day, and help with MFA on the day itself.'] },
      { h: 'Works in Windows, unknown in Microsoft 365', p: 'Windows asks Active Directory, and Microsoft 365 asks Entra ID. Directory sync copies accounts from one to the other, by default every 30 minutes, and only from the OUs that are included. Check that the account exists on both sides, then its OU, then the last sync. Don\'t create the account a second time by hand.' },
      { h: 'Movers', p: 'When somebody changes department, removing the old access matters as much as adding the new.' },
      { h: 'Leavers', list: ['Disable the account at the agreed time. Don\'t delete it.', 'Revoke cloud sessions.', 'Keep the mailbox, for example as a shared mailbox, before you remove the licence.', 'Collect devices.'] },
    ],
  },
  {
    id: 'domain', title: 'Domain trust, time and Group Policy', topic: 'identity', skills: ['id-domain'], summary: 'When the PC itself is no longer accepted.', resources: ['trust', 'kerberos', 'rc4', 'gpo'],
    sections: [
      { h: 'Trust relationship failed', p: 'The PC has its own password in Active Directory. If the two copies differ, for example after restoring an old image, domain sign-ins fail. Repair it with Test-ComputerSecureChannel -Repair, or remove and re-join the PC.' },
      { h: 'One old service fails for everyone', p: 'Domain controllers refuse the old RC4 encryption since the updates of 2026. An account whose password was never changed since before 2008 has no AES keys. Look for events 201 to 209 from Kdcsvc on the domain controller. Set a new password, then update it in the service.' },
      { h: 'Time', p: 'Kerberos rejects sign-ins when clocks differ by more than five minutes by default. Check the clock when a sign-in works on one PC and not on another.' },
      { h: 'Group Policy', steps: ['Run gpresult /r and see what applied.', 'Check whether the user and PC are in the right OU.', 'Check group filters.', 'Run gpupdate /force, then sign out and in.'] },
    ],
  },
  {
    id: 'az-access', title: 'Azure: who may do what', topic: 'azure', skills: ['az-governance'], summary: 'Roles, policies and locks answer three different questions.', resources: ['azRbac', 'azLocks', 'az104'],
    sections: [
      { h: 'Tell them apart', list: ['Role (RBAC): is this person allowed to do it? The error says "AuthorizationFailed".', 'Policy: is this kind of resource allowed at all, for anyone? The error says "RequestDisallowedByPolicy".', 'Lock: is this resource protected from deletion or change? The error says "ScopeLocked".'] },
      { h: 'Give the smallest role at the smallest scope', p: 'Website Contributor on one app is better than Contributor on the subscription. Wait a few minutes, and ask the user to sign in again before you test.' },
      { h: 'A lock is a message', p: 'Somebody put it there for a reason. Find the owner before you remove it, and put it back if only one change was approved.' },
    ],
  },
  {
    id: 'az-net', title: 'Azure: can\'t reach a virtual machine', topic: 'azure', skills: ['az-network', 'az-storage'], summary: 'Is it running, is the port allowed, is there a route?', resources: ['azOutbound', 'azRdp', 'azVmConn', 'azWatcher', 'azStorageAuth'],
    sections: [
      { h: 'New VM has no internet', p: 'Networks created since 31 March 2026 are private by default. The security group may allow the traffic, but nothing leads out. Add a NAT gateway to the subnet, or a route to the company firewall.' },
      { h: 'Order', steps: ['Is the VM running?', 'Does a network security group block the port? The lowest priority number wins.', 'Are the two networks peered, in both directions?', 'Does the name resolve to the private address?', 'Is the service listening inside the VM?'] },
      { h: 'Never open RDP or SSH to the internet', p: 'Automated scanners find open ports quickly. Use Azure Bastion, a VPN, or a rule for one known address for a short time.' },
      { h: 'Storage says 403', p: 'Authentication failed or was refused: an expired SAS token, a missing data role, or the storage firewall. Issue a new SAS with a short life and only the rights that are needed. Never share the account key.' },
    ],
  },
  {
    id: 'az-cost', title: 'Azure: VM size, state and cost', topic: 'azure', skills: ['az-compute', 'az-monitor'], summary: 'Stopped isn\'t always free, and small isn\'t always enough.', resources: ['azAlloc', 'azResize', 'az900'],
    sections: [
      { h: 'Stopped or deallocated', p: 'If you shut a VM down from inside Windows, it is stopped, but its hardware stays reserved and you keep paying for compute. Stop it in the portal and it becomes deallocated. Disks are charged in both cases.' },
      { h: 'Burstable sizes', p: 'B-series VMs save up credits while idle and spend them under load. When credits run out, the CPU is held at its baseline. That suits light use, not a server that is busy all afternoon.' },
      { h: 'Find a cost jump', steps: ['Open cost analysis and group by service, then by resource.', 'Find the day it began.', 'Look for new, resized or forgotten resources on that day.', 'Set a budget with an alert.'] },
    ],
  },
  {
    id: 'az-backup', title: 'Azure Backup: from failed job to restored file', topic: 'azure', skills: ['az-backup'], summary: 'Read the job, choose the right restore point, and restore as little as possible.', resources: ['bkAgent', 'bkFiles', 'bkRestore', 'bkSoft', 'bkMua'],
    sections: [
      { h: 'A backup job failed', steps: ['Open the job and read the error code.', 'Is it one VM, or all of them in the vault?', 'Look at the agent status of the VM. "Not ready" with a running VM means that the agent inside Windows doesn\'t answer.', 'Check that the service Windows Azure Guest Agent is running and set to Automatic.', 'Run "Back up now", and check that there is a new restore point.'] },
      { h: 'Choose the restore point', p: 'Find out when the data was last good and when it was damaged or deleted. Take the last restore point before that. The newest one may have been made after the damage.' },
      { h: 'Restore as little as possible', list: ['File recovery: mounts a restore point as a drive for 12 hours, so that you can copy single files. Unmount it afterwards.', 'Create a new VM: for tests, or when file recovery doesn\'t suit. Delete it when you are done.', 'Replace existing disks: takes the whole server back. Everything that changed since then is lost for everybody.'] },
      { h: 'Somebody deleted the backups', p: 'With soft delete, the data stays in the vault for at least 14 days. Undelete it, then resume backup with a policy. Without the second step, no new backups are made. Check the activity log too, because attackers delete backups before they strike.' },
      { h: 'A backup that nobody has tested', p: 'A green job only says that data was copied. Restore a file from time to time, and write down how long it took.' },
    ],
  },
  {
    id: 'phishing', title: 'Handle a phishing report', topic: 'security', skills: ['sec-phishing', 'sec-response'], summary: 'Thank the reporter, then find out whether anyone clicked.', resources: ['cisaPhish', 'compromised', 'clickfix', 'fakeIt', 'deviceCode'],
    sections: [
      { h: 'First questions', list: ['Did you click, enter a password, open a file or approve a sign-in?', 'When was that, exactly?', 'Did anyone else receive it?'] },
      { h: 'Nobody clicked', steps: ['Check sender address, reply-to address and link target without opening the link.', 'Remove the message from all mailboxes.', 'Block the sender or address.', 'Thank the person who reported it.'] },
      { h: 'Password was entered', steps: ['Reset the password.', 'Revoke all sessions. A reset alone may leave the attacker signed in.', 'Check for new MFA methods and inbox rules.', 'Escalate to Security with times and details.'] },
      { h: 'Three tricks without a fake page', list: ['"Prove that you are human: press Windows and R, paste, press Enter." The user runs the attacker\'s command. Isolate the PC, and end all sessions.', 'A call in Teams from "IT Support" with the label External, often after a flood of newsletters. They want Quick Assist. Isolate the PC, reset the password, block the organisation.', 'A "meeting code" for microsoft.com/devicelogin. The page is real, but the code signs in the attacker. End all sessions, and look for new devices and inbox rules.'] },
      { h: 'Payment requests', p: 'Confirm changed bank details by calling a number that you already had. Never use the number or address in the message.' },
    ],
  },
  {
    id: 'contain', title: 'Contain first, then escalate', topic: 'security', skills: ['sec-response', 'sec-hygiene'], summary: 'Ransomware, malware and stolen devices.', resources: ['nistIr', 'popia'],
    sections: [
      { h: 'Files are being encrypted', steps: ['Isolate the PC from the network at once.', 'Leave it switched on. Memory can hold evidence.', 'Disable the account that is being used.', 'Call Security now. Don\'t send an email about it.', 'Find out who else shows signs.'] },
      { h: 'Don\'t', list: ['Clean, reinstall or restore before Security agrees', 'Contact the attacker', 'Plug in backup drives', 'Tell people that data is safe before anyone has checked'] },
      { h: 'Stolen device', steps: ['Wipe a laptop remotely. Remote lock works on phones and Macs, not on Windows PCs.', 'Revoke sessions and reset the password.', 'Confirm that the disk was encrypted.', 'Report it, with time, place and what was on it.'] },
      { h: 'Personal information', p: 'In South Africa, POPIA requires organisations to notify the Information Regulator and affected people when personal information may have been accessed by an unauthorised person. That decision isn\'t yours to make on the service desk, but your notes on times and data are what the decision is based on.' },
    ],
  },
  {
    id: 'boot', title: 'PC won\'t start: follow the sequence', topic: 'hardware', skills: ['hw-boot', 'hw-components'], summary: 'Power, self-test, boot device, Windows. Where does it stop?', resources: ['messer', 'startupRepair', 'bitlocker'],
    sections: [
      { h: 'Where does it stop?', list: ['No lights or fans: power. Check the wall, the multi-plug, the cable and the switch on the power supply.', 'Fans run, no picture, beeps: self-test failed. Look up the beep code for the model, then reseat memory.', '"No bootable device": boot order, USB stick, or a disk that isn\'t detected.', 'Windows logo, then an error: Windows, driver or update.', 'Asks for a BitLocker key: firmware or hardware changed. Verify the user and match the key ID.'] },
      { h: 'One change at a time', p: 'Start with what was touched last. Swap in parts that you know are good, and put the old part back if nothing changes.' },
    ],
  },
  {
    id: 'safety', title: 'Hardware safety', topic: 'hardware', skills: ['hw-components', 'hw-peripherals'], summary: 'Protect yourself first, then the equipment.', resources: ['messer'],
    sections: [
      { h: 'Before you open anything', steps: ['Back up, or confirm that data is safe.', 'Shut down and unplug.', 'Wear an anti-static strap that is connected to the case.', 'Keep screws and drinks away from the board.'] },
      { h: 'Swollen battery', p: 'A raised touchpad, a bulging base or a laptop that wobbles. Stop charging it, don\'t press or pierce it, put it in a fire-safe place, and arrange disposal as hazardous waste.' },
      { h: 'Never open', list: ['Power supply units. They hold a dangerous charge, even unplugged.'] },
      { h: 'Failing drive', p: 'Copy the data before you run tests or repairs. Every extra read may be the last.' },
    ],
  },
]
export const articleById = (id: string): Article | undefined => ARTICLES.find((a) => a.id === id)
export const articleFor = (skill: SkillId): Article | undefined => ARTICLES.find((a) => a.topic !== 'service' && a.skills.includes(skill)) ?? ARTICLES.find((a) => a.skills.includes(skill))

export function searchArticles(q: string): Article[] {
  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1)
  if (!terms.length) return ARTICLES
  const hay = (a: Article) => ({ title: a.title.toLowerCase(), body: `${a.summary} ${a.sections.map((s) => [s.h, s.p, ...(s.list ?? []), ...(s.steps ?? []), ...(s.cmds ?? []).map((c) => `${c.c} ${c.d}`)].join(' ')).join(' ')}`.toLowerCase() })
  return ARTICLES.map((a) => { const h = hay(a); return { a, s: terms.reduce((n, t) => n + (h.title.includes(t) ? 5 : h.body.includes(t) ? 1 : -3), 0) } }).filter((x) => x.s > 0).sort((x, y) => y.s - x.s).map((x) => x.a)
}
