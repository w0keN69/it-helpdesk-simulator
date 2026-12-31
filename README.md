# IT Helpdesk Simulator

A free, browser-based service desk for practising real IT support work, from first tickets to Tier 2.

**[Open the simulator](https://w0ken69.github.io/it-helpdesk-simulator/)**. Nothing to install, and no account needed.

You work for Kopjeview Logistics, a fictional freight company. Users call with a problem and a deadline. You question them, look at their PC and the company's systems, find the cause, fix it, prove it and write it up. The systems react to what you do, because they are a small working model and not a set of screenshots.

## What is inside

| | |
|---|---|
| **102 tickets** | Windows 19, networking 15, Microsoft 365 13, Active Directory and Entra ID 19, Azure 14, security 12, hardware 10 |
| **Recent problems** | 12 of them come from changes and attacks of 2026, such as passkeys instead of SMS codes, ClickFix, fake IT support in Teams and expired Secure Boot certificates. Each names its date and its source after closing |
| **Simulated systems** | Windows settings and tools, a command prompt with PowerShell cmdlets, network, Active Directory, Microsoft 365, Azure and security consoles, a hardware bench |
| **Guided mode** | A coach follows the seven troubleshooting steps and responds to your theories |
| **Independent mode** | No coach. Ask questions in your own words, and see the reasoning in the debrief |
| **Mock shifts** | 15, 30 or 45 minutes, at normal or half speed, or without a time limit. Tickets arrive while you work, and you decide what comes first |
| **Five scores** | Diagnosis, efficiency, communication, security and documentation. A lucky guess is not counted as knowledge |
| **Review** | Questions return with growing intervals, just before you would forget them |
| **Interview practice** | 118 questions with model answers |
| **Roadmap** | Five stages, measured from your results: Foundations, Tier 1 core, Tier 1 job ready, Tier 2, Azure support |

No account, no server, no tracking and no paid AI. Progress stays in your browser, and you can export it to a file.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev        # development server
npm run build      # production build in dist/
npm run preview    # serve the build on http://localhost:4173
```

The build is a folder of static files. It works on any web server and in any sub-folder.

## Check it

```bash
npm run check      # lint, types, unit and interface tests, build
npm run e2e        # browser and accessibility tests (first time: npx playwright install chromium)
npm run scenarios  # only the scenario library
```

## Documentation

| Document | For |
|---|---|
| [Roadmap to Tier 2](docs/ROADMAP.md) | The learning plan, week by week |
| [Adding scenarios](docs/SCENARIOS.md) | How to write a ticket without touching the core |
| [Architecture](docs/ARCHITECTURE.md) | How the simulation, scoring and storage work |
| [Requirements](docs/REQUIREMENTS.md) | What the product must do, and how each point was met |
| [Review summary](docs/REVIEW.md) | Test results, review findings and fixes |
| [Research](RESEARCH.md) | Platforms compared, exam objectives, sources |
| [Contributing](CONTRIBUTING.md) | Workflow and quality rules |
| [Project state](PROJECT_STATE.md) | Decisions, open issues and next steps |

## Safety and accuracy

- Commands you type are interpreted by the simulator. Nothing runs on your computer, and no real system is contacted.
- All people, companies and addresses are fictional.
- Exam objectives are used for orientation, at domain level only. This project is not affiliated with or endorsed by CompTIA, Microsoft, Cisco or any other vendor. Product names belong to their owners.
- The simulated consoles are simplified. Expect the real ones to look different, and to change.

## Licence

[MIT](LICENSE). The bundled fonts (Archivo, Atkinson Hyperlegible Next, Cascadia Code) are under the SIL Open Font License.
