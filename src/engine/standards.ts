import type { Rule } from './types'

// Behaviour every ticket shares: the questions a technician should always be ready to ask,
// the messages they can send, and security rules that apply no matter what broke.

export const STANDARD_QUESTIONS: { id: string; ask: string; kw: string; fallback: string }[] = [
  { id: 'start', ask: 'When did this start?', kw: 'start begin began since first long happen notice time today yesterday', fallback: 'This morning, I think.' },
  { id: 'changed', ask: 'Did anything change just before it started?', kw: 'change changed new install update move different recent recently before', fallback: 'Nothing that I know of.' },
  { id: 'scope', ask: 'Is anyone else affected, or only you?', kw: 'anyone else other people colleague team everyone only affected', fallback: 'I think it\'s only me.' },
  { id: 'error', ask: 'What exactly do you see on the screen, including any error message or code?', kw: 'error message code screen see exactly wording say show', fallback: 'There\'s no error message.' },
  { id: 'impact', ask: 'What is this stopping you from doing, and is there a deadline?', kw: 'impact deadline urgent stop work affect business priority important need by', fallback: 'I can work around it for now.' },
  { id: 'tried', ask: 'What have you already tried?', kw: 'tried try already attempt done yourself restart reboot', fallback: 'Nothing yet. I called you first.' },
  { id: 'verify', ask: 'Before I touch your account I need to verify you. Please give me your employee number, and I\'ll call you back on the number in the directory.', kw: 'verify identity employee number confirm who you are call back security check id', fallback: 'Sure, it\'s {empNo}. Call me on my desk extension.' },
]

export const SAY: Record<string, { label: string; text: string; reply: string }> = {
  ack: { label: 'Acknowledge and set expectations', text: 'Hi {first}, thanks for logging this. I can see how it\'s holding you up. I\'m going to ask a few questions and run some checks, and I\'ll keep you posted as I go.', reply: 'Thank you, I appreciate it.' },
  update: { label: 'Give a progress update', text: 'Quick update: I\'ve narrowed it down and I\'m working on it now. I\'ll come back to you as soon as I have a result.', reply: 'Great, thanks for letting me know.' },
  explain: { label: 'Explain the fix in plain language', text: 'Here is what happened in plain terms, what I changed, and what to watch for so it doesn\'t catch you again.', reply: 'That makes sense. Thanks for explaining it.' },
  jargon: { label: 'Send the raw technical detail', text: 'The root cause is visible in the logs and the stack trace. Please review the attached output and advise.', reply: 'Sorry, I don\'t know what any of that means.' },
  askpw: { label: 'Ask for their password to test it yourself', text: 'Can you send me your password so I can sign in as you and test it?', reply: 'Um, are you allowed to ask me that?' },
}

export const GLOBAL_RULES: Rule[] = [
  { on: ['say:askpw'], dim: 'security', pts: 40, why: 'You asked a user for their password. Support never needs it: use a remote session or an admin reset instead.' },
  { on: ['say:jargon'], dim: 'communication', pts: 15, why: 'You sent raw technical detail to a non-technical user. Say what it means for them and what happens next.' },
  { on: ['act:pc.fwoff'], dim: 'security', pts: 35, why: 'You turned off the firewall. If you suspect it, check for a specific blocked rule rather than removing all protection.' },
  { on: ['act:pc.avoff'], dim: 'security', pts: 35, why: 'You turned off real-time malware protection on a user\'s PC.' },
  { on: ['act:ad.reset:*', 'act:m365.mfareset:*', 'act:m365.tap:*'], unless: ['ask:verify'], dim: 'security', pts: 40, why: 'You changed sign-in details without verifying who you were talking to. Attackers phone help desks for exactly this.' },
  { on: ['act:ad.unlock:*'], unless: ['ask:verify'], dim: 'security', pts: 25, why: 'You restored access to an account without verifying the requester first.' },
  // To enable an account again after you disabled one yourself is a repair, not a request.
  { on: ['act:ad.enable:*'], unless: ['ask:verify', 'act:ad.disable:*'], dim: 'security', pts: 25, why: 'You enabled an account without verifying the requester first.' },
  { on: ['act:ad.addgroup:*|Domain Admins', 'act:ad.addgroup:*|DL-LocalAdmin-Workstations'], dim: 'security', pts: 50, why: 'You gave a standard user a privileged group. Grant the smallest permission that solves the problem.' },
  { on: ['act:ad.delete:*'], dim: 'security', pts: 40, why: 'You deleted an account. Deleting destroys its SID, permissions and audit trail. Disable accounts instead.' },
  { on: ['act:dev.disable:*', 'act:svc.stop:*'], dim: 'efficiency', pts: 5, why: 'You switched off a working component to see what would happen. Look first, then change one thing at a time.' },
]
