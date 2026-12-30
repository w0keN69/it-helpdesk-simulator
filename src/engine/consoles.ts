import type { World } from './baseWorld'
import type { Act, Block, ConsoleId, NodeDef, Scenario } from './types'
import { isApipa } from './network'
import { APP_NAMES, fill, test } from './state'

// Consoles are pure functions from world state to a small block vocabulary that the UI renders.

export const CONSOLES: { id: ConsoleId; label: string; about: string }[] = [
  { id: 'pc', label: "User's PC", about: 'Remote session on the user\'s Windows computer' },
  { id: 'net', label: 'Network', about: 'DHCP, DNS, switch port and internet link' },
  { id: 'ad', label: 'Active Directory', about: 'Users, groups and computers in the domain' },
  { id: 'm365', label: 'Microsoft 365 and Entra', about: 'Licences, mailboxes, sign-ins and service health' },
  { id: 'azure', label: 'Azure', about: 'Cloud resources and access control' },
  { id: 'sec', label: 'Security', about: 'Reported messages, alerts and device response' },
  { id: 'bench', label: 'Workbench', about: 'Hands-on hardware checks' },
]

const PC_NODES: NodeDef[] = [
  { id: 'apps', label: 'Open an app', group: 'Reproduce' },
  { id: 'taskmgr', label: 'Task Manager', group: 'Investigate' },
  { id: 'events', label: 'Event Viewer', group: 'Investigate' },
  { id: 'network', label: 'Network settings', group: 'Configure' },
  { id: 'services', label: 'Services', group: 'Configure' },
  { id: 'devices', label: 'Device Manager', group: 'Configure' },
  { id: 'storage', label: 'Storage', group: 'Configure' },
  { id: 'printers', label: 'Printers', group: 'Configure' },
  { id: 'settings', label: 'Updates, time and security', group: 'Configure' },
  { id: 'drives', label: 'Drives and saved credentials', group: 'Configure' },
  { id: 'power', label: 'Restart and sign out', group: 'Configure' },
]

const defaults: Record<ConsoleId, (w: World) => NodeDef[]> = {
  pc: (w) => (w.pc.boots ? PC_NODES : []),
  net: () => [
    { id: 'dhcp', label: 'DHCP scopes', group: 'Services' }, { id: 'dns', label: 'DNS records', group: 'Services' },
    { id: 'port', label: 'Switch port', group: 'Access' }, { id: 'wifi', label: 'Wi-Fi networks', group: 'Access' }, { id: 'wan', label: 'Internet and VPN', group: 'Edge' },
  ],
  ad: (w) => [
    { id: `user-${w.pc.user}`, label: w.pc.name, group: 'Ticket user' },
    { id: 'users', label: 'All users', group: 'Directory' }, { id: 'groups', label: 'Groups', group: 'Directory' }, { id: 'computers', label: 'Computers', group: 'Directory' },
  ],
  m365: (w) => [
    { id: `user-${w.pc.user}`, label: w.pc.name, group: 'Ticket user' },
    { id: 'users', label: 'All users', group: 'Administration' }, { id: 'licenses', label: 'Licences', group: 'Administration' }, { id: 'health', label: 'Service health', group: 'Administration' },
  ],
  azure: () => [], sec: () => [], bench: () => [],
}

const appsOn = (w: World, c: ConsoleId): string[] => Object.keys(w.apps).filter((id) => (w.apps[id].on ?? 'pc') === c)

export function nodesFor(w: World, c: ConsoleId, sc?: Scenario): NodeDef[] {
  const extra = (sc?.nodes ?? []).filter((n) => n.console === c && test(w, n.when)).map(({ id, label, group }) => ({ id, label, group }))
  const checks: NodeDef[] = c !== 'pc' && appsOn(w, c).length ? [{ id: 'checks', label: 'Checks and tests', group: 'Verify' }] : []
  return [...defaults[c](w), ...extra, ...checks]
}

const a = (id: string, label: string, more: Partial<Act> = {}): Act => ({ do: id, label, ...more })

function pcView(w: World, n: string): Block[] {
  const { pc } = w
  switch (n) {
    case 'apps': return [
      { t: 'note', text: 'Reproduce the problem before you change anything, and come back here to prove the fix.' },
      { t: 'acts', title: 'Launch as the user', acts: [...new Set([...appsOn(w, 'pc'), 'web', 'intranet', 'track', 'outlook', 'teams', 'files', 'print'])].map((id) => a(`app:${id}`, w.apps[id]?.name ?? APP_NAMES[id] ?? id)) },
    ]
    case 'taskmgr': {
      const procs = Object.entries(pc.procs).sort((x, y) => y[1].cpu + y[1].disk - x[1].cpu - x[1].disk)
      const cpu = Math.min(100, procs.reduce((s, [, p]) => s + p.cpu, 0)); const mem = Math.min(99, Math.round(procs.reduce((s, [, p]) => s + p.mem, 0) / pc.ram * 100) + 18); const disk = Math.min(100, procs.reduce((s, [, p]) => s + p.disk, 0))
      return [
        { t: 'props', title: 'Performance', rows: [{ k: 'CPU', v: `${cpu}%`, tone: cpu > 85 ? 'bad' : 'ok' }, { k: 'Memory', v: `${mem}% of ${Math.round(pc.ram / 1024)} GB`, tone: mem > 88 ? 'bad' : 'ok' }, { k: 'Disk', v: `${disk}%`, tone: disk > 85 ? 'bad' : 'ok' }, { k: 'Up time', v: `${pc.uptimeDays} days`, tone: pc.uptimeDays > 20 ? 'warn' : undefined }] },
        { t: 'table', title: 'Processes', cols: ['Name', 'What it is', 'CPU', 'Memory', 'Disk', ''], rows: procs.map(([id, p]) => ({ cells: [p.name, p.about, { text: `${p.cpu}%`, tone: p.cpu > 50 ? 'bad' : undefined }, { text: `${p.mem} MB`, tone: p.mem > 4000 ? 'bad' : undefined }, { text: `${p.disk}%`, tone: p.disk > 50 ? 'bad' : undefined }], acts: [a(`proc.end:${id}`, 'End task')] })) },
        { t: 'table', title: 'Startup apps', cols: ['Name', 'Startup impact', 'Status', ''], rows: Object.entries(pc.startup).map(([id, s]) => ({ cells: [s.label, s.impact, s.on ? 'Enabled' : 'Disabled'], acts: [s.on ? a(`startup.off:${id}`, 'Disable') : a(`startup.on:${id}`, 'Enable')] })) },
      ]
    }
    case 'events': return [{ t: 'table', title: 'Recent events, newest first', cols: ['Level', 'Time', 'Source', 'ID', 'Description'], rows: [...pc.events].sort((x, y) => y.time.localeCompare(x.time)).map((e) => ({ cells: [{ text: e.level, tone: e.level === 'Error' || e.level === 'Critical' ? 'bad' : e.level === 'Warning' ? 'warn' : undefined }, e.time, `${e.log}: ${e.src}`, String(e.id), e.text] })) }]
    case 'network': return [
      ...Object.entries(pc.adapters).map(([id, x]): Block => ({
        t: 'props', title: x.label,
        rows: [
          { k: 'Status', v: !x.enabled ? 'Disabled' : !x.link ? (x.kind === 'ethernet' ? 'Network cable unplugged' : 'Not connected') : x.kind === 'wifi' ? `Connected to ${x.ssid}` : 'Connected', tone: !x.enabled ? 'warn' : x.link ? 'ok' : 'muted' },
          ...(x.enabled && x.link ? [
            { k: 'IP assignment', v: x.dhcp ? 'Automatic (DHCP)' : 'Manual' }, { k: 'IPv4 address', v: x.ip || 'None', tone: isApipa(x.ip) || !x.ip ? 'bad' as const : undefined }, { k: 'Subnet mask', v: x.mask || 'None' }, { k: 'Default gateway', v: x.gateway || 'None' },
            { k: 'DNS servers', v: `${x.dns.join(', ') || 'None'}${x.dnsAuto ? ' (automatic)' : ' (manual)'}` }, { k: 'Link speed', v: x.speed, tone: x.speed === '10 Mbps' ? 'bad' as const : undefined },
            ...(x.kind === 'wifi' ? [{ k: 'Signal', v: `${x.signal}%`, tone: x.signal < 35 ? 'bad' as const : undefined }] : []),
          ] : []),
        ],
        acts: x.kind === 'vpn' ? [x.link && x.ip ? a('net.vpnoff', 'Disconnect') : a('net.vpnon', 'Connect')] : [
          x.enabled ? a(`net.disable:${id}`, 'Disable adapter') : a(`net.enable:${id}`, 'Enable adapter'),
          ...(x.enabled && x.link && !(x.dhcp && x.dnsAuto) ? [a(`net.dhcp:${id}`, 'Set IP and DNS to automatic'), ...(!x.dnsAuto ? [a(`net.dnsauto:${id}`, 'Set DNS only to automatic')] : [])] : []),
          ...(x.kind === 'wifi' && x.enabled ? [a('net.wifi', 'Connect', { choose: { label: 'Wi-Fi network', options: Object.keys(w.net.ssids).map((s) => ({ v: s, label: `${s} (${w.net.ssids[s].signal}%)` })) } })] : []),
          ...(x.enabled && x.link ? [a(`net.static:${id}`, 'Save manual settings', { inputs: [{ label: 'IP address', value: x.ip }, { label: 'Subnet mask', value: x.mask }, { label: 'Gateway', value: x.gateway }, { label: 'DNS servers', value: x.dns.join(', ') }] })] : []),
        ],
      })),
      { t: 'props', title: 'Proxy and name overrides', rows: [{ k: 'Manual proxy', v: pc.proxy.on ? `On: ${pc.proxy.server}` : 'Off' }, ...Object.entries(pc.hostsFile).map(([k, ip]) => ({ k: 'Hosts file entry', v: `${ip}  ${w.net.hosts[k]?.fqdn ?? k}` }))], acts: [...(pc.proxy.on ? [a('net.proxyoff', 'Turn manual proxy off')] : []), ...Object.keys(pc.hostsFile).map((k) => a(`net.hostsrm:${k}`, `Remove hosts entry for ${w.net.hosts[k]?.fqdn.split('.')[0] ?? k}`))] },
    ]
    case 'services': return [{ t: 'table', cols: ['Service', 'What it does', 'Status', 'Startup type', ''], rows: Object.entries(pc.services).map(([id, s]) => ({ cells: [s.label, s.desc, { text: s.status, tone: s.status === 'Running' ? 'ok' : 'warn' }, s.startup], acts: [s.status === 'Running' ? a(`svc.restart:${id}`, 'Restart') : a(`svc.start:${id}`, 'Start'), ...(s.status === 'Running' ? [a(`svc.stop:${id}`, 'Stop')] : []), a(`svc.startup:${id}`, 'Set startup type', { choose: { label: 'Startup type', options: ['Automatic', 'Manual', 'Disabled'].map((v) => ({ v, label: v })) } })] })) }]
    case 'devices': return [{ t: 'table', cols: ['Device', 'Category', 'State', 'Driver', ''], rows: Object.entries(pc.devices).map(([id, d]) => ({ cells: [d.label, d.cat, { text: d.status === 'ok' ? 'Working properly' : d.code || d.status, tone: d.status === 'ok' ? 'ok' : 'bad' }, `${d.driver} (${d.date})`], acts: [a(`dev.update:${id}`, 'Update driver'), a(`dev.rollback:${id}`, 'Roll back driver'), d.status === 'disabled' ? a(`dev.enable:${id}`, 'Enable') : a(`dev.disable:${id}`, 'Disable')] })) }]
    case 'storage': return [
      { t: 'table', title: 'Drives', cols: ['Drive', 'Type', 'Free', 'Size', 'Health'], rows: Object.entries(pc.disks).map(([l, d]) => ({ cells: [`${l}: ${d.label}`, d.type, { text: `${d.free} GB`, tone: d.free < 10 ? 'bad' : 'ok', meter: Math.round((1 - d.free / d.total) * 100) }, `${d.total} GB`, { text: d.health, tone: d.health === 'Healthy' ? 'ok' : 'bad' }] })) },
      { t: 'table', title: 'What is using space', cols: ['Item', 'Size', 'About', ''], rows: Object.entries(pc.junk).map(([id, j]) => ({ cells: [j.label, `${j.gb} GB`, j.note], acts: [a(`disk.clean:${id}`, 'Remove', j.safe ? {} : { confirm: `Permanently remove "${j.label}"?` })] })), empty: 'Nothing unusual is using space.' },
    ]
    case 'printers': return [{ t: 'table', cols: ['Printer', 'Port', 'Status', 'Queue', ''], rows: Object.entries(pc.printers).map(([id, p]) => ({ cells: [`${p.label}${p.isDefault ? ' (default)' : ''}`, p.port, { text: p.status, tone: p.status === 'Ready' ? 'ok' : 'bad' }, p.queue.length ? p.queue.join('; ') : 'Empty'], acts: [a(`print.clear:${id}`, 'Cancel all jobs'), ...(!p.isDefault ? [a(`print.default:${id}`, 'Set as default')] : []), ...(p.status.startsWith('Offline (Use') ? [a(`print.online:${id}`, 'Turn off Use Printer Offline')] : []), a(`print.remove:${id}`, 'Remove')] })) }, { t: 'acts', title: 'Test', acts: [a('app:print', 'Print a test page')] }]
    case 'settings': return [
      { t: 'props', title: 'Windows Update', rows: [{ k: 'Status', v: pc.updates.status, tone: pc.updates.status === 'Up to date' ? 'ok' : 'warn' }, { k: 'Last checked', v: pc.updates.last }, { k: 'Waiting', v: pc.updates.pending.join(', ') || 'Nothing' }, ...(pc.updates.error ? [{ k: 'Last error', v: pc.updates.error, tone: 'bad' as const }] : [])], acts: [a('upd.install', 'Install updates')] },
      { t: 'props', title: 'Date and time', rows: [{ k: 'Clock', v: pc.time.offsetMin ? `${Math.abs(pc.time.offsetMin)} minutes ${pc.time.offsetMin < 0 ? 'behind' : 'ahead'}` : 'Correct', tone: pc.time.offsetMin ? 'bad' : 'ok' }, { k: 'Time zone', v: pc.time.zone }, { k: 'Source', v: pc.time.source }], acts: [a('time.sync', 'Sync now')] },
      { t: 'props', title: 'Windows Security', rows: [{ k: 'Firewall', v: pc.firewall ? 'On' : 'Off', tone: pc.firewall ? 'ok' : 'bad' }, { k: 'Real-time protection', v: pc.defender.realtime ? 'On' : 'Off', tone: pc.defender.realtime ? 'ok' : 'bad' }, { k: 'Definitions', v: pc.defender.defs }, { k: 'Threats', v: pc.defender.threats.join(', ') || 'No current threats' }, { k: 'BitLocker', v: pc.bitlocker }], acts: [pc.firewall ? a('pc.fwoff', 'Turn firewall off') : a('pc.fwon', 'Turn firewall on'), pc.defender.realtime ? a('pc.avoff', 'Turn real-time protection off') : a('pc.avon', 'Turn real-time protection on')] },
    ]
    case 'drives': return [
      { t: 'table', title: 'Mapped drives', cols: ['Drive', 'Path', 'Status', ''], rows: Object.entries(pc.drives).map(([l, d]) => ({ cells: [`${l}:`, d.path, { text: d.status, tone: d.status === 'OK' ? 'ok' : 'bad' }], acts: [a(`drive.map:${l}`, 'Reconnect')] })) },
      { t: 'table', title: 'Credential Manager: Windows credentials', cols: ['Target', 'State', ''], rows: Object.keys(pc.creds).map((k) => ({ cells: [k.replace(/_/g, '.'), 'Saved user name and password'], acts: [a(`cred.rm:${k}`, 'Remove')] })), empty: 'No saved credentials.' },
    ]
    case 'power': return [{ t: 'props', rows: [{ k: 'Up time', v: `${pc.uptimeDays} days` }, { k: 'Restart pending', v: pc.pendingReboot ? 'Yes' : 'No', tone: pc.pendingReboot ? 'warn' : undefined }], acts: [a('pc.restart', 'Restart the PC'), a('pc.signout', 'Sign the user out and in')] }, { t: 'note', text: 'Ask the user to save their work first.' }]
    default: return []
  }
}

function netView(w: World, n: string): Block[] {
  switch (n) {
    case 'dhcp': return [{ t: 'table', cols: ['Scope', 'Range', 'In use', 'Stale leases', 'Lease', ''], rows: Object.entries(w.net.scopes).filter(([k]) => k !== 'home').map(([id, s]) => ({ cells: [`${s.label} (VLAN ${s.vlan})`, `${s.start} to ${s.end}`, { text: `${s.used} of ${s.total}`, tone: s.used >= s.total ? 'bad' : s.used / s.total > 0.9 ? 'warn' : 'ok', meter: Math.round(s.used / s.total * 100) }, String(s.stale), `${s.leaseH} hours`], acts: [a(`dhcp.stale:${id}`, 'Release stale leases')] })) }, { t: 'props', title: 'DHCP server', rows: [{ k: 'dc01', v: w.net.dhcp.up ? 'Running' : 'Not responding', tone: w.net.dhcp.up ? 'ok' : 'bad' }] }]
    case 'dns': return [{ t: 'table', title: 'Zone corp.kopjeview.example', cols: ['Name', 'Type', 'Record data', 'Server status'], rows: Object.values(w.net.hosts).filter((h) => h.zone === 'corp').map((h) => ({ cells: [h.fqdn, 'A', h.dnsIp || 'No record', { text: h.up ? 'Up' : 'Down', tone: h.up ? 'ok' : 'bad' }] })) }, { t: 'props', title: 'DNS servers', rows: ['dc01', 'dc02'].map((k) => ({ k: `${k} (${w.net.dnsServers[k].ip})`, v: w.net.dnsServers[k].up ? 'Answering' : 'Not answering', tone: w.net.dnsServers[k].up ? 'ok' as const : 'bad' as const })) }]
    case 'port': return w.pc.location === 'home' ? [{ t: 'note', text: `${w.pc.name} is working remotely and has no office switch port.` }] : [{ t: 'props', title: `Port ${w.net.port.id}`, rows: [{ k: 'Description', v: w.net.port.note }, { k: 'Admin state', v: w.net.port.enabled ? 'Enabled' : 'Disabled', tone: w.net.port.enabled ? 'ok' : 'bad' }, { k: 'Link', v: w.net.port.status }, { k: 'VLAN', v: `${w.net.port.vlan} (${w.net.port.vlan === 10 ? 'Midrand office' : 'Guest and unassigned ports'})` }, { k: 'Speed', v: w.net.port.speed, tone: w.net.port.speed === '1 Gbps' ? undefined : 'warn' }, { k: 'CRC errors, last hour', v: String(w.net.port.errors), tone: w.net.port.errors > 100 ? 'bad' : undefined }], acts: [a('port.vlan', 'Move', { choose: { label: 'VLAN', options: [{ v: '10', label: '10 Midrand office' }, { v: '50', label: '50 Guest and unassigned' }] } }), a('port.bounce', 'Bounce port'), ...(!w.net.port.enabled ? [a('port.enable', 'Enable port')] : [])] }]
    case 'wifi': return [{ t: 'table', cols: ['Network', 'Purpose', 'Signal at user'], rows: Object.entries(w.net.ssids).map(([k, s]) => ({ cells: [k, s.note, { text: `${s.signal}%`, tone: s.signal < 35 ? 'bad' : 'ok' }] })) }]
    case 'wan': return [{ t: 'props', title: 'Internet link', rows: [{ k: w.net.wan.provider, v: w.net.wan.up ? 'Up' : 'Down', tone: w.net.wan.up ? 'ok' : 'bad' }, ...(w.net.wan.note ? [{ k: 'Note', v: w.net.wan.note }] : [])] }, { t: 'props', title: 'VPN gateway', rows: [{ k: 'vpn.kopjeview.example', v: w.net.vpnGw.up ? 'Up' : 'Down', tone: w.net.vpnGw.up ? 'ok' : 'bad' }, { k: 'Connected users', v: String(w.net.vpnGw.sessions) }] }]
    default: return []
  }
}

const OUS = ['Finance/Users', 'Sales/Users', 'HR/Users', 'Operations/Users', 'Dispatch/Users', 'Warehouse/Users', 'Marketing/Users', 'Leavers']

function adView(w: World, n: string): Block[] {
  if (n === 'users') return [{ t: 'table', cols: ['Name', 'User name', 'Department', 'State', ''], rows: Object.entries(w.ad.users).map(([id, u]) => ({ cells: [u.name, id, u.dept, { text: !u.enabled ? 'Disabled' : u.locked ? 'Locked out' : 'Active', tone: !u.enabled ? 'muted' : u.locked ? 'bad' : 'ok' }], go: `user-${id}` })) }]
  if (n === 'groups') return [{ t: 'table', cols: ['Group', 'Description', 'Members'], rows: Object.entries(w.ad.groups).map(([g, x]) => ({ cells: [{ text: g, tone: x.priv ? 'warn' : undefined }, x.desc, Object.values(w.ad.users).filter((u) => u.groups.includes(g)).map((u) => u.name).join(', ') || 'None'] })) }]
  if (n === 'computers') return [{ t: 'table', cols: ['Computer', 'OU', 'State', 'Last seen', ''], rows: Object.entries(w.ad.computers).map(([id, c]) => ({ cells: [id, c.ou, { text: c.enabled ? 'Enabled' : 'Disabled', tone: c.enabled ? 'ok' : 'bad' }, c.last], acts: [...(!c.enabled ? [a(`ad.compenable:${id}`, 'Enable')] : []), a(`ad.compreset:${id}`, 'Reset account')] })) }]
  const id = n.slice(5); const u = w.ad.users[id]
  if (!u) return []
  if (w.flags[`deleted_${id}`]) return [{ t: 'note', tone: 'bad', text: `${u.name}'s account no longer exists.` }]
  return [
    { t: 'props', title: `${u.name} (${id})`, rows: [
      { k: 'Account', v: u.enabled ? 'Enabled' : 'Disabled', tone: u.enabled ? 'ok' : 'bad' }, { k: 'Lockout', v: u.locked ? 'Locked out' : 'Not locked', tone: u.locked ? 'bad' : 'ok' },
      { k: 'Password', v: u.pwExpired ? 'Expired' : 'Valid', tone: u.pwExpired ? 'bad' : 'ok' }, { k: 'Password last set', v: u.lastSet }, { k: 'Bad password count', v: String(u.badCount), tone: u.badCount > 3 ? 'warn' : undefined },
      ...(u.lockSource ? [{ k: 'Lockout source (event 4740)', v: u.lockSource, tone: 'warn' as const }] : []), { k: 'Department', v: `${u.dept}, ${u.title}` }, { k: 'Manager', v: w.ad.users[u.manager]?.name ?? 'None' }, { k: 'OU', v: u.ou }, { k: 'Last sign-in', v: u.lastLogon },
    ], acts: [a(`ad.unlock:${id}`, 'Unlock account'), a(`ad.reset:${id}`, 'Reset password'), u.enabled ? a(`ad.disable:${id}`, 'Disable account') : a(`ad.enable:${id}`, 'Enable account'), a(`ad.move:${id}`, 'Move', { choose: { label: 'OU', options: OUS.map((v) => ({ v, label: v })) } }), a(`ad.delete:${id}`, 'Delete account', { confirm: `Delete ${u.name}'s account? This removes the account and its SID.` })] },
    { t: 'table', title: 'Member of', cols: ['Group', 'Description', ''], rows: u.groups.map((g) => ({ cells: [g, w.ad.groups[g]?.desc ?? ''], acts: g === 'Domain Users' ? [] : [a(`ad.rmgroup:${id}|${g}`, 'Remove')] })) },
    { t: 'acts', title: 'Add to a group', acts: [a(`ad.addgroup:${id}`, 'Add', { choose: { label: 'Group', options: Object.keys(w.ad.groups).filter((g) => !u.groups.includes(g)).map((g) => ({ v: g, label: g })) } })] },
  ]
}

function m365View(w: World, n: string): Block[] {
  if (n === 'users') return [{ t: 'table', cols: ['Name', 'Licence', 'Sign-in', 'MFA', ''], rows: Object.entries(w.cloud.users).map(([id, u]) => ({ cells: [u.name, { text: u.license, tone: u.license === 'None' ? 'warn' : undefined }, { text: u.blocked ? 'Blocked' : 'Allowed', tone: u.blocked ? 'bad' : 'ok' }, u.mfa.join(', ') || 'Not registered'], go: `user-${id}` })) }]
  if (n === 'licenses') return [{ t: 'table', cols: ['Product', 'Assigned', 'Available'], rows: Object.entries(w.cloud.licenses).map(([k, l]) => ({ cells: [k, `${l.used} of ${l.total}`, { text: String(l.total - l.used), tone: l.used >= l.total ? 'bad' : 'ok' }] })) }]
  if (n === 'health') return [{ t: 'table', cols: ['Service', 'State', 'Details'], rows: Object.values(w.cloud.health).map((h) => ({ cells: [h.label, { text: h.state, tone: h.state === 'Healthy' ? 'ok' : 'bad' }, h.note || 'No incidents or advisories.'] })) }]
  const id = n.slice(5); const u = w.cloud.users[id]
  if (!u) return []
  const pct = Math.round(u.used / u.quota * 100)
  return [
    { t: 'props', title: u.name, rows: [{ k: 'Licence', v: u.license, tone: u.license === 'None' ? 'warn' : 'ok' }, { k: 'Sign-in', v: u.blocked ? 'Blocked' : 'Allowed', tone: u.blocked ? 'bad' : 'ok' }, { k: 'Active sessions', v: String(u.sessions) }, { k: 'MFA methods', v: u.mfa.join(', ') || (u.mfaReset ? 'Must register again' : 'Not registered') }, ...(u.tap ? [{ k: 'Temporary Access Pass', v: 'Active, one-time use' }] : []), { k: 'User risk', v: u.risk, tone: u.risk === 'None' ? 'ok' : 'bad' }],
      acts: [u.license === 'None' ? a(`m365.license:${id}|Business Premium`, 'Assign Business Premium') : a(`m365.unlicense:${id}`, 'Remove licence'), u.blocked ? a(`m365.unblock:${id}`, 'Allow sign-in') : a(`m365.block:${id}`, 'Block sign-in'), a(`m365.revoke:${id}`, 'Revoke sessions'), a(`m365.mfareset:${id}`, 'Require MFA re-registration'), a(`m365.tap:${id}`, 'Create Temporary Access Pass')] },
    { t: 'props', title: 'Mailbox', rows: [{ k: 'Storage', v: `${u.used} GB of ${u.quota} GB (${pct}%)`, tone: pct >= 99 ? 'bad' : pct > 90 ? 'warn' : 'ok' }, { k: 'Archive mailbox', v: u.archive ? 'Enabled' : 'Not enabled' }, { k: 'Forwarding', v: u.forward || 'None', tone: u.forward ? 'bad' : undefined }], acts: [...(!u.archive ? [a(`m365.archive:${id}`, 'Enable archive mailbox')] : []), ...(u.forward ? [a(`m365.fwdoff:${id}`, 'Remove forwarding')] : [])] },
    { t: 'table', title: 'Inbox rules', cols: ['Rule', ''], rows: u.rules.map((r, i) => ({ cells: [r], acts: [a(`m365.rulerm:${id}|${i}`, 'Remove rule')] })), empty: 'No inbox rules.' },
    { t: 'table', title: 'Sign-in log', cols: ['Time', 'App', 'Location', 'Result'], rows: u.signins.map((s) => ({ cells: s.map((x, i) => (i === 3 ? { text: x, tone: x === 'Success' ? 'ok' as const : 'bad' as const } : x)) })) },
  ]
}

const interpolate = (w: World, b: Block): Block | null => {
  if (!test(w, b.when)) return null
  if (b.t === 'note') return { ...b, text: fill(w, b.text) }
  if (b.t === 'props') return { ...b, rows: b.rows.filter((r) => test(w, r.when)).map((r) => ({ ...r, v: fill(w, r.v) })) }
  if (b.t === 'table') return { ...b, rows: b.rows.filter((r) => test(w, r.when)).map((r) => ({ ...r, cells: r.cells.map((c) => (typeof c === 'string' ? fill(w, c) : { ...c, text: fill(w, c.text) })) })) }
  return b
}

export function viewFor(w: World, c: ConsoleId, n: string, sc?: Scenario): Block[] {
  const custom = sc?.nodes?.find((x) => x.console === c && x.id === n)
  if (custom) return custom.view.map((b) => interpolate(w, b)).filter((b): b is Block => b !== null)
  if (c === 'pc') return pcView(w, n)
  if (n === 'checks') return [{ t: 'note', text: 'Run a check before your fix to see the problem, and again afterwards to prove that it is gone.' }, { t: 'acts', title: 'Run a check', acts: appsOn(w, c).map((id) => a(`app:${id}`, w.apps[id].name ?? id)) }]
  if (c === 'net') return netView(w, n)
  if (c === 'ad') return adView(w, n)
  if (c === 'm365') return m365View(w, n)
  return []
}
