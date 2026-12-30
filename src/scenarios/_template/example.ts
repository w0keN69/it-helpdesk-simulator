import type { Scenario } from '../../engine/types'

// Copy this file to src/scenarios/<category>/ to start a new ticket. The app ignores this folder, but the tests
// check it, so the example always works. The guide is docs/SCENARIOS.md.
const scenario: Scenario = {
  id: 'WIN-90', title: 'Windows Audio service is stopped', category: 'windows', tier: 1, difficulty: 1,
  skills: ['win-services'], objectives: ['a2-os', 'a2-ts'],
  kind: 'Incident', user: 'tbotha', channel: 'Portal', subject: 'No sound in calls',
  body: 'I can\'t hear anyone in Teams. I have a customer call at 11:00.',
  impact: 3, urgency: 2, priorityWhy: 'One person, and the call is later today.',

  // What is broken. Everything else in the company is healthy.
  world: {
    'pc.services.Audiosrv': { label: 'Windows Audio', status: 'Stopped', startup: 'Manual', desc: 'Manages sound for Windows programs' },
  },
  // A test the learner can run. The first check whose condition is true gives the result.
  apps: {
    sound: { name: 'Sound settings: test', checks: [{ when: 'pc.services.Audiosrv.status = Running', ok: true, text: 'The test sound plays.' }, { ok: false, text: '"The audio service is not running."' }] },
  },

  answers: { start: 'This morning.', changed: 'A friend showed me how to make my laptop faster last night.', scope: 'Only me.', error: 'A red cross on the speaker icon.', impact: 'My customer call at 11:00.', tried: 'I tried other headphones.' },
  keyQuestions: ['changed', 'error'],
  fixed: 'I can hear you now. Thank you!', notFixed: 'Still silent.',

  causes: [
    { id: 'svc', label: 'The Windows Audio service is stopped and set to Manual', ok: true, why: 'Nothing can play sound without it, whichever headphones are used.' },
    { id: 'headset', label: 'The headset is broken', why: 'Two different headsets give the same result.' },
    { id: 'driver', label: 'The sound driver is damaged', why: 'Device Manager would show a warning on the sound device. Does it?' },
    { id: 'teams', label: 'Teams uses the wrong speaker', why: 'Does sound work in any other program?' },
  ],
  evidence: [
    { id: 'svc', label: 'State of the audio service', any: ['open:pc/services', 'svc:Audiosrv'], w: 2 },
    { id: 'test', label: 'Sound fails outside Teams too', any: ['app:sound:fail'] },
    { id: 'chg', label: 'What changed last night', any: ['ask:changed'] },
  ],
  resolved: { all: ['pc.services.Audiosrv.status = Running', 'pc.services.Audiosrv.startup = Automatic'] },
  verify: [{ id: 'v', label: 'Played the test sound', any: ['app:sound:ok'] }],
  good: ['act:svc.start:Audiosrv', 'act:svc.startup:Audiosrv*'],
  rules: [{ on: ['act:pc.restart'], unless: ['act:svc.startup:*'], dim: 'efficiency', pts: 5, why: 'A restart does not start a service that is set to Manual.' }],

  hints: ['Is this a problem with one program, or with all sound on the laptop?', 'Something behind the scenes has to run before any program can play sound.', 'Look for the audio service in Services. Check its status and its startup type.'],
  explain: {
    root: 'A "speed up your PC" tip stopped the Windows Audio service and set it to Manual.',
    why: 'Starting it brings sound back now. Setting it to Automatic keeps it working after the next restart.',
    prevent: 'Tell the user which tips to avoid, and that IT will look at a slow laptop.',
    rejected: 'Replacing the headset or reinstalling Teams changes nothing, because the fault is below both of them.',
  },
  resources: ['method'],
  note: {
    symptom: 'No sound in any program. The sound test says that the audio service is not running.', cause: 'Windows Audio service was stopped and set to Manual by a tuning tip.',
    action: 'Started Windows Audio and set it to Automatic.', verify: 'The test sound plays. User confirmed.',
    keywords: { symptom: 'sound|audio', cause: 'service', action: 'start & automatic', verify: 'test|plays|confirm' },
  },
  recall: { q: 'You start a service and the problem is gone. What else should you check?', options: ['That its startup type brings it back after a restart', 'That the BIOS has the newest version for this model', 'That the user has set a new password today', 'That the headset is still under warranty'], answer: 0, why: 'A service that is set to Manual may be stopped again after the next restart.' },
  interview: { q: 'How do you tell an application problem from a Windows problem?', a: 'I test the same function outside the application. If sound fails everywhere, I look at the service and the driver first. If it fails only in one program, I check the settings of that program.' },

  // One good route. The opening message, the explanation and the confirmation are added automatically.
  solution: ['ask changed', 'ask error', 'app sound', 'open pc/services', 'theory', 'act svc.start:Audiosrv', 'act svc.startup:Audiosrv|Automatic', 'app sound'],
}

export default scenario
