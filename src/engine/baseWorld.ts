import type { Scenario } from './types'
import { COMPANY, EMPLOYEES, employee } from '../content/company'

// The healthy state of the fictional company. A scenario is this world plus a small patch that breaks it.

export interface Adapter {
  label: string; kind: 'ethernet' | 'wifi' | 'vpn'; enabled: boolean; link: boolean; dhcp: boolean
  ip: string; mask: string; gateway: string; dns: string[]; dnsAuto: boolean; mac: string; speed: string; loss: number
  ssid: string; signal: number
}
export interface Svc { label: string; status: string; startup: string; desc: string; core?: boolean }
export interface Proc { name: string; cpu: number; mem: number; disk: number; about: string; system?: boolean }
export interface Dev { label: string; cat: string; status: string; code: string; driver: string; date: string; prev: string; fresh: string }
export interface HostRec { fqdn: string; ip: string; dnsIp: string; up: boolean; icmp: boolean; ports: number[]; zone: 'corp' | 'internet' | 'home' | 'guest' }
export interface AdUser {
  name: string; dept: string; title: string; enabled: boolean; locked: boolean; pwExpired: boolean; mustChange: boolean
  lastSet: string; badCount: number; lockSource: string; groups: string[]; ou: string; lastLogon: string; manager: string
}
export interface CloudUser {
  name: string; license: string; blocked: boolean; mfa: string[]; mfaReset: boolean; tap: boolean; sessions: number
  used: number; quota: number; archive: boolean; forward: string; rules: string[]; signins: string[][]; risk: string
}

const svc = (label: string, desc: string, status = 'Running', startup = 'Automatic', core = false): Svc => ({ label, desc, status, startup, core })
const proc = (name: string, cpu: number, mem: number, disk: number, about: string, system = false): Proc => ({ name, cpu, mem, disk, about, system })
const dev = (label: string, cat: string, driver: string, date: string): Dev => ({ label, cat, status: 'ok', code: '', driver, date, prev: '', fresh: '' })
const host = (fqdn: string, ip: string, zone: HostRec['zone'], ports: number[] = [], icmp = true): HostRec => ({ fqdn, ip, dnsIp: ip, up: true, icmp, ports, zone })

export function baseWorld(userId: string) {
  const u = employee(userId)
  const remote = u.site === 'Remote'
  const corp = COMPANY.domain
  const octet = 40 + EMPLOYEES.findIndex((x) => x.id === userId)

  const eth: Adapter = {
    label: 'Ethernet', kind: 'ethernet', enabled: true, link: !remote, dhcp: true, ip: remote ? '' : `10.20.10.${octet}`, mask: remote ? '' : '255.255.255.0',
    gateway: remote ? '' : '10.20.10.1', dns: remote ? [] : ['10.20.1.10', '10.20.1.11'], dnsAuto: true, mac: `02-4B-56-1A-20-${octet}`, speed: '1 Gbps', loss: 0, ssid: '', signal: 0,
  }
  const wifi: Adapter = {
    label: 'Wi-Fi', kind: 'wifi', enabled: true, link: remote, dhcp: true, ip: remote ? '192.168.1.34' : '', mask: remote ? '255.255.255.0' : '',
    gateway: remote ? '192.168.1.1' : '', dns: remote ? ['192.168.1.1'] : [], dnsAuto: true, mac: `02-4B-56-1A-21-${octet}`, speed: '433 Mbps', loss: 0, ssid: remote ? 'HomeFibre' : '', signal: remote ? 88 : 0,
  }
  const vpn: Adapter = {
    label: 'Kopjeview VPN', kind: 'vpn', enabled: true, link: remote, dhcp: true, ip: remote ? '10.30.0.21' : '', mask: '255.255.255.255',
    gateway: '', dns: remote ? ['10.20.1.10'] : [], dnsAuto: true, mac: '', speed: '100 Mbps', loss: 0, ssid: '', signal: 0,
  }

  const groupsByDept: Record<string, string[]> = {
    Finance: ['GG-Finance', 'DL-FinanceShare-RW'], Sales: ['GG-Sales', 'DL-SalesShare-RW'], HR: ['GG-HR', 'DL-HRShare-RW'],
    Dispatch: ['GG-Dispatch', 'DL-OpsShare-RW'], Operations: ['GG-Operations', 'DL-OpsShare-RW'], Warehouse: ['GG-Warehouse'],
    Marketing: ['GG-Marketing'], Executive: ['GG-Executive'], 'IT Projects': ['GG-ITProjects'],
  }
  const adUsers: Record<string, AdUser> = {}
  const cloudUsers: Record<string, CloudUser> = {}
  for (const x of EMPLOYEES) {
    adUsers[x.id] = {
      name: x.name, dept: x.dept, title: x.title, enabled: true, locked: false, pwExpired: false, mustChange: false, lastSet: '34 days ago', badCount: 0, lockSource: '',
      groups: ['Domain Users', 'GG-VPN-Users', ...(groupsByDept[x.dept] ?? [])], ou: `${x.dept}/Users`, lastLogon: 'Today 07:52', manager: x.manager,
    }
    cloudUsers[x.id] = {
      name: x.name, license: 'Business Premium', blocked: false, mfa: ['Authenticator app'], mfaReset: false, tap: false, sessions: 2, used: 18, quota: 100, archive: false,
      forward: '', rules: [], signins: [['Today 07:55', 'Office 365', x.site, 'Success']], risk: 'None',
    }
  }

  return {
    clock: 0,
    flags: {} as Record<string, unknown>,
    apps: {} as NonNullable<Scenario['apps']>,
    pc: {
      host: u.device, user: u.id, name: u.name, os: 'Windows 11 Pro 25H2', model: u.device.includes('-DT-') ? 'Desktop tower' : 'Laptop', boots: true, joined: true,
      location: remote ? 'home' : 'office', uptimeDays: 3, pendingReboot: false, bitlocker: 'On', integrity: 'ok',
      adapters: { eth, wifi, vpn } as Record<string, Adapter>,
      dnsCache: {} as Record<string, string>,
      hostsFile: {} as Record<string, string>,
      proxy: { on: false, server: '' },
      time: { offsetMin: 0, zone: 'UTC+02:00 Harare, Pretoria', source: 'dc01.' + corp },
      firewall: true,
      defender: { realtime: true, defs: 'Today', threats: [] as string[] },
      services: {
        Spooler: svc('Print Spooler', 'Queues print jobs and talks to printers.'),
        Dnscache: svc('DNS Client', 'Caches DNS names and registers this computer.', 'Running', 'Automatic', true),
        Dhcp: svc('DHCP Client', 'Registers and updates IP addresses for this computer.'),
        wuauserv: svc('Windows Update', 'Detects, downloads and installs updates.', 'Running', 'Manual'),
        BITS: svc('Background Intelligent Transfer Service', 'Transfers files in the background using idle bandwidth.', 'Running', 'Manual'),
        W32Time: svc('Windows Time', 'Keeps date and time synchronised with the domain.'),
        Audiosrv: svc('Windows Audio', 'Manages audio for Windows programs.'),
        WlanSvc: svc('WLAN AutoConfig', 'Manages Wi-Fi connections.'),
        LanmanWorkstation: svc('Workstation', 'Creates connections to file shares.', 'Running', 'Automatic', true),
        Netlogon: svc('Netlogon', 'Maintains the secure channel to the domain controller.'),
        WinDefend: svc('Microsoft Defender Antivirus Service', 'Protects against malware.', 'Running', 'Automatic', true),
        ProfSvc: svc('User Profile Service', 'Loads and unloads user profiles.', 'Running', 'Automatic', true),
      } as Record<string, Svc>,
      procs: {
        system: proc('System', 1, 140, 1, 'Windows kernel and drivers', true),
        explorer: proc('explorer.exe', 1, 160, 0, 'Windows desktop and File Explorer', true),
        lsass: proc('lsass.exe', 0, 28, 0, 'Windows sign-in security', true),
        defender: proc('MsMpEng.exe', 2, 210, 1, 'Microsoft Defender Antivirus', true),
        outlook: proc('OUTLOOK.EXE', 2, 420, 1, 'Microsoft Outlook'),
        teams: proc('ms-teams.exe', 3, 610, 1, 'Microsoft Teams'),
        edge: proc('msedge.exe', 4, 780, 1, 'Microsoft Edge, 9 tabs'),
        onedrive: proc('OneDrive.exe', 0, 90, 1, 'OneDrive sync client'),
      } as Record<string, Proc>,
      ram: 16384,
      startup: {
        teams: { label: 'Microsoft Teams', impact: 'High', on: true },
        onedrive: { label: 'Microsoft OneDrive', impact: 'Medium', on: true },
        secHealth: { label: 'Windows Security notification icon', impact: 'Low', on: true },
      } as Record<string, { label: string; impact: string; on: boolean }>,
      devices: {
        gpu: dev('Integrated Graphics', 'Display adapters', '31.0.101.5590', '2026-06-11'),
        nic: dev('Gigabit Network Connection', 'Network adapters', '12.19.2.60', '2026-02-20'),
        wlan: dev('Wi-Fi 6 Wireless Adapter', 'Network adapters', '23.60.1.2', '2026-05-07'),
        audio: dev('High Definition Audio', 'Sound, video and game controllers', '6.0.9700.1', '2026-01-18'),
        cam: dev('Integrated Camera', 'Cameras', '10.0.26100.1', '2025-11-03'),
        usb: dev('USB 3.2 eXtensible Host Controller', 'Universal Serial Bus controllers', '10.0.26100.1', '2025-11-03'),
        kbd: dev('HID Keyboard Device', 'Keyboards', '10.0.26100.1', '2025-11-03'),
      } as Record<string, Dev>,
      disks: { C: { label: 'Windows', total: 238, free: 96, health: 'Healthy', type: 'SSD' } } as Record<string, { label: string; total: number; free: number; health: string; type: string }>,
      junk: {} as Record<string, { label: string; gb: number; safe: boolean; note: string }>,
      printers: {
        fin: { label: 'HQ-PRN-02 (Finance floor)', port: '10.20.10.200', status: 'Ready', isDefault: true, queue: [] as string[] },
        pdf: { label: 'Microsoft Print to PDF', port: 'PORTPROMPT:', status: 'Ready', isDefault: false, queue: [] as string[] },
      } as Record<string, { label: string; port: string; status: string; isDefault: boolean; queue: string[] }>,
      updates: { status: 'Up to date', last: '6 days ago', pending: [] as string[], error: '', paused: false },
      drives: { S: { path: `\\\\fs01\\${u.dept}`, status: 'OK' } } as Record<string, { path: string; status: string }>,
      creds: {} as Record<string, string>,
      events: [
        { id: 7036, src: 'Service Control Manager', level: 'Information', log: 'System', time: '07:51', text: 'The Windows Update service entered the running state.' },
        { id: 10016, src: 'DistributedCOM', level: 'Warning', log: 'System', time: '07:52', text: 'The application-specific permission settings do not grant Local Activation permission. This event is common and usually harmless.' },
        { id: 6005, src: 'EventLog', level: 'Information', log: 'System', time: '07:50', text: 'The Event log service was started.' },
      ] as { id: number; src: string; level: string; log: string; time: string; text: string }[],
      gpos: ['Default Domain Policy', 'KV-Workstation-Baseline', `KV-${u.dept}-Drives`],
    },
    net: {
      dhcp: { up: true, relay: true },
      scopes: {
        office: { label: 'Midrand office', vlan: 10, start: '10.20.10.30', end: '10.20.10.180', total: 150, used: 96, stale: 6, next: 71, prefix: '10.20.10.', mask: '255.255.255.0', gateway: '10.20.10.1', dns: ['10.20.1.10', '10.20.1.11'], leaseH: 24 },
        guest: { label: 'Guest and unassigned ports', vlan: 50, start: '10.50.0.20', end: '10.50.0.220', total: 200, used: 34, stale: 0, next: 87, prefix: '10.50.0.', mask: '255.255.255.0', gateway: '10.50.0.1', dns: ['10.50.0.1'], leaseH: 4 },
        home: { label: 'Home router', vlan: 0, start: '192.168.1.20', end: '192.168.1.200', total: 180, used: 6, stale: 0, next: 35, prefix: '192.168.1.', mask: '255.255.255.0', gateway: '192.168.1.1', dns: ['192.168.1.1'], leaseH: 24 },
      } as Record<string, { label: string; vlan: number; start: string; end: string; total: number; used: number; stale: number; next: number; prefix: string; mask: string; gateway: string; dns: string[]; leaseH: number }>,
      port: { id: 'SW2-0/14', enabled: true, vlan: 10, status: 'Connected', speed: '1 Gbps', errors: 0, note: `Desk of ${u.name}` },
      wan: { up: true, provider: 'Primary fibre', note: '' },
      vpnGw: { up: true, sessions: 41 },
      dnsServers: { dc01: { ip: '10.20.1.10', up: true, corp: true }, dc02: { ip: '10.20.1.11', up: true, corp: true }, guest: { ip: '10.50.0.1', up: true, corp: false }, home: { ip: '192.168.1.1', up: true, corp: false }, public1: { ip: '8.8.8.8', up: true, corp: false }, public2: { ip: '1.1.1.1', up: true, corp: false } } as Record<string, { ip: string; up: boolean; corp: boolean }>,
      hosts: {
        dc01: host('dc01.' + corp, '10.20.1.10', 'corp', [53, 88, 389, 445]),
        dc02: host('dc02.' + corp, '10.20.1.11', 'corp', [53, 88, 389, 445]),
        fs01: host('fs01.' + corp, '10.20.1.20', 'corp', [445]),
        prn01: host('prn01.' + corp, '10.20.1.30', 'corp', [445, 9100]),
        intranet: host('intranet.' + corp, '10.20.1.40', 'corp', [80, 443]),
        track: host('track.' + corp, '10.20.1.45', 'corp', [443]),
        printer: host('hq-prn-02.' + corp, '10.20.10.200', 'corp', [9100]),
        web: host('www.example.com', '203.0.113.10', 'internet', [80, 443]),
        m365: host('outlook.office.com', '203.0.113.50', 'internet', [443]),
        vpn: host('vpn.' + COMPANY.mail, '198.51.100.20', 'internet', [443], false),
        g8: host('dns.google', '8.8.8.8', 'internet', [53, 443]),
        g1: host('one.one.one.one', '1.1.1.1', 'internet', [53, 443]),
      } as Record<string, HostRec>,
      ssids: { 'KV-Corp': { zone: 'office', signal: 82, note: 'Corporate, certificate sign-in' }, 'KV-Guest': { zone: 'guest', signal: 84, note: 'Visitors, internet only' } } as Record<string, { zone: string; signal: number; note: string }>,
    },
    ad: {
      users: adUsers,
      groups: {
        'Domain Admins': { desc: 'Full control of the domain. Requires change approval.', priv: true },
        'Domain Users': { desc: 'All employees.', priv: false },
        'GG-VPN-Users': { desc: 'May connect to the VPN.', priv: false },
        'GG-Finance': { desc: 'Finance department.', priv: false }, 'GG-Sales': { desc: 'Sales department.', priv: false }, 'GG-HR': { desc: 'HR department.', priv: false },
        'GG-Dispatch': { desc: 'Dispatch department.', priv: false }, 'GG-Operations': { desc: 'Operations department.', priv: false }, 'GG-Marketing': { desc: 'Marketing department.', priv: false },
        'DL-FinanceShare-RO': { desc: 'Read access to \\\\fs01\\Finance. Owner: Finance Manager.', priv: false },
        'DL-FinanceShare-RW': { desc: 'Modify access to \\\\fs01\\Finance. Owner: Finance Manager.', priv: false },
        'DL-SalesShare-RW': { desc: 'Modify access to \\\\fs01\\Sales. Owner: Sales Manager.', priv: false },
        'DL-HRShare-RW': { desc: 'Modify access to \\\\fs01\\HR. Owner: HR Business Partner.', priv: false },
        'DL-OpsShare-RW': { desc: 'Modify access to \\\\fs01\\Operations. Owner: Operations Manager.', priv: false },
        'DL-LocalAdmin-Workstations': { desc: 'Local administrator on every workstation.', priv: true },
      } as Record<string, { desc: string; priv: boolean }>,
      computers: { [u.device]: { enabled: true, ou: `${u.dept}/Computers`, trust: 'ok', last: 'Today 07:52' } } as Record<string, { enabled: boolean; ou: string; trust: string; last: string }>,
    },
    cloud: {
      users: cloudUsers,
      licenses: { 'Business Premium': { total: 20, used: 16 } } as Record<string, { total: number; used: number }>,
      health: { exchange: { label: 'Exchange Online', state: 'Healthy', note: '' }, teams: { label: 'Microsoft Teams', state: 'Healthy', note: '' }, sharepoint: { label: 'SharePoint Online and OneDrive', state: 'Healthy', note: '' }, entra: { label: 'Microsoft Entra', state: 'Healthy', note: '' } } as Record<string, { label: string; state: string; note: string }>,
    },
  }
}

export type World = ReturnType<typeof baseWorld>
