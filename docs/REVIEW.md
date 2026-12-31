# Review and test summary

Version 1.2.0, 31 December 2026.

## Automated checks

| Check | Result |
|---|---|
| ESLint, including accessibility rules | No findings |
| TypeScript, strict mode | No errors |
| Unit and interface tests (Vitest) | 1,000 passed |
| Browser tests (Playwright, Chromium), desktop and phone | 46 passed. 2 skipped on the phone, because they test a physical keyboard and window widths |
| The same browser tests against the live site, version 1.2.0, 31 December 2026 | 46 passed, 2 skipped |
| New pages of version 1.2.0, 36 pages on desktop and phone | No accessibility findings, and no text that is cut off |
| Production build | Succeeds, and runs from a sub-folder |
| `npm audit` | 0 known vulnerabilities |
| First load on a slow phone (1.6 Mbit/s, 150 ms delay, processor slowed 4 times) | First text after 0.6 s, largest element after 2.6 s, no layout shift, 500 KB |

What the tests prove:

- **Every ticket** starts broken, can't be closed without a fix, can be solved with what is on screen, and scores at least 85 in every dimension when it is worked well. This is played through the engine and through the real interface.
- **Every general scoring rule**, such as the one on identity checks, has a test that fails if the rule is removed.
- **The learner's path** works in a real browser: first ticket, reload in the middle, debrief, review, mock shift, export, reset, restore, two windows at once.
- **Accessibility:** axe finds nothing on any page, in light or dark, from the start of a ticket to the debrief. Every control in a ticket can be reached at up to 400% zoom.

**Do the tests notice mistakes?** Fourteen faults were built into the scoring, rules, shift and storage code on purpose, one at a time. Two were not noticed at first. Tests were added, and now all fourteen are caught.

## Independent reviews

Four reviews of version 1.0.0 were done apart from the implementation, by AI reviewers that started without knowledge of the design decisions. No human expert has reviewed the project yet. The 21 tickets of versions 1.1.0 and 1.2.0 were checked against Microsoft's publications and the automated tests, but not by a separate reviewer.

| Review | Found | State |
|---|---|---|
| Code, security and tests | 11 major, 4 minor | All fixed |
| Accessibility, WCAG 2.2 AA | 1 critical, 8 major, 6 minor | All fixed |
| Accuracy: Windows, networking, hardware | 25 points | All corrected |
| Accuracy: Microsoft 365, identity, Azure, security | 25 points | All corrected |

No review found a security hole: no code execution, no script injection, no data leaving the browser.

### The findings that mattered most

| Finding | Fix |
|---|---|
| Closing a ticket with the wrong cause still counted as understanding | The cause on the closed ticket must be right. Evidence counts only if it was seen before the fix |
| At high zoom and on small phones, the last buttons of the conversation could not be reached | New layout for low windows, tested at seven sizes |
| A lucky attempt with a high score hid a later, better one for good | An attempt that shows understanding always wins |
| "Can you check the cable at the back?" was accepted as an identity check | Verification needs clear words. Asking for a password is recognised first |
| `ping google.com` failed although the internet worked | Public names resolve to fictional addresses, whenever DNS and the internet work |
| A shift with one closed ticket could score 100% | Quality is measured against the tickets that can be expected. Shifts that are ended early don't count on the roadmap |
| Holding Enter confirmed "Delete account" | The question comes first, focus starts on Cancel, and repeated key presses are ignored |
| Two windows could overwrite each other's work | Windows take over each other's saved progress |
| Outdated product facts, for example on number matching, remote wipe and mailbox limits | Corrected against Microsoft's documentation, with links in the tickets |
| In about 50 check questions, the right answer stood out by its length | Rewritten, and a test now compares the lengths |

## Known limits

- Tested in Chromium only. Firefox, Safari and a real screen reader have not been tried.
- The consoles are simplified, and the real ones change often. Facts were correct according to the sources on 30 and 31 December 2026.
- Vendor pages were read through search results. See the limits in [RESEARCH.md](../RESEARCH.md).
- Not covered yet: Azure Monitor alerts and phone systems.
- PowerShell is a selection of common cmdlets, not a full shell. Variables, loops and most pipes don't work, and the prompt says so.
- Progress lives in one browser. Clearing the browser's data deletes it, so export it now and then.
