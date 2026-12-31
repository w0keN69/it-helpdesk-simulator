# Architecture

A static single-page app. React and TypeScript, built with Vite. No backend.

```
src/
  engine/      The simulation. Pure functions, no React, no browser APIs
  scenarios/   102 tickets as plain data, found automatically
  content/     Company, skills, articles, interview questions, roadmap, links
  learning/    Mastery, spaced repetition, recommendations, mock shifts
  state/       Store, saving, routing
  ui/          Components and pages
tests/         Engine, rules, scenarios, learning logic, storage, and every ticket through the interface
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

**Understanding** is separate from the score. Only facts found before the fix count as evidence.

| Result | When |
|---|---|
| Solid | At least half of the evidence seen, right cause, not called a guess, and the check question answered correctly |
| Partial | The evidence was there, but the learner guessed, needed all three hints, had two wrong theories or missed the check question. Also a right answer to the check question after a cause that was named too early |
| Lucky | Right cause, too little evidence, wrong answer to the check question |
| Missed | The cause on the closed ticket is wrong |

Lucky and missed tickets hardly raise mastery and don't count on the roadmap.

## Learner model

- **Mastery** per skill, from 0 to 1. Each ticket pulls it toward the result. Easy tickets cannot raise it to the top, and it fades after a week without practice.
- **Repeats:** the same ticket again within 12 hours shows memory, not skill. It can't raise mastery or count on the roadmap. A review card moves on only when it is due, or when the answer was wrong.
- **Review cards** follow an SM-2 style schedule: a wrong answer returns after 10 minutes, right answers after 1, 4, then about 9 days, and so on.
- **Recommendations** prefer weak skills at a difficulty just above the current level, and bring back tickets that were guessed or went badly.
- **Mock shift score** is quality 50%, time targets 25%, order of work 25%. Without a time limit, it is quality two thirds and order one third. Quality expects about 60% of the tickets to be closed. The response time ends with the first message to the user, not with a click on "Take ticket". A shift that is ended early doesn't count on the roadmap. The office clock runs 10 times faster than real time, or 5 times at half speed.

## Data and storage

| Key | Content |
|---|---|
| `helpdesk-sim.progress` | Attempts, mastery, review cards, shifts, interview ratings, settings. Version field `v: 1` |
| `helpdesk-sim.work` | Open tickets with their drafts, and the current shift |

Loaded and imported data is checked field by field, and anything unknown is dropped (`sanitise`, `readWork`). Each open ticket carries a fingerprint of its scenario and of the healthy company. After an update that changes either, that one ticket starts again and the rest stays. Two open windows take over each other's saved progress, so neither overwrites the other. If storage is full or blocked, the app keeps working and tells the learner that progress is not being saved.

## Security

- Learner input is only parsed and compared as text. There is no `eval`, no `dangerouslySetInnerHTML` and no network request with learner data.
- A Content Security Policy allows scripts, styles, fonts and images from the app's own origin only. Inline styles are allowed, because React sets the width of meters that way. Inline scripts are not.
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
