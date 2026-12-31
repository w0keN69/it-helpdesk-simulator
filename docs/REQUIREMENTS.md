# Product requirements

## Purpose

Help one motivated beginner become ready for a Tier 1 IT support job, and then grow into Tier 2, through realistic practice at no cost.

## Goals

1. Practise the full job, not only the technical fix: questions, priorities, security, proof and notes.
2. Measure understanding, and send the learner back to what is weak.
3. Stay useful for years: easy to extend, nothing to pay, nothing to maintain on a server.

## Not in scope

- Replacing real labs, or an official course for any exam.
- Accounts, leaderboards, cloud sync and paid AI. An optional integration could be added later, switched off by default.
- Pixel-perfect copies of vendor consoles.

## Requirements and how they are met

| Area | Requirement | Where |
|---|---|---|
| Workplace | Dashboard and ticket queue | Service desk, Tickets |
| | Employees, departments and devices | `src/content/company.ts` |
| | Incident, service request and escalation tickets | 76 incidents, 18 requests, 8 security incidents. 12 must be escalated, 17 may be |
| | Priority, SLA, status and history | Impact and urgency in the case file, targets in mock shifts, activity log per ticket |
| | Knowledge base | 35 articles, searchable, also inside a ticket |
| | Windows desktop, command line, network and admin consoles | Eight tool areas in the workspace |
| | A user who answers questions | Suggested questions in guided mode, own words in independent mode |
| | Shift simulation | Mock shift |
| Behaviour | Systems react logically | One world model. See [ARCHITECTURE.md](ARCHITECTURE.md) |
| | A wrong option does not reveal the answer | Guided feedback names a contradicting fact. Independent mode says nothing until the debrief |
| | More than one way to solve it | Success depends on the state of the system, not on the route |
| Learning | Seven-step method | Case file, coach and roadmap |
| | Staged hints, verification, explanation, links, model note | Required fields of every scenario |
| | Adaptive difficulty and weak-area targeting | `recommend` in `src/learning/progress.ts` |
| | Spaced repetition and active recall | Check question before each debrief, Review page |
| | Understanding or lucky guess | Evidence seen before the fix, the cause on the closed ticket, stated confidence, check question |
| | Separate scores | Diagnosis 35%, security 20%, efficiency, communication and documentation 15% each |
| Modes | Guided, independent, timed shifts, interview, mistake review, daily target, skills, roadmap | One page each |
| Library | At least 60 meaningful, original scenarios | 102, validated by automated tests |
| Quality | Desktop and phone, keyboard, screen reader, light and dark | Browser tests and axe audits |
| | Progress survives, export and restore | localStorage and Settings |
| | Free to run | Static files, no external requests |

## Success measures

The learner can check these on the Skills and Roadmap pages.

- Tier 1 job ready: 28 Tier 1 tickets closed with understanding, three mock shifts at 75% or more, 15 interview answers rated good.
- Tier 2: 14 Tier 2 tickets closed with understanding, and a diagnosis score of 80% over the last ten tickets.
