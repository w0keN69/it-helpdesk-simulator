# Architecture

A static single-page app. React and TypeScript, built with Vite. No backend.

```
src/
  engine/      The simulation. Pure functions, no React, no browser APIs
  scenarios/   77 tickets as plain data, found automatically
  content/     Company, skills, articles, interview questions, roadmap, links
  learning/    Mastery, spaced repetition, recommendations, mock shifts
  state/       Store, saving, routing
  ui/          Components and pages
tests/         Engine, scenarios, learning logic, and every ticket through the interface
e2e/           Browser flows and accessibility audits
```

Dependencies point one way: `ui` → `state` → `learning` → `engine`. Scenarios are data that the engine reads.

## How a ticket works

1. **World.** `baseWorld(user)` builds a healthy company: PC, services, adapters, DNS, DHCP, directory, cloud tenant. The scenario's `world` patch breaks something.
2. **Views.** Consoles and terminal output are computed from the world. If DNS is wrong, `nslookup`, the browser and Outlook all fail for the same reason.
3. **Steps.** Everything the learner does is one `Step`: say, ask, open, run a command, act, test, state a theory, resolve or escalate. `step(scenario, session, step)` returns a new session. It never changes the old one.
4. **Observations.** Each step leaves tags such as `ping:8.8.8.8:ok` or `open:pc/services`. Evidence, proof and rules are matched against these tags.
5. **Resolved** is a condition on the world, not on a button. That is why different routes work, and why a ticket reopens when the fault is still there.

The network model (`network.ts`) checks the adapter, address, mask, gateway, VLAN, DNS order, hosts file, firewall and server state. It is simplified, but it is consistent.

## Scoring

| Score | Weight | Built from |
|---|---|---|
| Diagnosis | 35% | Evidence seen before the theory (50), root cause (35, less for each wrong theory), proof after the fix (15) |
| Security | 20% | Starts at 100. Unsafe actions, asking for passwords, or a password in the note reduce it |
| Efficiency | 15% | Starts at 100. Looking is free, and so are the first two minor changes. Unneeded disruptive changes, hints and returned tickets reduce it |
| Communication | 15% | Acknowledge (20), useful questions (30), plain explanation (20), confirmation (30) |
| Documentation | 15% | Priority (20), and four note fields (20 each) for a full sentence with the key fact |

**Understanding** is separate from the score. It is *solid* when the learner saw at least half of the evidence before naming the cause, did not call it a guess, and answered the check question. A right answer without that is *lucky*, and hardly raises mastery.

## Learner model

- **Mastery** per skill, from 0 to 1. Each ticket pulls it toward the result. Easy tickets cannot raise it to the top, and it fades after a week without practice.
- **Review cards** follow an SM-2 style schedule: a wrong answer returns after 10 minutes, right answers after 1, 4, then about 9 days, and so on.
- **Recommendations** prefer weak skills at a difficulty just above the current level, and bring back tickets that were guessed or went badly.
- **Mock shift score** is quality 50%, time targets 25%, order of work 25%. The office clock runs 10 times faster than real time.

## Data and storage

| Key | Content |
|---|---|
| `helpdesk-sim.progress` | Attempts, mastery, review cards, shifts, interview ratings, settings. Version field `v: 1` |
| `helpdesk-sim.work` | Open tickets with their drafts, and the current shift |

Loaded and imported data is checked field by field, and anything unknown is dropped (`sanitise`, `readWork`). If storage is full or blocked, the app keeps working and tells the learner that progress is not being saved.

## Security

- Learner input is only parsed and compared as text. There is no `eval`, no `dangerouslySetInnerHTML` and no network request with learner data.
- A Content Security Policy allows scripts, styles, fonts and images from the app's own origin only.
- Fonts are bundled, so no third party sees the visitor.

## Decisions

| Decision | Reason |
|---|---|
| Deterministic logic instead of an AI chat | Free, repeatable, testable and offline. Feedback can be checked for correctness |
| A world model instead of scripted screens | Wrong turns behave correctly without being written one by one |
| Scenarios as data | They can be validated by tests, and adding one needs no engine change |
| localStorage instead of IndexedDB | Data is small, and saving is simple and synchronous |
| Hash routing and relative paths | Works on GitHub Pages and in any folder without server rules |
| React and no other runtime library | Less to update and less to trust |

## Optional AI later

An integration would replace only how a user's reply is worded. It should receive the scenario's facts and the learner's question, return text, and never decide whether something is correct. Keep it in its own folder, off by default, with the key held by the learner and never in the repository. The Content Security Policy would need the provider's address.
