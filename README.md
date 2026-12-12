# Receipts to Report

[![CI](https://github.com/AnshOP2008/receipts-to-report/actions/workflows/ci.yml/badge.svg)](https://github.com/AnshOP2008/receipts-to-report/actions/workflows/ci.yml)
[![CodeQL](https://github.com/AnshOP2008/receipts-to-report/actions/workflows/codeql.yml/badge.svg)](https://github.com/AnshOP2008/receipts-to-report/actions/workflows/codeql.yml)

Turn a pile of receipts — photos, PDFs and screenshots, in any language and currency — into a
checked expense report that adds up. The AI reads; code verifies every number.

> **Status:** in active development during the hackathon window. This README is updated in the
> same commit as the code, so it only describes what exists.

## For evaluators

- **Live app:** _added after the first deploy_. No sign-up: press **Load sample trip** to load
  11 receipts from a trip to Bengaluru, Delhi, Berlin, Tokyo and New York.
- **Your receipts stay in your browser** (IndexedDB). Each image goes to an AI model only to be
  read; there is no account and no server database of receipts.

### The six judge tests

| #   | Try this                                                                            | What you should see                                                                                                                                                  | Automated test                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Load sample trip (Hindi, German, Japanese, rupees, euros, yen, dollars)             | Every receipt read and converted to the report currency at the rate for its own date                                                                                 | [`docs/EVAL.md`](docs/EVAL.md) (real models), [`normalise.test.ts`](src/lib/extract/normalise.test.ts)                                                                    |
| 2   | `09-pharmacy-blurry.jpg`, `10-dinner-cropped.jpg`, `08-taxi-nyc-total-mismatch.jpg` | Blurry: never sent to a model, "retake the photo". Cropped: "Total missing". Mismatch: "Items add up to 47.94 but the total says 52.94". None is counted until fixed | [`quality.test.ts`](src/lib/image/quality.test.ts), [`build-report.test.ts`](src/lib/pipeline/build-report.test.ts), e2e [`judge-flags.spec.ts`](e2e/judge-flags.spec.ts) |
| 3   | `11-gasthaus-photo-again.jpg` (a second photo of receipt 03)                        | "Possible duplicate", left out of the total until you choose; "keep both" puts it back                                                                               | [`duplicates.test.ts`](src/lib/receipt/duplicates.test.ts), e2e [`journey.spec.ts`](e2e/journey.spec.ts)                                                                  |
| 4   | Change any total, date, currency or category                                        | The card, the totals, the charts and the exports update at once; the field is marked "Corrected by you"                                                              | [`build-report.test.ts`](src/lib/pipeline/build-report.test.ts), [`report.test.ts`](src/lib/report/report.test.ts), e2e [`journey.spec.ts`](e2e/journey.spec.ts)          |
| 5   | Ask "What did I spend on meals?"                                                    | An answer built from tool calls over your rows, with chips linking to each receipt used, and a warning on any number the tools did not produce                       | [`handle-ask.test.ts`](src/lib/ask/handle-ask.test.ts), e2e [`ask-and-keyboard.spec.ts`](e2e/ask-and-keyboard.spec.ts)                                                    |
| 6   | Download CSV and PDF                                                                | Every row, category subtotal and the grand total match the screen to the paisa/cent; the PDF ends with a reconciliation line                                         | [`summary.test.ts`](src/lib/report/summary.test.ts), [`report.test.ts`](src/lib/report/report.test.ts), e2e [`journey.spec.ts`](e2e/journey.spec.ts)                      |

### How a receipt becomes a report line

1. **In the browser:** PDFs are split into pages; every image is compressed, hashed (SHA-256 and a
   perceptual hash) and checked for blur, contrast and size. Unreadable photos stop here.
2. **First read:** a vision model returns every field with how clearly it could see it, as
   structured output checked by a zod schema. Providers fall back in order (Gemini, Qwen on Groq,
   Qwen on Cloudflare, Gemma on OpenRouter) on errors, timeouts or rate limits.
3. **Verification, in code:** line items + tax + tip − discount must equal the total; an OCR pass in
   the browser (Tesseract) must find the same numbers; low-confidence receipts get a second read
   from a different model. Each field gets a level (Sure, Check, Unsure) with the reasons shown.
4. **Report, in code:** exact decimal arithmetic, currency conversion at the receipt date's rate,
   duplicate detection, and nothing uncertain counted until a person confirms it.

Bonuses: spend charts, split costs with the fewest settle-up payments, a spending policy written in
plain words and turned into checked rules, and a Telegram bot for sending receipts from a phone.

### Decisions the brief left open

- **Duplicate:** the same file; or a similar photo with the same amount; or the same merchant, a date
  within one day and an amount within 1 %. Duplicates are held out, never deleted.
- **Blurry:** variance of the Laplacian below 100, or contrast below 20, or a side under 200 px.
- **Limits:** 50 files per drop, 25 MB per file, 10 pages per PDF, 500 receipts per question.

## Quality standards (enforced, not aspirational)

| Standard                                                                                                        | Where it is enforced                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strictest TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, …)                    | [`tsconfig.json`](tsconfig.json)                                                                                                                                     |
| Lint at zero warnings: complexity ≤ 20, cognitive complexity ≤ 15, depth ≤ 4, ≤ 6 params, no `!`, no `as` casts | [`eslint.config.mjs`](eslint.config.mjs), `npm run lint`                                                                                                             |
| Full jsx-a11y strict set and SonarJS recommended rules                                                          | [`eslint.config.mjs`](eslint.config.mjs)                                                                                                                             |
| Prettier at 100 columns, LF line endings                                                                        | [`.prettierrc.json`](.prettierrc.json), [`.gitattributes`](.gitattributes)                                                                                           |
| ≥ 90 % coverage on `src/lib` or the build fails                                                                 | [`vitest.config.mts`](vitest.config.mts)                                                                                                                             |
| Axe at 0 violations at 390 px and 1280 px, light and dark; the add → correct → export flow by keyboard alone    | [`e2e/review-a11y.spec.ts`](e2e/review-a11y.spec.ts), [`e2e/ask-and-keyboard.spec.ts`](e2e/ask-and-keyboard.spec.ts), [`playwright.config.ts`](playwright.config.ts) |
| Security headers and CSP, checked by a unit test                                                                | [`src/lib/security/headers.ts`](src/lib/security/headers.ts)                                                                                                         |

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
