import type { Category, SkillId } from '../engine/types'

export const CATEGORIES: { id: Category; label: string; blurb: string }[] = [
  { id: 'windows', label: 'Windows', blurb: 'Performance, updates, drivers, printing, PowerShell, storage and profiles' },
  { id: 'networking', label: 'Networking', blurb: 'IP addressing, DNS, DHCP, Wi-Fi, VPN and cabling' },
  { id: 'm365', label: 'Microsoft 365', blurb: 'Outlook, Teams, OneDrive, SharePoint and licences' },
  { id: 'identity', label: 'Active Directory and Entra ID', blurb: 'Accounts, access, MFA, domain trust and joiners and leavers' },
  { id: 'azure', label: 'Azure', blurb: 'Virtual machines, networking, storage, backup, access and cost' },
  { id: 'security', label: 'Security', blurb: 'Phishing, malware, lost devices and safe escalation' },
  { id: 'hardware', label: 'Hardware', blurb: 'Boot failures, memory, storage, power and peripherals' },
]

export const SKILLS: Record<SkillId, { label: string; cat: Category }> = {
  'win-services': { label: 'Services and system files', cat: 'windows' }, 'win-performance': { label: 'Performance and crashes', cat: 'windows' }, 'win-storage': { label: 'Disk space', cat: 'windows' },
  'win-drivers': { label: 'Drivers', cat: 'windows' }, 'win-updates': { label: 'Windows Update', cat: 'windows' }, 'win-profiles': { label: 'Profiles, drives and credentials', cat: 'windows' }, 'win-powershell': { label: 'PowerShell', cat: 'windows' }, printing: { label: 'Printing', cat: 'windows' },
  'net-ip': { label: 'IP addressing and gateways', cat: 'networking' }, 'net-dns': { label: 'DNS', cat: 'networking' }, 'net-dhcp': { label: 'DHCP', cat: 'networking' }, 'net-wifi': { label: 'Wi-Fi', cat: 'networking' },
  'net-vpn': { label: 'VPN and remote access', cat: 'networking' }, 'net-physical': { label: 'Cabling, switches and links', cat: 'networking' },
  'm365-mail': { label: 'Outlook and Exchange', cat: 'm365' }, 'm365-files': { label: 'OneDrive and SharePoint', cat: 'm365' }, 'm365-teams': { label: 'Teams', cat: 'm365' }, 'm365-licensing': { label: 'Licensing', cat: 'm365' },
  'id-accounts': { label: 'Accounts and passwords', cat: 'identity' }, 'id-sspr': { label: 'Self-service password reset', cat: 'identity' }, 'id-access': { label: 'Groups and permissions', cat: 'identity' }, 'id-mfa': { label: 'MFA and Conditional Access', cat: 'identity' }, 'id-domain': { label: 'Domain trust and Group Policy', cat: 'identity' }, 'id-lifecycle': { label: 'Joiners, movers and leavers', cat: 'identity' },
  'az-compute': { label: 'Virtual machines', cat: 'azure' }, 'az-network': { label: 'Virtual networking', cat: 'azure' }, 'az-storage': { label: 'Storage', cat: 'azure' }, 'az-governance': { label: 'Access control and governance', cat: 'azure' }, 'az-monitor': { label: 'Monitoring and cost', cat: 'azure' }, 'az-backup': { label: 'Azure Backup and restore', cat: 'azure' },
  'sec-phishing': { label: 'Phishing and social engineering', cat: 'security' }, 'sec-response': { label: 'Containment and escalation', cat: 'security' }, 'sec-hygiene': { label: 'Patching and least privilege', cat: 'security' },
  'hw-boot': { label: 'Boot failures', cat: 'hardware' }, 'hw-components': { label: 'Memory, storage and power', cat: 'hardware' }, 'hw-peripherals': { label: 'Displays and peripherals', cat: 'hardware' },
}
