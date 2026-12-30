# Project state

Updated after each milestone. Read this first when you continue the work.

## Where it stands

| Milestone | State |
|---|---|
| Research | Done. See [RESEARCH.md](RESEARCH.md), including its limits |
| Requirements and architecture | Done. See [docs](docs/) |
| Engine, 81 scenarios, learning system, interface | Done |
| Automated tests | Done: 816 unit and interface tests, 46 browser tests |
| Independent reviews | Done, all findings fixed. See [docs/REVIEW.md](docs/REVIEW.md) |
| Repository and live site | Waiting for the repository on GitHub |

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

1. Create the public repository `it-helpdesk-simulator`, push `main`, and set Settings > Pages > Source to "GitHub Actions".
2. Check that the workflow is green, open the live site, and run `BASE_URL=<live address> npm run e2e` against it.
3. Put the live address into the README.
4. Try the app in Firefox and Safari, and with a screen reader.
5. Next tickets, in this order: self-service password reset, PowerShell basics, Azure backup, Azure Monitor alerts.

## Keep it healthy

- **Every three months:** `npm outdated`, update, `npm run check`, `npm run e2e`.
- **When an exam changes:** update the table in RESEARCH.md and `src/content/skills.ts`.
- **When Microsoft renames something:** search for the old name in `src/scenarios` and `src/content`.
