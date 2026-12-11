# Receipts to Report

[![CI](https://github.com/AnshOP2008/receipts-to-report/actions/workflows/ci.yml/badge.svg)](https://github.com/AnshOP2008/receipts-to-report/actions/workflows/ci.yml)
[![CodeQL](https://github.com/AnshOP2008/receipts-to-report/actions/workflows/codeql.yml/badge.svg)](https://github.com/AnshOP2008/receipts-to-report/actions/workflows/codeql.yml)

Turn a pile of receipts — photos, PDFs and screenshots, in any language and currency — into a
checked expense report that adds up. The AI reads; code verifies every number.

> **Status:** in active development during the hackathon window. This README is updated in the
> same commit as the code, so it only describes what exists.

## For evaluators

- **Live app:** _added after the first deploy_
- **What works today:** the strict project skeleton — type checking, linting, formatting, unit
  tests with coverage gates, end-to-end and accessibility tests on a production build, CI,
  CodeQL and secret scanning.

## Quality standards (enforced, not aspirational)

| Standard                                                                                                        | Where it is enforced                                                                   |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Strictest TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, …)                    | [`tsconfig.json`](tsconfig.json)                                                       |
| Lint at zero warnings: complexity ≤ 20, cognitive complexity ≤ 15, depth ≤ 4, ≤ 6 params, no `!`, no `as` casts | [`eslint.config.mjs`](eslint.config.mjs), `npm run lint`                               |
| Full jsx-a11y strict set and SonarJS recommended rules                                                          | [`eslint.config.mjs`](eslint.config.mjs)                                               |
| Prettier at 100 columns, LF line endings                                                                        | [`.prettierrc.json`](.prettierrc.json), [`.gitattributes`](.gitattributes)             |
| ≥ 90 % coverage on `src/lib` or the build fails                                                                 | [`vitest.config.ts`](vitest.config.ts)                                                 |
| Axe at 0 violations at 390 px and 1280 px                                                                       | [`e2e/home.spec.ts`](e2e/home.spec.ts), [`playwright.config.ts`](playwright.config.ts) |
| Security headers and CSP, checked by a unit test                                                                | [`src/lib/security/headers.ts`](src/lib/security/headers.ts)                           |

## Run locally

```bash
npm ci
cp .env.example .env.local   # fill in the keys
npm run dev
```

`npm run check` runs everything CI runs: lint, format check, type check, unit tests with
coverage, and the production build. `npm run e2e` runs the Playwright suite against a
production build (`npm run build` first).

## Tech stack

Next.js (App Router), React, TypeScript, Tailwind CSS, Vitest, fast-check, Playwright,
axe-core, deployed on Vercel. The code was written with Claude Code as an AI coding assistant.

## Licence

[MIT](LICENSE)
