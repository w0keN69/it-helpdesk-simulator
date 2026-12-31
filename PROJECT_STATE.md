# Project state

Updated after each milestone. Read this first when you continue the work.

## Where it stands

| Milestone | State |
|---|---|
| Research | Done. See [RESEARCH.md](RESEARCH.md), including its limits |
| Requirements and architecture | Done. See [docs](docs/) |
| Engine, 102 scenarios, learning system, interface | Done |
| Automated tests | Done: 1,000 unit and interface tests, 46 browser tests |
| Independent reviews | Done for version 1.0.0, all findings fixed. See [docs/REVIEW.md](docs/REVIEW.md) |
| Repository and live site | Done. Live at <https://w0ken69.github.io/it-helpdesk-simulator/>, published from `main` by GitHub Actions |

## Decisions

| Decision | Reason |
|---|---|
| Deterministic simulation, no AI chat | Free, repeatable, works offline, and feedback can be tested |
| One world model behind all consoles | Different solutions work without being written one by one |
| Scenarios are data | New tickets need no change to the core |
| Static site on GitHub Pages | No cost and nothing to maintain on a server |
| Understanding is measured apart from the score | A lucky guess must not look like knowledge |

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Open issues

None that block a release. Known limits are listed in [docs/REVIEW.md](docs/REVIEW.md#known-limits).

## Next steps

1. Try the app in Firefox and Safari, and with a screen reader.
2. Next tickets: Azure Monitor alerts, then phone systems.
3. Check again in February 2027: end of SMS codes (IDN-18, articles `mfa`, `sspr` and `current`) and SMTP AUTH (M365-11). In July 2027: SMS for global administrators.

## Keep it healthy

- **After each push to `main`:** GitHub tests the change and publishes it only if everything passes. To test the live site itself, run `BASE_URL=https://w0ken69.github.io/it-helpdesk-simulator/ npm run e2e`.
- **Every three months:** `npm outdated`, update, `npm run check`, `npm run e2e`.
- **Every month:** compare the article `current` and all tickets with a `now` field with [Windows release health](https://learn.microsoft.com/en-us/windows/release-health/), the [Microsoft Security blog](https://www.microsoft.com/en-us/security/blog/) and the message centre of Microsoft 365. Change the date in the article afterwards.
- **When an exam changes:** update the table in RESEARCH.md and `src/content/skills.ts`.
- **When Microsoft renames something:** search for the old name in `src/scenarios` and `src/content`.
