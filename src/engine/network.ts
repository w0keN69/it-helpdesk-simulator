import type { Adapter, HostRec, World } from './baseWorld'

// A small but honest IP model. Symptoms are computed from configuration, never scripted, so any
// sequence of learner actions produces a consistent result.

/** Own-property lookup for keys that a learner can type, so words like "constructor" are just unknown names. */
export const own = <T,>(o: Record<string, T>, k: string): T | undefined => (Object.hasOwn(o, k) ? o[k] : undefined)

const toInt = (ip: string): number => ip.split('.').reduce((n, o) => n * 256 + Number(o), 0)
export const isIp = (s: string): boolean => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((o) => Number(o) <= 255)
export const isMask = (s: string): boolean => isIp(s) && /^1*0*$/.test(toInt(s).toString(2).padStart(32, '0')) && toInt(s) > 0
export const prefixLen = (mask: string): number => (isMask(mask) ? toInt(mask).toString(2).replace(/0/g, '').length : 0)
export const sameSubnet = (a: string, b: string, mask: string): boolean => {
  if (!isIp(a) || !isIp(b) || !isMask(mask)) return false
  const size = 2 ** (32 - prefixLen(mask))
  return Math.floor(toInt(a) / size) === Math.floor(toInt(b) / size)
}
export const isApipa = (ip: string): boolean => ip.startsWith('169.254.')

export type Why = 'ok' | 'no-adapter' | 'no-ip' | 'apipa' | 'local-unreachable' | 'bad-gateway' | 'no-gateway' | 'blocked' | 'wan-down' | 'host-down' | 'no-route' | 'unknown-host' | 'conflict'
export interface Reach { ok: boolean; why: Why; via?: Adapter; host?: HostRec; ip: string }

/** The physical segment an adapter is really on, regardless of its IP settings. */
export function segment(w: World, a: Adapter): 'office' | 'guest' | 'home' | 'none' {
  if (!a.enabled || !a.link) return 'none'
  if (a.kind === 'ethernet') {
    if (w.pc.location === 'home') return 'home'
    if (!w.net.port.enabled) return 'none'
    return w.net.port.vlan === 10 ? 'office' : 'guest'
  }
  if (a.kind === 'wifi') {
    if (w.pc.location === 'home') return a.ssid ? 'home' : 'none'
    const s = w.net.ssids[a.ssid]
    return s ? (s.zone as 'office' | 'guest') : 'none'
  }
  return 'none'
}

export const vpnUp = (w: World): boolean => {
  const v = w.pc.adapters.vpn
  return Boolean(v?.enabled && v.link && v.ip)
}

/** Primary physical adapter: wired beats wireless, matching Windows interface metrics. */
export function primary(w: World): Adapter | undefined {
  const list = Object.values(w.pc.adapters).filter((a) => a.kind !== 'vpn' && a.enabled && a.link)
  return list.find((a) => a.kind === 'ethernet') ?? list[0]
}

const SEG_GATEWAY: Record<string, string> = { office: '10.20.10.1', guest: '10.50.0.1', home: '192.168.1.1' }

/** Any other public name leads to one fictional web server, so that "ping google.com" says what it would say on a real desk. */
const PUBLIC_NAME = /^([a-z0-9-]+\.)+(com|org|net|io|gov|edu|info|co\.za|org\.za|gov\.za|ac\.za|co\.uk)$/
const PUBLIC_IP = '203.0.113.200'
const publicHost = (w: World, name: string): HostRec => ({ fqdn: name, ip: PUBLIC_IP, dnsIp: PUBLIC_IP, up: w.net.hosts.web.up, icmp: true, ports: [80, 443], zone: 'internet' })
/** The short key of a host. Other public names count as "web", because they prove the same thing. */
export const hostKey = (w: World, h: HostRec | undefined): string | undefined => (h ? Object.keys(w.net.hosts).find((k) => w.net.hosts[k] === h) ?? (h.ip === PUBLIC_IP ? 'web' : undefined) : undefined)

const findHost = (w: World, target: string): HostRec | undefined => {
  const t = target.toLowerCase()
  const byKey = own(w.net.hosts, t)
  if (byKey) return byKey
  return Object.values(w.net.hosts).find((h) => h.fqdn === t || h.ip === t || h.fqdn.split('.')[0] === t) ?? (PUBLIC_NAME.test(t) ? publicHost(w, t) : undefined)
}

/** Reachability of an IP address from the user's PC. */
export function reachIp(w: World, ip: string): Reach {
  const a = primary(w)
  if (ip.startsWith('127.')) return { ok: true, why: 'ok', ip }
  if (!a) return { ok: false, why: 'no-adapter', ip }
  if (!a.ip) return { ok: false, why: 'no-ip', via: a, ip }
  if (ip === a.ip) return { ok: true, why: 'ok', via: a, ip }
  const seg = segment(w, a)
  const host = Object.values(w.net.hosts).find((h) => h.ip === ip) ?? (ip === PUBLIC_IP ? publicHost(w, 'web') : undefined)
  const isGw = ip === SEG_GATEWAY[seg]

  if (vpnUp(w) && host?.zone === 'corp') return host.up ? { ok: true, why: 'ok', via: w.pc.adapters.vpn, host, ip } : { ok: false, why: 'host-down', ip, host }
  if (isApipa(a.ip)) return { ok: false, why: 'apipa', via: a, ip }
  if (w.flags.ipConflict) return { ok: false, why: 'conflict', via: a, ip }

  const segPrefix = seg === 'none' ? '' : w.net.scopes[seg].prefix
  const onSegment = segPrefix !== '' && ip.startsWith(segPrefix)
  const addressFits = segPrefix !== '' && a.ip.startsWith(segPrefix)

  if (sameSubnet(a.ip, ip, a.mask)) {
    // The PC will ARP directly. That only works if the target really shares the segment.
    if (!onSegment || !addressFits) return { ok: false, why: 'local-unreachable', via: a, ip }
    if (isGw) return { ok: true, why: 'ok', via: a, ip }
    if (!host) return { ok: false, why: 'unknown-host', via: a, ip }
    return host.up ? { ok: true, why: 'ok', via: a, host, ip } : { ok: false, why: 'host-down', via: a, host, ip }
  }
  if (!a.gateway) return { ok: false, why: 'no-gateway', via: a, ip }
  if (a.gateway !== SEG_GATEWAY[seg] || !sameSubnet(a.ip, a.gateway, a.mask) || !addressFits) return { ok: false, why: 'bad-gateway', via: a, ip }
  if (!host) return { ok: false, why: 'unknown-host', via: a, ip }
  if (host.zone === 'corp' && seg !== 'office') return { ok: false, why: seg === 'guest' ? 'blocked' : 'no-route', via: a, host, ip }
  if (host.zone === 'internet' && seg !== 'home' && !w.net.wan.up) return { ok: false, why: 'wan-down', via: a, host, ip }
  if (host.zone === 'internet' && seg === 'home' && w.flags.homeInternetDown) return { ok: false, why: 'wan-down', via: a, host, ip }
  return host.up ? { ok: true, why: 'ok', via: a, host, ip } : { ok: false, why: 'host-down', via: a, host, ip }
}

export type Resolve = { ok: boolean; ip: string; fqdn: string; source: string; server: string; why: 'ok' | 'no-server' | 'nxdomain' }

/** Name resolution order: hosts file, client cache, then DNS servers in order. */
export function resolveName(w: World, name: string, opts: { server?: string; skipLocal?: boolean } = {}): Resolve {
  const n = name.toLowerCase().replace(/\.$/, '')
  const h = findHost(w, n)
  const key = h ? Object.keys(w.net.hosts).find((k) => w.net.hosts[k] === h) ?? n : n
  const fqdn = h?.fqdn ?? (n.includes('.') ? n : `${n}.corp.kopjeview.example`)
  if (!opts.skipLocal) {
    const file = own(w.pc.hostsFile, key); const cached = own(w.pc.dnsCache, key)
    if (file) return { ok: true, ip: file, fqdn, source: 'hosts file', server: '', why: 'ok' }
    if (cached) return { ok: true, ip: cached, fqdn, source: 'cache', server: '', why: 'ok' }
  }
  const a = primary(w)
  const configured = opts.server ? [opts.server] : [...(vpnUp(w) ? w.pc.adapters.vpn.dns : []), ...(a?.dns ?? [])]
  let last = configured[0] ?? ''
  for (const ip of configured) {
    last = ip
    const srv = Object.values(w.net.dnsServers).find((s) => s.ip === ip)
    if (!srv || !srv.up) continue
    if (!reachIp(w, ip).ok) continue
    if (!h) return { ok: false, ip: '', fqdn, source: 'dns', server: ip, why: 'nxdomain' }
    if (h.zone === 'corp' && !srv.corp) return { ok: false, ip: '', fqdn, source: 'dns', server: ip, why: 'nxdomain' }
    if (!h.dnsIp) return { ok: false, ip: '', fqdn, source: 'dns', server: ip, why: 'nxdomain' }
    return { ok: true, ip: h.dnsIp, fqdn, source: 'dns', server: ip, why: 'ok' }
  }
  return { ok: false, ip: '', fqdn, source: 'dns', server: last, why: 'no-server' }
}

/** Reach by name or IP. */
export function reach(w: World, target: string): Reach & { resolve?: Resolve } {
  if (isIp(target)) return reachIp(w, target)
  const r = resolveName(w, target)
  if (!r.ok) return { ok: false, why: 'unknown-host', ip: '', resolve: r }
  return { ...reachIp(w, r.ip), resolve: r }
}

/** Ask DHCP for a lease on the adapter's real segment. Returns true if a lease was granted. */
export function renewLease(w: World, key: string): { ok: boolean; reason: string } {
  const a = w.pc.adapters[key]
  if (!a || !a.enabled || !a.link) return { ok: false, reason: 'media' }
  if (!a.dhcp) return { ok: false, reason: 'static' }
  const seg = segment(w, a)
  const apipa = () => { Object.assign(a, { ip: `169.254.${20 + (a.mac.length % 9)}.117`, mask: '255.255.0.0', gateway: '', dns: a.dnsAuto ? [] : a.dns }) }
  if (w.pc.services.Dhcp.status !== 'Running') { apipa(); return { ok: false, reason: 'service' } }
  const scope = seg === 'none' ? undefined : w.net.scopes[seg]
  if (!scope || (seg !== 'home' && !w.net.dhcp.up) || scope.used >= scope.total) { apipa(); return { ok: false, reason: 'timeout' } }
  if (!a.ip.startsWith(scope.prefix)) scope.used += 1
  Object.assign(a, { ip: a.ip.startsWith(scope.prefix) && !w.flags.ipConflict ? a.ip : `${scope.prefix}${scope.next}`, mask: scope.mask, gateway: scope.gateway })
  if (a.dnsAuto) a.dns = [...scope.dns]
  if (w.flags.ipConflict) { delete w.flags.ipConflict; scope.next += 1 }
  return { ok: true, reason: 'ok' }
}

/** Baseline app behaviour from connectivity alone. Scenario-specific checks are layered on top in `state.ts`. */
export function appBase(w: World, id: string): { ok: boolean; text: string } {
  const browser = (hostName: string, label: string): { ok: boolean; text: string } => {
    if (w.pc.proxy.on) return { ok: false, text: `${label}: "No internet. There is something wrong with the proxy server, or the address is incorrect." ERR_PROXY_CONNECTION_FAILED` }
    const r = reach(w, hostName)
    if (r.ok) return { ok: true, text: `${label} loads normally.` }
    if (r.resolve && !r.resolve.ok) return { ok: false, text: r.resolve.why === 'nxdomain' ? `${label}: "This site can't be reached. DNS_PROBE_FINISHED_NXDOMAIN"` : `${label}: "This site can't be reached. DNS_PROBE_FINISHED_NO_INTERNET"` }
    return { ok: false, text: `${label}: "This site can't be reached. ERR_CONNECTION_TIMED_OUT"` }
  }
  const me = w.cloud.users[w.pc.user]
  const cloud = (label: string): { ok: boolean; text: string } => {
    if (!reach(w, 'm365').ok || w.pc.proxy.on) return { ok: false, text: `${label} shows "Disconnected".` }
    if (me?.blocked) return { ok: false, text: `${label}: "Your account has been locked. Contact your support person to unlock it." Error 50057` }
    if (me && me.license === 'None') return { ok: false, text: `${label}: "You don't have a licence to use this service."` }
    return { ok: true, text: `${label} opens and shows "Connected".` }
  }
  switch (id) {
    case 'web': return browser('web', 'www.example.com')
    case 'intranet': return browser('intranet', 'The intranet')
    case 'track': return browser('track', 'KopjeTrack')
    case 'outlook': return cloud('Outlook')
    case 'teams': return cloud('Teams')
    case 'files': {
      const d = w.pc.drives.S
      if (!reach(w, 'fs01').ok) return { ok: false, text: 'S: drive: "Windows cannot access \\\\fs01. The network path was not found." 0x80070035' }
      return d && d.status === 'OK' ? { ok: true, text: `S: opens and lists the contents of ${d.path}.` } : { ok: false, text: `S: drive: "${d?.status ?? 'The drive is not mapped'}"` }
    }
    case 'print': {
      const p = Object.values(w.pc.printers).find((x) => x.isDefault)
      if (w.pc.services.Spooler.status !== 'Running') return { ok: false, text: 'Test page: "Windows cannot connect to the printer. The local print spooler service is not running."' }
      if (!p) return { ok: false, text: 'Test page: "No default printer selected."' }
      if (p.status !== 'Ready') return { ok: false, text: `Test page sent to ${p.label}. It stays in the queue: ${p.status}.` }
      if (isIp(p.port) && !reach(w, p.port).ok) return { ok: false, text: `Test page sent to ${p.label}. It stays in the queue: Error, printer not responding.` }
      return p.label.includes('PDF') ? { ok: false, text: 'Test page: a "Save print output as" window opens instead of printing.' } : { ok: true, text: `Test page prints on ${p.label}.` }
    }
    default: return { ok: true, text: `${id} opens normally.` }
  }
}
