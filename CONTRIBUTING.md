# Contributing

Thanks for helping. The short version:

1. `npm ci`, then `cp .env.example .env.local` and add the keys you have. Every key is optional:
   without AI keys the app still runs, and receipts can be filled in by hand.
2. Put business rules in `src/lib` (pure functions, no React, no I/O) with tests next to them.
   UI and browser I/O go in `src/features`; route handlers stay thin and validate input with zod.
3. Name tests after the behaviour they prove (for example "judge test 2: …" or "must-have 4: …").
4. Before a pull request, run `npm run check` (lint, format, types, unit tests with coverage,
   build) and `npx playwright test`. `npm run ci:local` runs every CI job, including the secret
   scan.
5. Keep commits small, with a message that says what changed and why.

The rules the linter cannot check: no `as` casts or `!`, no empty `catch`, no `console.log`, and
no secrets in code, tests or logs. Report security problems privately as described in
[SECURITY.md](SECURITY.md).
