# Engineering story

A guide for anyone judging the code (for a ten-minute route through the files, see
[`CODE_WALKTHROUGH.md`](CODE_WALKTHROUGH.md)): what problem BillProof solves, the decisions behind it, the
hard parts and how they were solved, and every real bug found along the way with its fix. Each
claim links to the code or test that backs it. Numbers come from commands you can run (see
[Check it yourself](#check-it-yourself)).

## 1. The problem, and the rule that shaped everything

The brief: a pile of receipts in any language and currency becomes an expense report that adds
up. The risk is not a slow reading but a **wrong number that looks right**. Vision models read
receipts well, but in our own eval a second model "found" a total of 80.00 on a receipt cut off
above the total ([`EVAL.md`](EVAL.md)). One invented number makes the whole report untrustworthy.

So the first decision, before any code, was **the AI reads; code verifies and counts**
([ADR 0001](adr/0001-ai-reads-code-verifies.md)):

- Models return the **printed text** of each amount and how legible it was, never a computed
  number. Code parses it with exact decimals ([`money.ts`](../src/lib/money/money.ts),
  [ADR 0004](adr/0004-exact-decimal-money.md)).
- Confidence is **computed in code from evidence** (legibility, line items adding up, an OCR
  cross-check, agreement with a second model), not taken from the model
  ([`confidence.ts`](../src/lib/receipt/confidence.ts)).
- Nothing below "Sure" is counted until a person confirms or corrects it
  ([`build-report.ts`](../src/lib/pipeline/build-report.ts)).
- The Q&A agent may only state numbers a code tool returned; any other number is shown with a
  warning ([`answer.ts`](../src/lib/ask/answer.ts)).

Every later feature was checked against this rule. Mileage totals are distance × rate worked out
in code ([`mileage.ts`](../src/lib/pipeline/mileage.ts)); a bank statement amount replaces the
converted amount but the row still shows what the ECB rate would give
([`charged.ts`](../src/lib/pipeline/charged.ts)); an AI summary reaches the PDF only if every
number in it was verified, and is dropped if the report changes
([`ai-summary.ts`](../src/lib/report/ai-summary.ts)).

## 2. Other decisions, and why

| Decision                                                                                        | Why                                                                                                                       | Record                                                                                                |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Receipts stay in the browser (IndexedDB)                                                        | No account, no server database of personal receipts to protect or leak                                                    | [ADR 0002](adr/0002-receipts-stay-in-the-browser.md)                                                  |
| Four free AI providers in a chain                                                               | One provider's outage or quota must not stop a report; each reply is validated against one schema                         | [ADR 0003](adr/0003-free-provider-fallback-chain.md), [`fallback.ts`](../src/lib/extract/fallback.ts) |
| Exact decimals for all money                                                                    | Floating point turns 0.1 + 0.2 into 0.30000000000000004; reports must reconcile to the cent                               | [ADR 0004](adr/0004-exact-decimal-money.md)                                                           |
| Non-Latin text (Hindi, Japanese, Thai…) drawn into the PDF with the system font, as images      | The PDF library's fonts cover Latin-1 only; embedding fonts costs megabytes per script and cannot shape Devanagari        | [ADR 0005](adr/0005-non-latin-text-in-the-pdf.md)                                                     |
| Receipts by email through an inbound address (CloudMailin), paired by a code after "+"          | Gmail access needs Google's restricted scope: an unverified-app warning and weeks of review; the address needs no sign-in | [ADR 0006](adr/0006-receipts-by-email-without-mailbox-access.md)                                      |
| A second model's reading is only ever offered, side by side; the person picks                   | A second model can be wrong too; the person's note is framed as where to look, never a value                              | [`second-opinion.ts`](../src/lib/pipeline/second-opinion.ts), [`hint.ts`](../src/lib/extract/hint.ts) |
| Offline by a small service worker: pages network first, hashed files cache first, `/api/` never | Receipts are reviewed on planes; a stale page must never hide a new version                                               | [`public/sw.js`](../public/sw.js)                                                                     |
| Rates for each receipt's own date, from the ECB                                                 | An expense is reimbursed at the rate of the day it was paid                                                               | [`frankfurter.ts`](../src/lib/fx/frankfurter.ts)                                                      |
| Pure logic in `src/lib`, browser and storage in `src/features`                                  | The rules that decide money are plain functions, tested without a browser at 99 % coverage                                | [`ARCHITECTURE.md`](ARCHITECTURE.md)                                                                  |
| Strict TypeScript, no `as` casts, complexity limits, zero lint warnings from day one            | Bugs caught by the compiler never reach a test                                                                            | [`eslint.config.mjs`](../eslint.config.mjs), [`tsconfig.json`](../tsconfig.json)                      |

## 3. The hard parts

**Reading any receipt without trusting the reader.** A receipt goes through a quality check
(sharpness by Laplacian variance, ink contrast), a schema-constrained AI read, then verification:
OCR of the same image, the line items re-added, and a second read by a different model. Each step
is logged on the receipt so the person sees what the agent did
([`pipeline`](../src/lib/pipeline), [`quality.ts`](../src/lib/image/quality.ts),
[`totals-check.ts`](../src/lib/receipt/totals-check.ts)).

**Duplicates without false alarms.** Three rules: the same file (SHA-256), the same image (a
64-bit perceptual hash), or the same merchant, date and amount. The perceptual hash alone flagged
different receipts as duplicates, because printed receipts share a layout (defect 1 below), so an
image match now also needs the same amount ([`duplicates.ts`](../src/lib/receipt/duplicates.ts),
[`dhash.ts`](../src/lib/image/dhash.ts)).

**A report that always adds up.** Every export is built from one summary, and the PDF re-adds the
counted rows independently of the totals and prints whether they reconcile
([`summary.ts`](../src/lib/report/summary.ts)). A property test generates random reports and checks
that the category and weekly totals each reconcile to the grand total
([`report.test.ts`](../src/lib/report/report.test.ts)).

**Splitting a group trip with the fewest payments.** Balances are computed in minor units
(integers), and the settle-up is checked against a brute-force oracle on small groups
([`lib/settle`](../src/lib/settle)).

**Questions answered from tool calls, not from memory.** The Q&A agent calls code tools
(list, sum and rank receipts) over the report rows; its answer links to the receipts used, and any number that
no tool returned is listed as unverified ([`lib/ask`](../src/lib/ask),
[`ask-agents.ts`](../src/server/ai/ask-agents.ts)).

**A spending policy in plain words, checked in code.** "Hotels up to 120 a night, meals up to
2200 a day, no alcohol" becomes validated rules that a person can read and remove. A limit can be
per receipt, per person (attendees named on the meal), per night (nights read from the bill's
own lines in six languages and Japanese) or per day (a category summed per date); when the count
is missing the flag says what was assumed ([`lib/policy`](../src/lib/policy),
[`nights.ts`](../src/lib/receipt/nights.ts), e2e [`policy.spec.ts`](../e2e/policy.spec.ts)).

**Checking the reader against the receipt itself.** A printed date or currency mark that
disagrees with the AI's reading lowers its confidence, so a person confirms it. Month names are
read in six languages, and a short date like "26.03.07" is also read year-first before a mismatch
is called ([`printed-date.ts`](../src/lib/receipt/printed-date.ts)).

**A multi-page PDF invoice.** Each PDF page is read as its own image. When consecutive pages from
the same seller have no total except on the last, they are joined into one receipt and read
again (defect 14) ([`continuation.ts`](../src/lib/pipeline/continuation.ts),
[`join-pages.ts`](../src/features/intake/join-pages.ts)).

## 4. Every real bug, and how it was fixed

All of these happened while building; none are hypothetical. Each has a test that now fails if
it comes back. Full detail: [`ENGINEERING_LOG.md`](ENGINEERING_LOG.md).

| #   | Bug                                                                    | How it was found                                     | Fix                                                                                  |
| --- | ---------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | Different receipts flagged as duplicates                               | Running the sample trip end to end                   | Image match also needs the same amount                                               |
| 2   | Gemini refused the extraction schema                                   | The first live call                                  | Limits are no longer sent to the model; they are enforced on the reply with zod      |
| 3   | A second model invented a total                                        | The field-accuracy eval                              | A disagreeing second read lowers confidence and asks a person; it never sets a value |
| 4   | Cabs filed under travel, coffee under "other"                          | The same eval (6 misses of 50)                       | The category rules are also in the prompt text; re-run 50 of 50                      |
| 5   | The live page broke its own Content-Security-Policy                    | Lighthouse on the first deploy                       | zod runs in jitless mode (same checks, no generated code)                            |
| 6   | A readable real photo refused as blurry                                | Ten real public receipt photos                       | Blur cut-off moved between the blurred sample and the softest real photo             |
| 7   | A Kathmandu bill did not add up and got the wrong date                 | The same real-photo run                              | The prompt says a service charge is a tip and to give the Gregorian date             |
| 8   | An answer said "comes from receipt ." with a gap                       | The live smoke test after a deploy                   | "receipt <id>" now reads "the receipt linked below"                                  |
| 9   | Panels lost their state when the first receipt arrived                 | An e2e test failing 5 times in 8 under parallel load | One component tree for both layouts; only class names change                         |
| 10  | A select's accessible name read "Category Other"                       | An e2e test could not find the field by its label    | The label sits next to its control                                                   |
| 11  | The page shifted after load on desktop                                 | Lighthouse on the live site (layout shift 0.125)     | The panel renders from the first paint, busy until its saved values load             |
| 12  | Clean PDF invoices rejected as "too faint to read"                     | Stress set of harder receipts                        | Ink spread (darkest ink vs paper) used alongside contrast                            |
| 13  | An Indian GST bill held as "total doesn't match"                       | Stress set                                           | Totals rounded to a printed cash step are accepted, and explained                    |
| 14  | A two-page invoice became two half receipts                            | Stress set                                           | Pages without a total are joined to the page that has it                             |
| 15  | Two fields both named "To"                                             | Full local CI run (e2e)                              | Mileage fields renamed "Drove from" / "Drove to"                                     |
| 16  | A ";" inside a quoted header split a card statement wrongly            | CSV round-trip property test (shrunk to one cell)    | Quoted cells are removed before counting separators                                  |
| 17  | A card charge matched the duplicate copy, not the counted receipt      | Trying the statement check on the sample trip        | A counted receipt wins a tie over a copy left out                                    |
| 18  | The date check draft would have rejected correct Japanese dates        | Reviewing the draft against real formats             | Two-digit years also read year-first; checked on 21 live reads                       |
| 19  | The currency check draft saw currencies in plain words ("ALL", "TOP")  | Reviewing the draft                                  | Codes come from an allow-list of currencies that are not words                       |
| 20  | Settled duplicates stayed on the "Ready to file?" checklist            | A judge-style pass on the live site                  | Only duplicates still awaiting a choice are listed                                   |
| 21  | "This report is empty now." stayed after receipts arrived              | The same live pass                                   | The note shows only while the report is empty                                        |
| 22  | A per-night hotel limit was checked per receipt                        | Typing a policy on the live site                     | Nights are read from the bill's own lines; limits per night and per day              |
| 23  | "Travel in March" answered 0.00 on a trip of taxis and a hotel         | Asking the brief's own question live                 | The sum tool returns the other categories' totals and receipts                       |
| 24  | The OCR word boxes for "see where it read this" were never stored      | The outline did not appear while building it         | The agent's save step carries the word boxes with its other fields                   |
| 25  | A receipt duplicating two others was listed twice on the checklist     | A duplicate-key warning in the console               | Each problem is listed once per receipt                                              |
| 26  | A Hindi answer's amounts in Devanagari digits skipped the number check | Reading the check while adding Hindi answers         | Devanagari digits become 0-9 before the check                                        |

The pattern: most bugs came from **real inputs** (real photos, a stress set of harder receipts,
the live site), not from reading code. That is why the project has an eval with real models
([`EVAL.md`](EVAL.md)) and a stress set ([`eval/stress`](../eval/stress)), not only unit tests.

## 5. How it is tested

| Layer             | What                                                                                                                                                               | Where                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Unit and property | 417 tests in 74 files; money, parsing, duplicates, settle-up, reports; fast-check properties such as "the shown rate turns the total back into the charged amount" | [`src/lib`](../src/lib), [`TEST_REPORT.md`](TEST_REPORT.md) |
| Coverage          | Statements 99.1 %, branches 94.0 %, functions 99.3 % of `src/lib`; the build fails below 90 %                                                                      | [`vitest.config.mts`](../vitest.config.mts)                 |
| End to end        | 42 tests run as 69, on the production build at phone and desktop widths, AI mocked, axe accessibility checks                                                       | [`e2e/`](../e2e)                                            |
| Real models       | 50/50 fields on the rendered set, real public photos, stress set 49/50 on first read                                                                               | [`EVAL.md`](EVAL.md)                                        |
| Live              | 25 checks against the deployed site after every deploy                                                                                                             | [`verify-live.mjs`](../scripts/verify-live.mjs)             |
| CI                | Lint, types, tests, build, audit, gitleaks, e2e; CodeQL; a pre-commit hook runs the same checks                                                                    | [`.github/workflows`](../.github/workflows)                 |

## 6. How the work was done

- **Small commits with reasons.** Each commit is one step and says what changed and why; tested
  commits are pushed one at a time. `git log` reads as the project's diary.
- **Plan, build, test, then ship.** Each feature: pure logic and its tests first, then storage,
  then the screen and an e2e test, then the full local CI, push, deploy and the live checks.
- **Docs change with the code.** README and the test report are updated in the same commit as the
  feature they describe.
- **AI assistance.** Claude Code was the coding assistant; every change went through the same
  tests and review as hand-written code.

## Check it yourself

```
npm ci
npm run check        # lint, format, types, unit tests with coverage, build
npm run build && npm run e2e   # end to end on the production build
npm run verify:live  # smoke checks against the live site
```
