# Contributing

## Workflow

1. Create a branch.
2. Make one change at a time. Add or update a test for anything that behaves differently.
3. Run `npm run check` and `npm run e2e`. Both must pass.
4. Open a pull request that says what changed and why. The same checks run on GitHub.

New tickets: follow [docs/SCENARIOS.md](docs/SCENARIOS.md). You should not need to change anything in `src/engine`.

## Rules that keep the simulator trustworthy

- **Correct facts.** Check error codes, commands and product behaviour against an official source, and link it in `src/content/resources.ts`.
- **Original content.** Don't copy questions, labs or text from exams, courses or vendors.
- **Fictional data only.** Use the `.example` domain, private or documentation IP ranges, and invented people. Never commit a real name, address, key or password.
- **Safe simulation.** Learner input is parsed and compared as text. Never pass it to `eval`, the network, or HTML.
- **Fair scoring.** Looking around is free. Penalise only actions that are unsafe or disruptive, and explain why. If a sensible technician could do it, accept it.
- **No answers in feedback.** During a ticket, say which fact contradicts a theory. Don't name the cause.
- **Accessible by default.** Everything works with a keyboard, has a visible label, and never depends on colour alone.
- **No new dependency** without a clear reason. The app needs only React and three fonts.

## Code style

TypeScript in strict mode, function components, and pure functions in `src/engine` and `src/learning`. ESLint settles the rest.
