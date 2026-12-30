import type { Impact } from './types'
import type { World } from './baseWorld'
import { isIp, isMask, renewLease } from './network'

export interface Result { ok: boolean; text: string; impact: Impact; obs?: string[] }
type Handler = { impact: Impact; run: (w: World, a: string[]) => string | { ok: false; text: string } }

const no = (text: string) => ({ ok: false as const, text })
const adUser = (w: World, id: string) => w.ad.users[id]
const cl = (w: World, id: string) => w.cloud.users[id]

/** Every built-in administrative action. Scenario files refer to these by id. */
export const ACTIONS: Record<string, Handler> = {
  // Services
  'svc.start': { impact: 1, run: (w, [id]) => {
    const s = w.pc.services[id]
    if (s.startup === 'Disabled') return no(`Windows could not start the ${s.label} service on Local Computer. Error 1058: The service cannot be started, either because it is disabled or because it has no enabled devices associated with it.`)
    s.status = 'Running'; return `${s.label} is running.`
  } },
  'svc.stop': { impact: 2, run: (w, [id]) => {
    const s = w.pc.services[id]
    if (s.core) return no(`Windows could not stop the ${s.label} service. Access is denied: this service is protected.`)
    s.status = 'Stopped'; return `${s.label} stopped.`
  } },
  'svc.restart': { impact: 1, run: (w, [id]) => {
    const s = w.pc.services[id]
    if (s.startup === 'Disabled') return no(`${s.label} is disabled, so it cannot be started. Error 1058.`)
    s.status = 'Running'; return `${s.label} restarted.`
  } },
  'svc.startup': { impact: 1, run: (w, [id, mode]) => { w.pc.services[id].startup = mode; return `${w.pc.services[id].label} startup type set to ${mode}.` } },
  // Processes and startup
  'proc.end': { impact: 1, run: (w, [id]) => {
    const p = w.pc.procs[id]
    if (!p) return no('That process is no longer running.')
    if (p.system) return no(`Unable to end ${p.name}. Access is denied. Windows needs this process.`)
    delete w.pc.procs[id]; return `${p.name} ended.`
  } },
  'startup.off': { impact: 0, run: (w, [id]) => { w.pc.startup[id].on = false; return `${w.pc.startup[id].label} will no longer start with Windows.` } },
  'startup.on': { impact: 0, run: (w, [id]) => { w.pc.startup[id].on = true; return `${w.pc.startup[id].label} will start with Windows.` } },
  // Devices
  'dev.enable': { impact: 1, run: (w, [id]) => { const d = w.pc.devices[id]; if (d.status === 'disabled') { d.status = 'ok'; d.code = '' } return `${d.label} enabled.` } },
  'dev.disable': { impact: 2, run: (w, [id]) => { const d = w.pc.devices[id]; d.status = 'disabled'; d.code = 'This device is disabled. (Code 22)'; return `${d.label} disabled.` } },
  'dev.update': { impact: 1, run: (w, [id]) => {
    const d = w.pc.devices[id]
    if (!d.fresh) return `The best drivers for ${d.label} are already installed.`
    d.prev = d.driver; d.driver = d.fresh; d.fresh = ''; if (d.status === 'error') { d.status = 'ok'; d.code = '' }
    return `${d.label} updated to driver ${d.driver}.`
  } },
  'dev.rollback': { impact: 1, run: (w, [id]) => {
    const d = w.pc.devices[id]
    if (!d.prev) return no('Roll Back Driver is not available. No previous driver is stored for this device.')
    d.driver = d.prev; d.prev = ''; if (d.status === 'error') { d.status = 'ok'; d.code = '' }
    w.pc.pendingReboot = true; return `${d.label} rolled back to driver ${d.driver}. Windows needs a restart to finish.`
  } },
  // Network adapters
  'net.enable': { impact: 1, run: (w, [id]) => {
    const a = w.pc.adapters[id]; a.enabled = true
    if (a.kind === 'wifi') a.link = Boolean(a.ssid)
    renewLease(w, id); return `${a.label} enabled.`
  } },
  'net.disable': { impact: 2, run: (w, [id]) => { const a = w.pc.adapters[id]; a.enabled = false; return `${a.label} disabled.` } },
  'net.dhcp': { impact: 1, run: (w, [id]) => {
    const a = w.pc.adapters[id]
    Object.assign(a, { dhcp: true, dnsAuto: true, ip: '', mask: '', gateway: '', dns: [] })
    delete w.flags.ipConflict
    renewLease(w, id); return `${a.label} set to obtain an IP address and DNS servers automatically. Current address: ${a.ip || 'none'}.`
  } },
  'net.dnsauto': { impact: 1, run: (w, [id]) => {
    const a = w.pc.adapters[id]; a.dnsAuto = true; a.dns = []; renewLease(w, id)
    return `${a.label} now obtains DNS servers automatically: ${a.dns.join(', ') || 'none received'}.`
  } },
  'net.static': { impact: 2, run: (w, [id, ip, mask, gw, dns]) => {
    const list = (dns ?? '').split(/[\s,]+/).filter(Boolean)
    if (!isIp(ip) || !isMask(mask) || (gw && !isIp(gw)) || !list.every(isIp)) return no('Can\'t save IP settings. Check one or more settings and try again.')
    const a = w.pc.adapters[id]
    if (a.ip !== ip) delete w.flags.ipConflict
    Object.assign(a, { dhcp: false, dnsAuto: false, ip, mask, gateway: gw, dns: list })
    const taken = Object.values(w.net.hosts).some((h) => h.ip === ip && h.up)
    if (taken) w.flags.ipConflict = true
    return `${a.label} saved with static address ${ip}.${taken ? ' Windows has detected an IP address conflict.' : ''}`
  } },
  'net.wifi': { impact: 1, run: (w, [ssid]) => {
    const a = w.pc.adapters.wifi
    if (!a.enabled) return no('Wi-Fi is turned off.')
    if (w.pc.devices.wlan.status !== 'ok') return no('No Wi-Fi networks found.')
    const s = w.net.ssids[ssid]
    if (!s || s.signal <= 0) return no(`Can't connect to ${ssid}.`)
    Object.assign(a, { ssid, link: true, signal: s.signal, ip: '' }); renewLease(w, 'wifi'); return `Connected to ${ssid}. Address: ${a.ip}.`
  } },
  'net.vpnon': { impact: 0, run: (w) => {
    const v = w.pc.adapters.vpn; const u = adUser(w, w.pc.user)
    if (!u.enabled) return no('VPN: Sign-in failed. Error 691: The remote connection was denied. The account is disabled.')
    if (u.locked) return no('VPN: Sign-in failed. Error 691: The remote connection was denied because the user name and password combination is not recognised, or the authentication protocol is not permitted.')
    if (u.pwExpired) return no('VPN: Sign-in failed. Error 691: The remote connection was denied because the user name and password combination is not recognised, or the authentication protocol is not permitted.')
    if (!u.groups.includes('GG-VPN-Users')) return no('VPN: Sign-in failed. Error 812: The connection was prevented because of a policy configured on your RAS/VPN server.')
    if (!w.net.vpnGw.up) return no('VPN: Error 809: The network connection between your computer and the VPN server could not be established because the remote server is not responding.')
    if (w.pc.location === 'office') return no('VPN is not needed on the office network.')
    Object.assign(v, { enabled: true, link: true, ip: '10.30.0.21', dns: ['10.20.1.10'] }); return 'VPN connected. Address 10.30.0.21.'
  } },
  'net.vpnoff': { impact: 0, run: (w) => { Object.assign(w.pc.adapters.vpn, { link: false, ip: '', dns: [] }); return 'VPN disconnected.' } },
  'net.proxyoff': { impact: 1, run: (w) => { w.pc.proxy.on = false; return 'Manual proxy turned off. Windows now connects directly.' } },
  'net.hostsrm': { impact: 1, run: (w, [k]) => { delete w.pc.hostsFile[k]; return 'Entry removed from C:\\Windows\\System32\\drivers\\etc\\hosts.' } },
  // Printing
  'print.clear': { impact: 1, run: (w, [id]) => {
    const p = w.pc.printers[id]; p.queue = []
    return w.pc.services.Spooler.status === 'Running' ? `All jobs cancelled on ${p.label}.` : 'The spooler is stopped, so Windows can\'t cancel jobs from the queue window. You deleted the waiting files in C:\\Windows\\System32\\spool\\PRINTERS instead. The queue is empty.'
  } },
  'print.default': { impact: 0, run: (w, [id]) => { for (const [k, p] of Object.entries(w.pc.printers)) p.isDefault = k === id; return `${w.pc.printers[id].label} is now the default printer.` } },
  'print.online': { impact: 0, run: (w, [id]) => { const p = w.pc.printers[id]; if (p.status === 'Offline (Use Printer Offline is on)') p.status = 'Ready'; return `Use Printer Offline is off for ${p.label}.` } },
  'print.remove': { impact: 2, run: (w, [id]) => { const l = w.pc.printers[id].label; delete w.pc.printers[id]; return `${l} removed from this PC.` } },
  // System
  'upd.install': { impact: 1, run: (w) => {
    const u = w.pc.updates; const s = w.pc.services.wuauserv
    if (s.startup === 'Disabled') { u.error = '0x80070422'; return no('There were some problems installing updates. Error 0x80070422.') }
    if (w.pc.disks.C.free < 12 && u.pending.length) { u.error = '0x80070070'; return no('There were some problems installing updates. Error 0x80070070: not enough disk space.') }
    if (!u.pending.length) return 'You\'re up to date.'
    s.status = 'Running'; u.error = ''; u.status = 'Restart required'; w.pc.pendingReboot = true; return `Installed: ${u.pending.join(', ')}. Restart required.`
  } },
  'time.sync': { impact: 0, run: (w) => {
    if (w.pc.services.W32Time.status !== 'Running') return no('Time synchronisation failed. The Windows Time service is not running.')
    if (!w.net.hosts.dc01.up) return no('Time synchronisation failed. No time data was available.')
    w.pc.time.offsetMin = 0
    return 'Time synchronised with dc01.corp.kopjeview.example.'
  } },
  'disk.clean': { impact: 1, run: (w, [id]) => {
    const j = w.pc.junk[id]; if (!j) return no('Nothing to remove.')
    w.pc.disks.C.free = Math.round((w.pc.disks.C.free + j.gb) * 10) / 10
    if (!j.safe) w.flags.dataLoss = j.label
    delete w.pc.junk[id]; return `Removed ${j.label}. ${j.gb} GB freed. C: now has ${w.pc.disks.C.free} GB free.`
  } },
  'drive.map': { impact: 0, run: (w, [l]) => {
    const d = w.pc.drives[l]
    if (!d) return no('System error 67 has occurred. The network name cannot be found. This simulator can only reconnect drives that the user already has: type net use to see them.')
    const stale = Object.keys(w.pc.creds).find((k) => w.pc.creds[k] === 'stale')
    if (stale) { d.status = 'The specified network password is not correct. (Error 86)'; return no('The specified network password is not correct. System error 86 has occurred.') }
    d.status = 'OK'; return `${l}: reconnected to ${d.path}.`
  } },
  'cred.rm': { impact: 1, run: (w, [k]) => { delete w.pc.creds[k]; return `Saved credential for ${k.replace(/_/g, '.')} removed. Windows will use the signed-in account.` } },
  'pc.restart': { impact: 1, run: (w) => {
    const u = w.pc.updates
    if (u.status === 'Restart required') Object.assign(u, { status: 'Up to date', pending: [], last: 'Today' })
    w.pc.pendingReboot = false; w.pc.uptimeDays = 0; w.pc.dnsCache = {}; w.flags.restarted = true; w.flags.signedOut = true
    for (const s of Object.values(w.pc.services)) if (s.startup === 'Automatic') s.status = 'Running'
    for (const [k, a] of Object.entries(w.pc.adapters)) if (a.kind !== 'vpn' && a.dhcp) renewLease(w, k)
    return 'The PC restarted and the user signed back in.'
  } },
  'pc.signout': { impact: 1, run: (w) => { w.flags.signedOut = true; return 'The user signed out and back in. A new access token was issued.' } },
  'pc.fwoff': { impact: 3, run: (w) => { w.pc.firewall = false; return 'Microsoft Defender Firewall is off for all profiles.' } },
  'pc.fwon': { impact: 0, run: (w) => { w.pc.firewall = true; return 'Microsoft Defender Firewall is on.' } },
  'pc.avoff': { impact: 3, run: (w) => { w.pc.defender.realtime = false; return 'Real-time protection is off.' } },
  'pc.avon': { impact: 0, run: (w) => { w.pc.defender.realtime = true; return 'Real-time protection is on.' } },
  // Active Directory
  'ad.unlock': { impact: 1, run: (w, [u]) => { const x = adUser(w, u); x.locked = false; x.badCount = 0; return `${x.name} is unlocked.` } },
  'ad.reset': { impact: 2, run: (w, [u]) => {
    const x = adUser(w, u); Object.assign(x, { pwExpired: false, mustChange: true, lastSet: 'Just now', badCount: 0 })
    return `Temporary password set for ${x.name}. They must change it at next sign-in.`
  } },
  'ad.enable': { impact: 2, run: (w, [u]) => { adUser(w, u).enabled = true; return `${adUser(w, u).name}'s account is enabled.` } },
  'ad.disable': { impact: 2, run: (w, [u]) => { adUser(w, u).enabled = false; return `${adUser(w, u).name}'s account is disabled.` } },
  'ad.delete': { impact: 3, run: (w, [u]) => { w.flags[`deleted_${u}`] = true; adUser(w, u).enabled = false; return `${adUser(w, u).name}'s account was deleted.` } },
  'ad.addgroup': { impact: 2, run: (w, [u, g]) => {
    const x = adUser(w, u); if (!w.ad.groups[g]) return no('Group not found.')
    if (!x.groups.includes(g)) x.groups.push(g); w.flags.signedOut = false; return `${x.name} added to ${g}.`
  } },
  'ad.rmgroup': { impact: 2, run: (w, [u, g]) => { const x = adUser(w, u); x.groups = x.groups.filter((y) => y !== g); w.flags.signedOut = false; return `${x.name} removed from ${g}.` } },
  'ad.move': { impact: 2, run: (w, [u, ou]) => { const x = adUser(w, u); x.ou = ou; return `${x.name} moved to ${ou}.` } },
  'ad.compenable': { impact: 1, run: (w, [c]) => { w.ad.computers[c].enabled = true; return `${c} enabled.` } },
  'ad.compreset': { impact: 2, run: (w, [c]) => { w.ad.computers[c].trust = 'broken'; return `${c}: computer account reset. The PC must rejoin the domain.` } },
  // Microsoft 365 and Entra
  'm365.license': { impact: 1, run: (w, [u, sku]) => {
    const l = w.cloud.licenses[sku]; const x = cl(w, u)
    if (x.license === sku) return `${x.name} already has ${sku}.`
    if (l.used >= l.total) return no(`You don't have enough licences. ${sku}: ${l.used} of ${l.total} assigned.`)
    l.used += 1; x.license = sku; return `${sku} assigned to ${x.name}.`
  } },
  'm365.unlicense': { impact: 2, run: (w, [u]) => { const x = cl(w, u); if (w.cloud.licenses[x.license]) w.cloud.licenses[x.license].used -= 1; x.license = 'None'; return `Licence removed from ${x.name}.` } },
  'm365.block': { impact: 2, run: (w, [u]) => { cl(w, u).blocked = true; return `Sign-in blocked for ${cl(w, u).name}.` } },
  'm365.unblock': { impact: 2, run: (w, [u]) => { cl(w, u).blocked = false; return `Sign-in allowed for ${cl(w, u).name}.` } },
  'm365.revoke': { impact: 1, run: (w, [u]) => { cl(w, u).sessions = 0; return `All refresh tokens revoked for ${cl(w, u).name}. Apps will ask for a new sign-in as access tokens expire.` } },
  'm365.mfareset': { impact: 2, run: (w, [u]) => { const x = cl(w, u); x.mfa = []; x.mfaReset = true; return `${x.name} must register MFA again at next sign-in.` } },
  'm365.tap': { impact: 2, run: (w, [u]) => { const x = cl(w, u); x.tap = true; return `Temporary Access Pass created for ${x.name}. One-time use, valid for 60 minutes. Shown once.` } },
  'm365.archive': { impact: 1, run: (w, [u]) => { const x = cl(w, u); x.archive = true; return `Archive mailbox enabled for ${x.name}.` } },
  'm365.fwdoff': { impact: 1, run: (w, [u]) => { cl(w, u).forward = ''; return `Forwarding removed from ${cl(w, u).name}'s mailbox.` } },
  'm365.rulerm': { impact: 1, run: (w, [u, i]) => { const x = cl(w, u); const [gone] = x.rules.splice(Number(i), 1); return gone ? `Inbox rule removed: ${gone}` : 'Rule not found.' } },
  // Network operations
  'dhcp.stale': { impact: 1, run: (w, [s]) => { const x = w.net.scopes[s]; const n = x.stale; x.used -= n; x.stale = 0; return `${n} expired or abandoned leases released from ${x.label}.` } },
  'port.vlan': { impact: 2, run: (w, [v]) => { w.net.port.vlan = Number(v); for (const [k, a] of Object.entries(w.pc.adapters)) if (a.kind === 'ethernet' && a.dhcp) { a.ip = ''; renewLease(w, k) } return `Port ${w.net.port.id} moved to VLAN ${v}. The PC requested a new address.` } },
  'port.bounce': { impact: 1, run: (w) => { if (w.pc.adapters.eth.dhcp) renewLease(w, 'eth'); return `Port ${w.net.port.id} was disabled and re-enabled.` } },
  'port.enable': { impact: 1, run: (w) => { w.net.port.enabled = true; w.net.port.status = 'Connected'; w.pc.adapters.eth.link = true; renewLease(w, 'eth'); return `Port ${w.net.port.id} enabled.` } },
}

export function runAction(w: World, id: string): Result {
  const [verb, rest = ''] = [id.split(':', 1)[0], id.slice(id.indexOf(':') + 1)]
  const h = ACTIONS[verb]
  if (!h) return { ok: false, text: `Unknown action ${verb}`, impact: 0 }
  const out = h.run(w, id.includes(':') ? rest.split('|') : [])
  return typeof out === 'string' ? { ok: true, text: out, impact: h.impact } : { ok: false, text: out.text, impact: 0 }
}
