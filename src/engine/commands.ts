import type { Adapter, World } from './baseWorld'
import type { CustomCommand, Impact } from './types'
import { hostKey, isApipa, isIp, prefixLen, primary, reach, renewLease, resolveName, segment, vpnUp, own } from './network'
import { fill, patch, test } from './state'
import { runAction } from './actions'

// A read-eval-print loop over simulated state. Learner input is parsed as text and looked up here.
// It is never evaluated and never leaves the browser.

export interface CmdResult { out: string; obs: string[]; impact: Impact; clear?: boolean; ok: boolean }

export const normalise = (line: string): string => line.trim().replace(/^ps\s+c:\\>\s*/i, '').replace(/\s+/g, ' ').replace(/^(\S+)\.exe\b/i, '$1').toLowerCase()

const DOMAIN = 'corp.kopjeview.example'
const adapterTitle = (a: Adapter) => (a.kind === 'wifi' ? `Wireless LAN adapter ${a.label}:` : a.kind === 'vpn' ? `PPP adapter ${a.label}:` : `Ethernet adapter ${a.label}:`)
const row = (k: string, v: string) => `   ${`${k} `.padEnd(35, '. ')}: ${v}`

function ipconfig(w: World, all: boolean): string {
  const out = ['', 'Windows IP Configuration', '']
  if (all) out.push(row('Host Name', w.pc.host), row('Primary Dns Suffix', w.pc.joined ? DOMAIN : ''), row('DNS Suffix Search List', DOMAIN), '')
  for (const a of Object.values(w.pc.adapters)) {
    if (!a.enabled || (a.kind === 'vpn' && !vpnUp(w))) continue
    out.push(adapterTitle(a), '')
    if (!a.link) { out.push(row('Media State', 'Media disconnected'), ''); continue }
    if (all) out.push(row('Physical Address', a.mac || 'n/a'), row('DHCP Enabled', a.dhcp ? 'Yes' : 'No'))
    out.push(row(isApipa(a.ip) ? 'Autoconfiguration IPv4 Address' : 'IPv4 Address', `${a.ip || '0.0.0.0'}${all && a.ip ? '(Preferred)' : ''}`), row('Subnet Mask', a.mask), row('Default Gateway', a.gateway))
    if (all) {
      const scope = w.net.scopes[segment(w, a)]
      if (a.dhcp && scope && !isApipa(a.ip)) out.push(row('DHCP Server', segment(w, a) === 'office' ? '10.20.1.10' : scope.gateway))
      out.push(row('DNS Servers', a.dns.join('\n                                       ')))
    }
    out.push('')
  }
  return out.join('\n')
}

/** The first argument that is neither an option nor the value of one, as in "ping -n 1 fs01" or "tracert /h 5 intranet". */
const targetOf = (args: string[], withValue: RegExp): string | undefined => args.find((x, i) => !/^[-/]/.test(x) && !withValue.test(args[i - 1] ?? ''))

function ping(w: World, args: string[]): CmdResult {
  const target = targetOf(args, /^[-/][nlwirvks]$/)
  if (!target) return { out: '\nUsage: ping [-t] [-n count] target_name', obs: [], impact: 0, ok: false }
  const r = reach(w, target)
  const name = hostKey(w, r.host)
  const tag = (ok: boolean) => [`ping:${target}:${ok ? 'ok' : 'fail'}`, ...(name && name !== target ? [`ping:${name}:${ok ? 'ok' : 'fail'}`] : [])]
  if (r.resolve && !r.resolve.ok) return { out: `Ping request could not find host ${target}. Please check the name and try again.`, obs: [`ping:${target}:fail`, 'ping:noname'], impact: 0, ok: false }
  const head = `\nPinging ${r.resolve ? `${r.resolve.fqdn} [${r.ip}]` : r.ip} with 32 bytes of data:`
  const a = primary(w)
  const fail = (line: string, lost = 4) => ({ out: [head, ...Array<string>(4).fill(line), '', `Ping statistics for ${r.ip}:`, `    Packets: Sent = 4, Received = ${4 - lost}, Lost = ${lost} (${lost * 25}% loss),`].join('\n'), obs: tag(false), impact: 0 as Impact, ok: false })
  if (!r.ok) {
    if (r.why === 'no-adapter' || r.why === 'no-ip' || r.why === 'no-gateway') return fail('PING: transmit failed. General failure.')
    if (r.why === 'apipa' || r.why === 'local-unreachable' || r.why === 'bad-gateway' || r.why === 'conflict') return fail(`Reply from ${a?.ip}: Destination host unreachable.`, r.why === 'bad-gateway' ? 4 : 0)
    if (r.why === 'blocked' || r.why === 'no-route') return fail(`Reply from ${a?.gateway}: Destination net unreachable.`, 0)
    return fail('Request timed out.')
  }
  if (r.host && !r.host.icmp) return fail('Request timed out.')
  const base = r.host?.zone === 'internet' ? 14 : r.via?.kind === 'vpn' ? 31 : 1
  const loss = a?.loss ?? 0
  const lost = loss >= 60 ? 3 : loss >= 40 ? 2 : loss >= 15 ? 1 : 0
  const lines = [0, 1, 2, 3].map((i) => (i >= 1 && i <= lost ? 'Request timed out.' : `Reply from ${r.ip}: bytes=32 time${base === 1 && !loss ? '<1' : `=${base + i * (loss ? 90 : 1)}`}ms TTL=${r.host?.zone === 'internet' ? 117 : 127}`))
  return { out: [head, ...lines, '', `Ping statistics for ${r.ip}:`, `    Packets: Sent = 4, Received = ${4 - lost}, Lost = ${lost} (${lost * 25}% loss),`].join('\n'), obs: [...tag(true), ...(lost ? ['ping:loss'] : [])], impact: 0, ok: true }
}

function tracert(w: World, args: string[]): CmdResult {
  const target = targetOf(args, /^[-/][hwj]$/)
  if (!target) return { out: '\nUsage: tracert [-d] [-h maximum_hops] target_name', obs: [], impact: 0, ok: false }
  const r = reach(w, target)
  if (r.resolve && !r.resolve.ok) return { out: `Unable to resolve target system name ${target}.`, obs: [`trace:${target}:fail`], impact: 0, ok: false }
  const hops: string[] = []
  const add = (ms: string, name: string) => hops.push(`  ${hops.length + 1}    ${ms.padEnd(24)} ${name}`)
  const star = () => add('*        *        *', 'Request timed out.')
  const a = primary(w)
  if (r.via?.kind === 'vpn') { add('31 ms    30 ms    31 ms', '10.30.0.1'); add('32 ms    31 ms    32 ms', r.ip) }
  else if (['no-adapter', 'no-ip', 'apipa', 'no-gateway', 'bad-gateway', 'local-unreachable', 'conflict'].includes(r.why)) add(`${a?.ip ?? 'Local adapter'}`, 'reports: Destination host unreachable.')
  else {
    const gw = a?.gateway ?? ''
    if (r.ip !== gw && gw && !(r.host && r.host.ip.startsWith(gw.replace(/\d+$/, '')))) add('<1 ms    <1 ms    <1 ms', gw)
    if (r.host?.zone === 'internet' && r.why !== 'wan-down') { add(' 4 ms     4 ms     5 ms', '198.51.100.1'); add('11 ms    11 ms    12 ms', '198.51.100.77') }
    if (r.ok) add(r.host?.zone === 'internet' ? '14 ms    14 ms    15 ms' : ' 1 ms     1 ms     1 ms', r.ip)
    else { star(); star(); star() }
  }
  return { out: [`\nTracing route to ${r.resolve ? `${r.resolve.fqdn} [${r.ip}]` : r.ip}`, 'over a maximum of 30 hops:', '', ...hops, '', r.ok ? 'Trace complete.' : '^C (stopped after repeated timeouts)'].join('\n'), obs: [`trace:${target}:${r.ok ? 'ok' : 'fail'}`], impact: 0, ok: r.ok }
}

function nslookup(w: World, args: string[]): CmdResult {
  const [name, server] = args.filter((x) => !x.startsWith('-'))
  const a = primary(w)
  const srv = server ? (isIp(server) ? server : resolveName(w, server).ip) : (vpnUp(w) ? w.pc.adapters.vpn.dns[0] : a?.dns[0]) ?? ''
  const known = Object.values(w.net.hosts).find((h) => h.ip === srv)
  const head = `Server:  ${known?.fqdn ?? 'UnKnown'}\nAddress:  ${srv || '::1'}\n`
  if (!name) return { out: `Default ${head}`, obs: ['nslookup'], impact: 0, ok: true }
  // nslookup asks one server directly and ignores the hosts file and client cache.
  const r = resolveName(w, name, { server: srv, skipLocal: true })
  const key = Object.keys(w.net.hosts).find((k) => w.net.hosts[k].fqdn === r.fqdn) ?? (r.ok ? 'web' : name)
  const obs = [`nslookup:${key}:${r.ok ? 'ok' : 'fail'}`, ...(server ? [`nslookup:${key}:via:${srv}`] : [])]
  if (r.why === 'no-server') return { out: `DNS request timed out.\n    timeout was 2 seconds.\n${head}\nDNS request timed out.\n    timeout was 2 seconds.\n*** Request to UnKnown timed-out`, obs, impact: 0, ok: false }
  if (!r.ok) return { out: `${head}\n*** ${known?.fqdn ?? 'UnKnown'} can't find ${name}: Non-existent domain`, obs, impact: 0, ok: false }
  return { out: `${head}\nName:    ${r.fqdn}\nAddress:  ${r.ip}`, obs, impact: 0, ok: true }
}

const HELP = `Commands available in this simulated prompt:

Network
  ipconfig [/all /release /renew /flushdns /displaydns]
  ping   tracert   nslookup   arp -a   route print   netstat
  Test-NetConnection <host> [-Port n]   type hosts
  netsh wlan show interfaces   netsh winhttp show proxy
System
  systeminfo   hostname   whoami [/groups]   shutdown /r   logoff
  tasklist   taskkill /im <name> /f   chkdsk   sfc /scannow
  dism /online /cleanup-image /restorehealth
  sc query|qc|start|stop <service>   net start|stop <service>
Domain
  gpresult /r   gpupdate /force   net user <name> /domain   net use
  klist   w32tm /query /status   w32tm /resync   dsregcmd /status
  Test-ComputerSecureChannel [-Repair]
PowerShell
  Get-Service [name]   Get-Process   Get-ExecutionPolicy [-List]
  Start-Service, Stop-Service, Restart-Service <name>
  Set-Service <name> -StartupType Automatic|Manual|Disabled
  Get-ADUser <name>
  Unlock-ADAccount, Enable-ADAccount, Disable-ADAccount <name>
  Search-ADAccount -LockedOut
  Search-ADAccount -AccountDisabled
  Search-ADAccount -AccountInactive -TimeSpan <days>.00:00:00 -UsersOnly
  Add -WhatIf to a cmdlet that changes something, for a dry run.
Other
  cls   help

Use the up and down arrow keys for command history.`

const helpFor = (custom: CustomCommand[]): string => {
  const own = custom.map((c) => c.help).filter(Boolean)
  return own.length ? HELP.replace('\nOther\n', `\nThis ticket\n  ${own.join('\n  ')}\nOther\n`) : HELP
}

const POLICY = `
        Scope ExecutionPolicy
        ----- ---------------
MachinePolicy    RemoteSigned
   UserPolicy       Undefined
      Process       Undefined
  CurrentUser       Undefined
 LocalMachine       Undefined`

/** Real commands that are not simulated. Saying "not recognized" about them would teach something false. */
const REAL = new Set('add-adgroupmember assoc attrib bcdedit cd certutil cipher cleanmgr cmdkey control copy copy-item curl date defrag del dir diskpart driverquery echo enter-pssession eventvwr find findstr format get-adgroupmember get-childitem get-content get-eventlog get-filehash get-item get-winevent gpedit.msc icacls icm invoke-command lusrmgr.msc manage-bde md mkdir move msconfig msinfo32 mstsc nbtstat new-aduser ncpa.cpl netdom nltest path perfmon pnputil powercfg query quser reg regedit ren resmon robocopy runas set set-adaccountpassword set-aduser services.msc ssh start takeown taskmgr telnet time tree unblock-file wevtutil winget wmic xcopy'.split(' '))

const userDn = (w: World, id: string) => `CN=${w.ad.users[id].name},OU=${w.ad.users[id].ou.split('/').reverse().join(',OU=')},DC=corp,DC=kopjeview,DC=example`
/** One result for a command that did several things. */
const joined = (rs: CmdResult[]): CmdResult => ({ out: rs.map((x) => x.out).join('\n'), obs: [...new Set(rs.flatMap((x) => x.obs))], impact: Math.max(...rs.map((x) => x.impact)) as Impact, ok: rs.every((x) => x.ok) })
const noUser = (cmd: string, args: string[]) => `${cmd} : Cannot find an object with identity: '${args[0] ?? ''}' under: 'DC=corp,DC=kopjeview,DC=example'.`

export function runCommand(w: World, line: string, custom: CustomCommand[] = []): CmdResult {
  const full = normalise(line)
  const done = (out: string, obs: string[] = [], impact: Impact = 0, ok = true): CmdResult => ({ out, obs: [`cmd:${full}`, ...obs], impact, ok })
  if (!full) return { out: '', obs: [], impact: 0, ok: true }
  if (full === 'cls' || full === 'clear' || full === 'clear-host') return { out: '', obs: [], impact: 0, clear: true, ok: true }
  if (/^(help|\?|\/\?|get-help|get-command)$/.test(full)) return { out: helpFor(custom), obs: [], impact: 0, ok: true }

  const cu = custom.find((c) => new RegExp(c.match, 'i').test(full))
  if (cu) {
    const pick = (out: CustomCommand['out'] = []) => { const o = out.find((x) => test(w, x.when)); return o ? [fill(w, o.text)] : [] }
    const parts = (cu.each ?? []).filter((e) => !e.on || full.includes(e.on))
    // Text describes the state before the change, so it is collected first.
    const text = [...pick(cu.out), ...parts.flatMap((e) => pick(e.out))].join('\n')
    const changes = [cu, ...parts].filter((x) => x.set && test(w, x.setWhen))
    for (const c of changes) patch(w, c.set!)
    return done(text, cu.obs, changes.length ? cu.impact ?? 0 : 0)
  }
  // Sorting, filtering columns and quotes don't change what a cmdlet does here.
  const whatIf = /\s-(whatif|wi)\b/.test(full)
  const n = /^[a-z]+-[a-z]/.test(full) ? full.replace(/\s*\|\s*(select|select-object|sort|sort-object|ft|format-table|fl|format-list)\b.*$/, '').replace(/\s-(whatif|wi|verbose|force)\b/g, '').replace(/["']/g, '') : full
  const act = (id: string): CmdResult => { const r = runAction(w, id); return done(r.text, [r.ok ? `act:${id}` : `failed:${id}`], r.impact, r.ok) }
  // Cmdlets that change something do nothing with -WhatIf except say what they would do.
  const change = (name: string, target: string, id: string): CmdResult => (whatIf ? done(`What if: Performing the operation "${name}" on target "${target}".`, ['whatif']) : act(id))
  const svcTarget = (k: string) => `${w.pc.services[k].label} (${k})`
  const [cmd, ...args] = n.split(' ')
  const findSvc = (s: string) => Object.keys(w.pc.services).find((k) => k.toLowerCase() === s || w.pc.services[k].label.toLowerCase() === s)

  if (cmd.includes('-') && n.includes('|') && !/^search-adaccount [^|]*\|\s*disable-adaccount$/.test(n)) return done('This simulator can pass results on to Select-Object, Sort-Object, Format-Table and Format-List, and from Search-ADAccount to Disable-ADAccount. Run the parts one after the other instead.', [], 0, false)

  switch (cmd) {
    case 'hostname': return done(w.pc.host)
    case 'whoami': {
      const u = w.ad.users[w.pc.user]
      return done(args[0] === '/groups' ? `GROUP INFORMATION\n-----------------\n${u.groups.map((g) => `KOPJE\\${g}`).join('\n')}${w.flags.signedOut === false ? '\n\nNote: group membership is read at sign-in. Recent changes are not in this token.' : ''}` : `kopje\\${w.pc.user}`)
    }
    case 'ipconfig': {
      const f = args[0]
      if (!f || f === '/all') return done(ipconfig(w, f === '/all'), ['ipconfig'])
      if (f === '/release') { const a = primary(w); if (a?.dhcp) Object.assign(a, { ip: '', mask: '', gateway: '', dns: a.dnsAuto ? [] : a.dns }); return done(ipconfig(w, false), [], 0) }
      if (f === '/renew') {
        const key = Object.keys(w.pc.adapters).find((k) => w.pc.adapters[k] === primary(w))
        if (!key) return done('\nWindows IP Configuration\n\nNo operation can be performed on Ethernet while it has its media disconnected.', ['renew:fail'], 0, false)
        const r = renewLease(w, key)
        if (r.ok) return done(ipconfig(w, false), ['renew:ok'])
        const l = w.pc.adapters[key].label
        const msg = { static: `The operation failed as no adapter is in the state permissible for this operation. (${l} uses a static address.)`, service: `An error occurred while renewing interface ${l} : The RPC server is unavailable. (Is the DHCP Client service running?)`, media: 'Media disconnected.', timeout: `An error occurred while renewing interface ${l} : unable to contact your DHCP server. Request has timed out.` }[r.reason] ?? r.reason
        return done(`\nWindows IP Configuration\n\n${msg}`, ['renew:fail'], 0, false)
      }
      if (f === '/flushdns') { w.pc.dnsCache = {}; return done('\nWindows IP Configuration\n\nSuccessfully flushed the DNS Resolver Cache.', ['flushdns']) }
      if (f === '/displaydns') {
        const rows = [...Object.entries(w.pc.hostsFile), ...Object.entries(w.pc.dnsCache)]
        return done(rows.length ? rows.map(([k, ip]) => `    ${w.net.hosts[k]?.fqdn ?? k}\n    ----------------------------------------\n    A (Host) Record . . . : ${ip}\n`).join('\n') : 'Could not display the DNS Resolver Cache. (It is empty.)', ['displaydns'])
      }
      if (f === '/registerdns') return done('Registration of the DNS resource records for all adapters of this computer has been initiated.')
      return done(`Error: unrecognized or incomplete command line: ${f}`, [], 0, false)
    }
    case 'ping': { const r = ping(w, args); return { ...r, obs: [`cmd:${n}`, ...r.obs] } }
    case 'tracert': case 'pathping': { const r = tracert(w, args); return { ...r, obs: [`cmd:${n}`, ...r.obs] } }
    case 'nslookup': case 'resolve-dnsname': { const r = nslookup(w, args); return { ...r, obs: [`cmd:${n}`, ...r.obs] } }
    case 'arp': {
      const a = primary(w)
      return done(a?.ip ? `\nInterface: ${a.ip}\n  Internet Address      Physical Address      Type\n  ${(a.gateway || '-').padEnd(22)}00-1c-7f-3e-10-01     dynamic${w.flags.ipConflict ? `\n  ${a.ip.padEnd(22)}00-26-73-aa-19-c4     dynamic   (another device answers for this address)` : ''}` : 'No ARP Entries Found.', ['arp'])
    }
    case 'route': {
      const a = primary(w)
      return done(`IPv4 Route Table\n===========================================================================\nNetwork Destination        Netmask          Gateway       Interface  Metric\n${a?.gateway ? `          0.0.0.0          0.0.0.0  ${a.gateway.padStart(15)}  ${a.ip.padStart(14)}      25\n` : ''}${a?.ip ? `  ${a.ip} is on-link with mask ${a.mask} (/${prefixLen(a.mask)})` : 'No active routes'}`, ['route'])
    }
    case 'netstat': return done('Active Connections\n\n  Proto  Local Address          Foreign Address        State\n  TCP    127.0.0.1:49671        127.0.0.1:49672        ESTABLISHED\n  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING\n  TCP    0.0.0.0:445            0.0.0.0:0              LISTENING')
    case 'getmac': return done(Object.values(w.pc.adapters).filter((a) => a.mac).map((a) => `${a.mac}   ${a.label}`).join('\n'))
    case 'netsh': {
      const rest = args.join(' ')
      if (rest.startsWith('wlan show')) {
        const a = w.pc.adapters.wifi
        return done(rest.includes('networks') ? Object.entries(w.net.ssids).map(([k, s]) => `SSID : ${k}\n    Signal : ${s.signal}%\n    Notes  : ${s.note}`).join('\n\n') : a.enabled && a.link ? `    Name          : Wi-Fi\n    State         : connected\n    SSID          : ${a.ssid}\n    Signal        : ${a.signal}%\n    Receive rate  : ${a.speed}` : `    Name          : Wi-Fi\n    State         : disconnected\n    Radio status  : Hardware On, Software ${a.enabled ? 'On' : 'Off'}`, ['wlan'])
      }
      if (rest === 'winhttp show proxy' || rest.includes('proxy')) return done('Current WinHTTP proxy settings:\n\n    Direct access (no proxy server).\n\nNote: this is the proxy for system services. Browsers use the one in Settings > Network & internet > Proxy.')
      if (rest === 'winsock reset' || rest === 'int ip reset') { w.pc.pendingReboot = true; return done('Successfully reset. You must restart the computer in order to complete the reset.', [], 2) }
      const dns = /^(?:interface|int) (?:ip|ipv4) set (dns|dnsservers|address) (?:name=)?"?(ethernet|wi-fi)"? (?:source=)?dhcp$/.exec(rest)
      if (dns) return act(`${dns[1] === 'address' ? 'net.dhcp' : 'net.dnsauto'}:${dns[2] === 'wi-fi' ? 'wifi' : 'eth'}`)
      return done('The following command was not found or is not simulated. Try: netsh wlan show interfaces, netsh winhttp show proxy, netsh interface ip set dns "Ethernet" dhcp', [], 0, false)
    }
    case 'type': case 'cat': case 'more':
      if (n.includes('hosts')) {
        const e = Object.entries(w.pc.hostsFile)
        return done(`# Copyright (c) 1993-2009 Microsoft Corp.\n# This is a sample HOSTS file used by Microsoft TCP/IP for Windows.\n#\n${e.map(([k, ip]) => `${ip.padEnd(18)}${w.net.hosts[k]?.fqdn ?? k}`).join('\n') || '# localhost name resolution is handled within DNS itself.'}`, ['hosts'])
      }
      return done('The system cannot find the file specified.', [], 0, false)
    case 'net': {
      if (args[0] === 'start' && args[1]) { const k = findSvc(args.slice(1).join(' ').replace(/"/g, '')); return k ? act(`svc.start:${k}`) : done('The service name is invalid.', [], 0, false) }
      if (args[0] === 'stop' && args[1]) { const k = findSvc(args.slice(1).join(' ').replace(/"/g, '')); return k ? act(`svc.stop:${k}`) : done('The service name is invalid.', [], 0, false) }
      if (args[0] === 'start') return done(`These Windows services are started:\n\n${Object.values(w.pc.services).filter((s) => s.status === 'Running').map((s) => `   ${s.label}`).join('\n')}`, ['services'])
      if (args[0] === 'user' && args[1]) {
        const u = own(w.ad.users, args[1])
        if (!u) return done('The user name could not be found.', [], 0, false)
        return done([`User name                    ${args[1]}`, `Full Name                    ${u.name}`, `Account active               ${u.enabled ? (u.locked ? 'Locked' : 'Yes') : 'No'}`, `Password last set            ${u.lastSet}`, `Password expires             ${u.pwExpired ? 'Expired' : 'In 56 days'}`, `Last logon                   ${u.lastLogon}`, `Global Group memberships     ${u.groups.map((g) => `*${g}`).join('\n                             ')}`].join('\n'), [`aduser:${args[1]}`])
      }
      if (args[0] === 'use') {
        if (args[1] && /^[a-z]:$/.test(args[1])) {
          const l = args[1][0].toUpperCase()
          if (!w.pc.drives[l] && !args[2]) return done('The network connection could not be found.', [], 0, false)
          return args.includes('/delete') ? done(`${l}: was deleted successfully.`) : act(`drive.map:${l}`)
        }
        return done(`Status       Local     Remote                    Network\n-------------------------------------------------------------------\n${Object.entries(w.pc.drives).map(([l, d]) => `${(d.status === 'OK' && reach(w, 'fs01').ok ? 'OK' : 'Unavailable').padEnd(13)}${l}:        ${d.path.padEnd(26)}Microsoft Windows Network`).join('\n')}`, ['drives'])
      }
      return done('The syntax of this command is: net [ start | stop | user | use ]', [], 0, false)
    }
    case 'get-service': {
      const k = findSvc(args.filter((a) => !a.startsWith('-')).join(' ')); const start = /starttype|startuptype|format-list|\| ?fl\b/.test(full); const list = Object.entries(w.pc.services).filter(([key]) => !k || key === k)
      if (args.length && !k) return done(`Get-Service : Cannot find any service with service name '${args.join(' ')}'.`, [], 0, false)
      return done([`Status    ${start ? 'StartType   ' : ''}Name                DisplayName`, `------    ${start ? '---------   ' : ''}----                -----------`, ...list.map(([key, s]) => `${s.status.padEnd(10)}${start ? s.startup.padEnd(12) : ''}${key.padEnd(20)}${s.label}`)].join('\n'), ['services', ...(k ? [`svc:${k}`] : [])])
    }
    case 'sc': {
      const [verb, ...name] = args; const k = findSvc(name.join(' ').replace(/"/g, ''))
      if (!['query', 'queryex', 'qc', 'start', 'stop'].includes(verb)) return done('Usage: sc [query | qc | start | stop] <service>', [], 0, false)
      if (!k) return done(name.length ? `[SC] ${verb === 'query' ? 'EnumQueryServicesStatus:' : ''}OpenService FAILED 1060:\n\nThe specified service does not exist as an installed service.` : Object.entries(w.pc.services).filter(([, s]) => s.status === 'Running').map(([key, s]) => `SERVICE_NAME: ${key}\nDISPLAY_NAME: ${s.label}\n        STATE              : 4  RUNNING\n`).join('\n'), name.length ? [] : ['services'], 0, !name.length)
      if (verb === 'start' || verb === 'stop') return act(`svc.${verb}:${k}`)
      const s = w.pc.services[k]
      const kind = s.startup === 'Automatic' ? '2   AUTO_START' : s.startup === 'Disabled' ? '4   DISABLED' : '3   DEMAND_START'
      return done(verb === 'qc' ? `[SC] QueryServiceConfig SUCCESS\n\nSERVICE_NAME: ${k}\n        START_TYPE         : ${kind}\n        DISPLAY_NAME       : ${s.label}` : `SERVICE_NAME: ${k}\n        STATE              : ${s.status === 'Running' ? '4  RUNNING' : '1  STOPPED'}\n\nTo see how it starts, use: sc qc ${k}`, ['services', `svc:${k}`])
    }
    case 'start-service': case 'stop-service': case 'restart-service': {
      const s = args.filter((a) => !a.startsWith('-')).join(' '); const k = findSvc(s); const name = `${cmd[0].toUpperCase()}${cmd.slice(1).replace('-s', '-S')}`
      return k ? change(name, svcTarget(k), `svc.${cmd.split('-')[0]}:${k}`) : done(`${name} : Cannot find any service with service name '${s}'.`, [], 0, false)
    }
    case 'set-service': {
      const mode = /-(?:startuptype|starttype) (automatic|manual|disabled)\b/.exec(n)?.[1]; const status = /-status (running|stopped)\b/.exec(n)?.[1]
      const s = n.replace(/^set-service/, '').replace(/-(startuptype|starttype|status) \S+/g, '').replace(/-name\b/, '').trim(); const k = findSvc(s)
      if (!k) return done(`Set-Service : Service ${s || '(no name given)'} was not found on computer '.'.`, [], 0, false)
      if (!mode && !status) return done('Example: Set-Service Spooler -StartupType Automatic -Status Running', [], 0, false)
      if (whatIf) return done(`What if: Performing the operation "Set-Service" on target "${svcTarget(k)}".`, ['whatif'])
      const rs = [...(mode ? [act(`svc.startup:${k}|${mode[0].toUpperCase()}${mode.slice(1)}`)] : []), ...(status ? [act(`svc.${status === 'running' ? 'start' : 'stop'}:${k}`)] : [])]
      return joined(rs)
    }
    case 'get-executionpolicy': return done(args.includes('-list') ? POLICY : 'RemoteSigned', ['execpolicy'])
    case 'set-executionpolicy': return done('Set-ExecutionPolicy : Windows PowerShell updated your execution policy successfully, but the setting is overridden by a policy defined at a more specific scope. Due to the override, your shell will retain its current effective execution policy of RemoteSigned. Type "Get-ExecutionPolicy -List" to view your execution policy settings.', ['execpolicy:set'], 0, false)
    case 'powershell': case 'pwsh': return done('You don\'t need to start PowerShell here. This prompt takes PowerShell cmdlets as well as Windows commands. Type help to see them.', [], 0, args.length === 0)
    case 'tasklist': case 'get-process': return done(`Image Name                     Mem Usage   CPU\n========================= ============ ======\n${Object.values(w.pc.procs).map((p) => `${p.name.padEnd(26)}${`${p.mem} MB`.padStart(11)}${`${p.cpu}%`.padStart(7)}`).join('\n')}`, ['tasks'])
    case 'taskkill': { const im = /\/im (\S+)/.exec(n)?.[1]; const k = Object.keys(w.pc.procs).find((p) => w.pc.procs[p].name.toLowerCase() === im); return k ? act(`proc.end:${k}`) : done(`ERROR: The process "${im ?? ''}" not found.`, [], 0, false) }
    case 'systeminfo': return done([`Host Name:                 ${w.pc.host}`, `OS Name:                   Microsoft ${w.pc.os}`, `System Type:               x64-based PC`, `System Boot Time:          ${w.pc.uptimeDays === 0 ? 'Today' : `${w.pc.uptimeDays} days ago`}`, `Total Physical Memory:     ${w.pc.ram} MB`, `Domain:                    ${w.pc.joined ? DOMAIN : 'WORKGROUP'}`, `Logon Server:              \\\\DC01`, `Time Zone:                 (${w.pc.time.zone})`].join('\n'), ['sysinfo'])
    case 'ver': case 'winver': return done(`Microsoft ${w.pc.os}`)
    case 'sfc': {
      if (args[0] !== '/scannow') return done('Usage: SFC [/SCANNOW] [/VERIFYONLY]', [], 0, false)
      const st = w.pc.integrity
      if (st === 'corrupt') { w.pc.integrity = 'ok'; return done('Verification 100% complete.\n\nWindows Resource Protection found corrupt files and successfully repaired them.', ['sfc:repaired']) }
      return done(`Verification 100% complete.\n\n${st === 'ok' ? 'Windows Resource Protection did not find any integrity violations.' : 'Windows Resource Protection found corrupt files but was unable to fix some of them.\nFor online repairs, details are included in the CBS log file located at windir\\Logs\\CBS\\CBS.log.'}`, [st === 'ok' ? 'sfc:clean' : 'sfc:failed'], 0, st === 'ok')
    }
    case 'dism': {
      const scan = n.includes('/scanhealth') || n.includes('/checkhealth')
      if (scan) return done(w.pc.integrity === 'store-corrupt' ? 'The component store is repairable.\nThe operation completed successfully.' : 'No component store corruption detected.\nThe operation completed successfully.', ['dism:scan'])
      if (!n.includes('/restorehealth')) return done('Example: DISM /Online /Cleanup-Image /RestoreHealth', [], 0, false)
      if (!reach(w, 'web').ok) return done('Error: 0x800f081f\nThe source files could not be found.', ['dism:fail'], 0, false)
      if (w.pc.integrity === 'store-corrupt') w.pc.integrity = 'corrupt'
      return done('[==========================100.0%==========================]\nThe restore operation completed successfully.\nThe operation completed successfully.', ['dism:restore'])
    }
    case 'chkdsk': return done(`The type of the file system is NTFS.\nWindows has scanned the file system and found ${w.pc.disks.C.health === 'Healthy' ? 'no problems' : 'problems'}.\n${w.pc.disks.C.health === 'Healthy' ? '0 KB in bad sectors.' : '8192 KB in bad sectors.'}`, ['chkdsk'])
    case 'gpupdate': { const r = reach(w, 'dc01').ok && w.ad.computers[w.pc.host]?.trust === 'ok'; return done(r ? 'Updating policy...\n\nComputer Policy update has completed successfully.\nUser Policy update has completed successfully.' : 'Updating policy...\n\nUser policy could not be updated successfully. The following errors were encountered:\nThe processing of Group Policy failed because of lack of network connectivity to a domain controller.', [`gpupdate:${r ? 'ok' : 'fail'}`], 0, r) }
    case 'gpresult': return done(`RSOP data for KOPJE\\${w.pc.user} on ${w.pc.host}\n\nUSER SETTINGS\n    OU: ${w.ad.users[w.pc.user].ou}\n    Applied Group Policy Objects\n    -----------------------------\n${w.pc.gpos.map((g) => `        ${g}`).join('\n')}\n\n    The user is a part of the following security groups\n    --------------------------------------------------\n${w.ad.users[w.pc.user].groups.map((g) => `        ${g}`).join('\n')}`, ['gpresult'])
    case 'w32tm': {
      if (n.includes('/resync')) return act('time.sync')
      if (n.includes('/query')) return done(w.pc.services.W32Time.status === 'Running' ? `Source: ${w.pc.time.source}\nLast Successful Sync Time: ${w.pc.time.offsetMin ? 'unspecified' : 'Today'}\nPhase Offset: ${w.pc.time.offsetMin * 60}.0s` : 'The following error occurred: The service has not been started. (0x80070426)', ['time'])
      return done('Try: w32tm /query /status  or  w32tm /resync', [], 0, false)
    }
    case 'klist': if (args[0] === 'purge') { w.flags.signedOut = true; return done('Current LogonId is 0:0x3e7\n        Deleting all tickets:\n        Ticket(s) purged!', ['act:pc.signout'], 0) } return done('Cached Tickets: (2)\n#0> krbtgt/CORP.KOPJEVIEW.EXAMPLE\n#1> cifs/fs01.corp.kopjeview.example')
    case 'shutdown': return n.includes('/r') ? act('pc.restart') : done('To restart the user\'s PC use: shutdown /r', [], 0, false)
    case 'restart-computer': return act('pc.restart')
    case 'logoff': return act('pc.signout')
    case 'dsregcmd': return done(`+----------------------------------------------------------------------+\n| Device State                                                         |\n+----------------------------------------------------------------------+\n             AzureAdJoined : YES\n              DomainJoined : ${w.pc.joined ? 'YES' : 'NO'}\n                DomainName : KOPJE`, ['dsreg'])
    case 'test-computersecurechannel': {
      const c = w.ad.computers[w.pc.host]
      if (n.includes('-repair') && c.trust !== 'ok') { if (!reach(w, 'dc01').ok) return done('Test-ComputerSecureChannel : Cannot contact a domain controller.', [], 0, false); c.trust = 'ok'; return done('True', ['channel:repaired'], 1) }
      return done(c.trust === 'ok' ? 'True' : 'False', [`channel:${c.trust}`])
    }
    case 'get-aduser': {
      const id = args.find((x) => !x.startsWith('-') && own(w.ad.users, x)) ?? ''
      const u = own(w.ad.users, id)
      if (!u) return done(noUser(cmd, args), [], 0, false)
      return done(`Name            : ${u.name}\nEnabled         : ${u.enabled ? 'True' : 'False'}\nLockedOut       : ${u.locked ? 'True' : 'False'}\nPasswordExpired : ${u.pwExpired ? 'True' : 'False'}\nBadLogonCount   : ${u.badCount}\nLastLogonDate   : ${u.lastLogon}\nOU              : ${u.ou}`, [`aduser:${id}`])
    }
    case 'unlock-adaccount': case 'enable-adaccount': case 'disable-adaccount': {
      // Takes one name, or several with commas between them.
      const ids = args.flatMap((x) => x.split(',')).filter((x) => x && !x.startsWith('-')); const wrong = ids.find((x) => !own(w.ad.users, x))
      if (!ids.length || wrong) return done(noUser(cmd, wrong ? [wrong] : []), [], 0, false)
      return joined(ids.map((id) => change('Set', userDn(w, id), `ad.${cmd.split('-')[0]}:${id}`)))
    }
    case 'search-adaccount': {
      const all = Object.entries(w.ad.users)
      const table = (rows: typeof all) => ['Name                      SamAccountName  Enabled  LastLogonDate', '----                      --------------  -------  -------------', ...rows.map(([k, u]) => `${u.name.padEnd(26)}${k.padEnd(16)}${(u.enabled ? 'True' : 'False').padEnd(9)}${u.lastLogon === 'Never' ? '' : u.lastLogon}`.trimEnd())].join('\n')
      if (args.includes('-accountdisabled')) { const x = all.filter(([, u]) => !u.enabled); return done(x.length ? table(x) : 'No disabled accounts.', ['disabled:list']) }
      if (!args.includes('-accountinactive')) { const x = all.filter(([, u]) => u.locked); return done(x.map(([k, u]) => `${u.name} (${k})`).join('\n') || 'No locked accounts.', x.map(([k]) => `aduser:${k}`)) }
      const days = Number(/-timespan \(?(?:new-timespan -days )?(\d+)(?:\.\d+:\d+:\d+|\))/.exec(n)?.[1] ?? 0)
      if (!days) return done('Write the time span as days.hours:minutes:seconds. For 90 days: Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly', [], 0, false)
      const rows = all.filter(([, u]) => u.lastLogon === 'Never' || Number(/^(\d+) days ago/.exec(u.lastLogon)?.[1] ?? 0) >= days)
      if (!/\|\s*disable-adaccount\b/.test(n)) return done(rows.length ? table(rows) : 'No inactive accounts.', ['inactive:list'])
      const rs = rows.map(([k]) => change('Set', userDn(w, k), `ad.disable:${k}`))
      return rs.length ? joined(rs) : done('No inactive accounts.', ['inactive:list'])
    }
    case 'test-netconnection': case 'tnc': {
      const t = args.find((x) => !x.startsWith('-') && !/^\d+$/.test(x)) ?? args[0]
      if (!t) return done('Usage: Test-NetConnection <host> [-Port <n>]', [], 0, false)
      const port = Number(/-port (\d+)/.exec(n)?.[1] ?? 0)
      const r = reach(w, t)
      const open = r.ok && Boolean(port) && (r.host?.ports.includes(port) ?? false)
      const key = hostKey(w, r.host) ?? t
      return done(`ComputerName     : ${t}\nRemoteAddress    : ${r.ip || '(name resolution failed)'}\n${port ? `RemotePort       : ${port}\nTcpTestSucceeded : ${open ? 'True' : 'False'}` : `PingSucceeded    : ${r.ok && r.host?.icmp !== false ? 'True' : 'False'}`}`, [`tnc:${key}${port ? `:${port}` : ''}:${(port ? open : r.ok) ? 'ok' : 'fail'}`], 0, port ? open : r.ok)
    }
    case 'exit': return done('This prompt stays open for the whole ticket.')
    default:
      if (REAL.has(cmd)) return done(`'${cmd}' is a real Windows command, but this simulator doesn't include it. Type help to see what you can use.`, [], 0, false)
      return done(`'${line.trim().split(/\s+/)[0]}' is not recognized as an internal or external command,\noperable program or batch file. Type help to see what this prompt supports.`, [], 0, false)
  }
}
