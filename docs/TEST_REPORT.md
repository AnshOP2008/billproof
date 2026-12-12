# Test report

Numbers from the run on 12 Dec 2026 (`npm run check`, then `E2E_PORT=3107 npx playwright test`).

| Suite                            | Count                                                             | Result                                                        |
| -------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------- |
| Unit and property (Vitest)       | 230 tests in 42 files                                             | all pass                                                      |
| Coverage of `src/lib`            | statements 99.4 %, branches 95.0 %, functions 99.7 %              | build fails below 90 %                                        |
| End to end (Playwright)          | 19 tests, run as 29 (phone 390 px and desktop 1280 px)            | all pass on the production build                              |
| Accessibility (axe, WCAG 2.2 AA) | home and the populated review screen, light and dark, both widths | 0 violations                                                  |
| Field accuracy (real models)     | 10 rendered receipts (50 fields) and 10 real public photos        | 50 / 50; real: 8 counted right, 2 held ([`EVAL.md`](EVAL.md)) |
| Dependency audit                 | `npm audit`                                                       | 0 vulnerabilities                                             |
| No CSP violations on load        | e2e listens for `securitypolicyviolation`                         | none                                                          |
| Secret scan                      | gitleaks over the full history                                    | no leaks                                                      |

Property tests (fast-check) cover money arithmetic, totals, the CSV, the Q&A tools, the image
hash, pairing codes and settle-up; settle-up is also checked against a brute-force oracle that
tries every set of transfers.

E2E tests mock only the two AI routes. Image quality checks, hashing, OCR, verification, the
report, CSV and PDF all run for real in the browser.

## Requirement → test

| Requirement (from the brief)                             | Unit tests                                                                                                                                                                                                                      | End to end                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| MH1 Upload photos, PDFs and screenshots                  | [`quality.test.ts`](../src/lib/image/quality.test.ts)                                                                                                                                                                           | every spec uploads through the real file input                                                             |
| MH2 Structured extraction, any language and currency     | [`normalise.test.ts`](../src/lib/extract/normalise.test.ts), [`fallback.test.ts`](../src/lib/extract/fallback.test.ts), [`handle-extract.test.ts`](../src/lib/extract/handle-extract.test.ts)                                   | [`journey.spec.ts`](../e2e/journey.spec.ts)                                                                |
| MH3 Convert at each receipt's own date                   | [`frankfurter.test.ts`](../src/lib/fx/frankfurter.test.ts), [`build-report.test.ts`](../src/lib/pipeline/build-report.test.ts)                                                                                                  | —                                                                                                          |
| MH4 Flag unreadable, missing, mismatched, duplicates     | [`totals-check.test.ts`](../src/lib/receipt/totals-check.test.ts), [`duplicates.test.ts`](../src/lib/receipt/duplicates.test.ts), [`dhash.test.ts`](../src/lib/image/dhash.test.ts)                                             | [`judge-flags.spec.ts`](../e2e/judge-flags.spec.ts), [`journey.spec.ts`](../e2e/journey.spec.ts)           |
| MH5 Confidence per field; review and correct             | [`confidence.test.ts`](../src/lib/receipt/confidence.test.ts), [`verify.test.ts`](../src/lib/pipeline/verify.test.ts)                                                                                                           | [`journey.spec.ts`](../e2e/journey.spec.ts), [`ask-and-keyboard.spec.ts`](../e2e/ask-and-keyboard.spec.ts) |
| MH6 Questions answered from the report                   | [`tools.test.ts`](../src/lib/ask/tools.test.ts), [`answer.test.ts`](../src/lib/ask/answer.test.ts), [`handle-ask.test.ts`](../src/lib/ask/handle-ask.test.ts)                                                                   | [`ask-and-keyboard.spec.ts`](../e2e/ask-and-keyboard.spec.ts)                                              |
| MH7 Export CSV and PDF that add up                       | [`report.test.ts`](../src/lib/report/report.test.ts), [`summary.test.ts`](../src/lib/report/summary.test.ts)                                                                                                                    | [`journey.spec.ts`](../e2e/journey.spec.ts)                                                                |
| Bonus: split costs                                       | [`settle-up.test.ts`](../src/lib/settle/settle-up.test.ts), [`people.test.ts`](../src/lib/settle/people.test.ts)                                                                                                                | —                                                                                                          |
| Bonus: spending policies                                 | [`evaluate.test.ts`](../src/lib/policy/evaluate.test.ts), [`draft.test.ts`](../src/lib/policy/draft.test.ts), [`handle-policy.test.ts`](../src/lib/policy/handle-policy.test.ts)                                                | —                                                                                                          |
| Bonus: charts                                            | [`bars.test.ts`](../src/lib/report/bars.test.ts)                                                                                                                                                                                | —                                                                                                          |
| Bonus: Telegram                                          | [`telegram.test.ts`](../src/lib/telegram/telegram.test.ts)                                                                                                                                                                      | —                                                                                                          |
| Finishing: details, budget, checklist, audit, tax        | [`details.test.ts`](../src/lib/report/details.test.ts), [`readiness.test.ts`](../src/lib/report/readiness.test.ts), [`audit.test.ts`](../src/lib/receipt/audit.test.ts), [`summary.test.ts`](../src/lib/report/summary.test.ts) | [`finish-report.spec.ts`](../e2e/finish-report.spec.ts)                                                    |
| Lost receipt, category memory, backup, 404, Back/Forward | [`declared.test.ts`](../src/lib/pipeline/declared.test.ts), [`memory.test.ts`](../src/lib/receipt/memory.test.ts), [`schema.test.ts`](../src/lib/backup/schema.test.ts)                                                         | [`more-features.spec.ts`](../e2e/more-features.spec.ts)                                                    |
| Live smoke (after each deploy)                           | [`verify-live.mjs`](../scripts/verify-live.mjs): headers, 404 page, manifest, APIs reject bad input, webhook refuses forgeries                                                                                                  | —                                                                                                          |
| Guided tour                                              | [`steps.test.ts`](../src/lib/tour/steps.test.ts)                                                                                                                                                                                | [`finish-report.spec.ts`](../e2e/finish-report.spec.ts)                                                    |
| Security headers                                         | [`headers.test.ts`](../src/lib/security/headers.test.ts)                                                                                                                                                                        | [`home.spec.ts`](../e2e/home.spec.ts)                                                                      |

## How to run

```bash
npm run check                         # lint, format, types, unit tests with coverage, build
npx playwright test                   # e2e + axe on the production build
npm run ci:local                      # every CI job, including gitleaks in Docker
npx tsx scripts/eval-samples.mts      # field accuracy with real models (dev server running)
```
