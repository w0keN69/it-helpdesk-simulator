# Adding scenarios

A scenario is one TypeScript object with plain data. Put it in a category folder and it appears in the app. No other file has to change.

## Quick start

1. Copy [`src/scenarios/_template/example.ts`](../src/scenarios/_template/example.ts) to `src/scenarios/<category>/your-ticket.ts`.
2. Give it the next free id for that category, for example `NET-16`.
3. Change the story, the fault and the answers.
4. Run `npm run scenarios`. Failures name the ticket and the reason.
5. Play it with `npm run dev`, once properly and once badly.

A file may also export a list of scenarios.

| Category | Folder | Id |
|---|---|---|
| Windows | `windows` | `WIN-01` |
| Networking | `networking` | `NET-01` |
| Microsoft 365 | `m365` | `M365-01` |
| Active Directory and Entra ID | `identity` | `IDN-01` |
| Azure | `azure` | `AZ-01` |
| Security | `security` | `SEC-01` |
| Hardware | `hardware` | `HW-01` |

## The parts

Every field is described in [`src/engine/types.ts`](../src/engine/types.ts), and your editor will complete them.

| Field | Purpose |
|---|---|
| `subject`, `body`, `user`, `channel` | The complaint, in the user's words. Never name the cause |
| `impact`, `urgency`, `priorityWhy` | 1 is high, 3 is low. Priority follows from the matrix in `src/engine/sla.ts` |
| `world` | The fault: changes to the healthy company in `src/engine/baseWorld.ts` |
| `apps` | Tests the learner can run, when the built-in ones don't fit. `on: 'azure'` moves a test to that console |
| `nodes`, `actions`, `commands` | Extra console pages, buttons and commands, only when the built-in ones don't fit. In a command, `each` adds a part per target that the line names, such as one PC of five, and `help` adds a line to `help` |
| `answers`, `questions`, `keyQuestions` | What the user says. `keyQuestions` are the ones that really narrow the problem |
| `causes` | At least four. One has `ok: true`. Every `why` names a fact |
| `evidence` | At least three facts to see before naming the cause. `w` is the weight |
| `resolved` | The condition on the world that means the fault is gone |
| `verify` | Proof after the fix |
| `good` | Changes that make sense here. They never cost points |
| `rules` | Unsafe or harmful actions, with an explanation. Global rules already cover passwords, identity checks and disabled protection |
| `escalate` | `required` or `accepted`, with the team and the reason |
| `hints` | Three: a direction, a narrower area, a specific check |
| `explain`, `note`, `recall`, `interview`, `resources` | The debrief |
| `now` (optional) | For a recent change or attack: one or two sentences with dates, and the resource that proves them. Shown in the debrief. The ticket also appears under "Recent problems" |
| `solution`, `altSolutions` | Routes that the tests play from start to finish |

## Changing the world

`world` and `set` use dotted paths. `+path` adds to a list, `-path` removes.

```ts
world: {
  'pc.services.Spooler.status': 'Stopped',
  'pc.adapters.eth.dns': ['8.8.8.8'],
  '+pc.events': [{ id: 7031, src: 'Service Control Manager', level: 'Error', log: 'System', time: '08:12', text: '…' }],
}
```

## Conditions

| Form | Meaning |
|---|---|
| `pc.adapters.eth.dhcp`, `!pc.proxy.on` | True, or not true |
| `path = value`, `path != value` | Equal, or not equal |
| `path > 5`, `path < 5` | Number comparison |
| `path ~ text` | A list or text contains it |
| `@reach fs01`, `@resolve intranet`, `@app outlook` | Computed: can this PC reach it, resolve it, or use it? |
| `{ all: […] }`, `{ any: […] }`, `{ not: … }` | Combinations |

Prefer the computed conditions. `@app outlook` accepts every fix that really works.

## Steps in a solution

| Step | Example |
|---|---|
| Ask | `ask changed` |
| Open a page | `open pc/services` |
| Run a command | `cmd ipconfig /all` |
| Run a test | `app outlook` |
| State the correct cause | `theory` |
| Press a button | `act svc.start:Spooler`. Values follow the colon and are separated by `\|` |

The tests play each step through the same pages that the learner sees. A button that is not on the open page fails the test. The opening message, the explanation and the confirmation are added for you.

## Tags for evidence, proof and rules

Every step leaves tags. `*` matches any text.

| Tag | Left by |
|---|---|
| `ask:changed`, `say:ack` | Conversation |
| `open:pc/services` | Opening a page |
| `ping:fs01:ok`, `ping:*:fail`, `nslookup:…`, `ipconfig` | Commands |
| `cmd:sfc /scannow` | Any command, as typed, in lower case |
| `app:outlook:ok`, `app:outlook:fail` | Tests |
| `act:svc.start:Spooler` | Buttons, and commands that do the same thing |

## What the tests check

- The ticket starts broken, and cannot be closed without a fix.
- The solution works, using only what is on screen, and scores at least 85 in every dimension.
- Every alternative route works and scores at least 80 in total.
- A right guess without evidence counts as lucky, and stays below 80.
- The first hint and the feedback on wrong causes don't contain the answer.
- The right answer to the check question isn't noticeably longer than the others.
- Skills, exam areas, links and employees exist. Every button has an action.
- The ticket can be worked and closed through the real interface.

## Before you publish

- Check each fact against an official source.
- Would a careful technician do something that costs points here? Add it to `good`.
- Can a beginner tell from the subject what the cause is? Rewrite it.
- Is every person treated with respect, and is every name invented?
