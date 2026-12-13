# Code walkthrough

A ten-minute route through the code, for a live walkthrough or a first read. Follow one receipt
from the drop zone to the PDF, then look at the parts that keep the numbers honest. Why each
choice was made is in [`ENGINEERING_STORY.md`](ENGINEERING_STORY.md).

## Layout in one minute

| Folder                            | Holds                                                  | Rule                                         |
| --------------------------------- | ------------------------------------------------------ | -------------------------------------------- |
| [`src/lib`](../src/lib)           | Pure logic: parsing, money, checks, reports, settle-up | No browser, no storage; 99 % covered         |
| [`src/features`](../src/features) | Browser code: IndexedDB, the agent queue, React panels | Calls `lib`, never the other way             |
| [`src/server`](../src/server)     | AI providers, cache, rate limit                        | Only reached through the API routes          |
| [`src/app`](../src/app)           | Next.js pages and API routes                           | Thin: validate input, call `lib` or `server` |

## 1. A file arrives (about 2 minutes)

1. [`drop-zone.tsx`](../src/features/review/drop-zone.tsx) hands files to
   [`add-files.ts`](../src/features/intake/add-files.ts): PDFs are split into page images
   ([`pdf-pages.ts`](../src/features/intake/pdf-pages.ts)), images are resized, hashed (SHA-256
   and a perceptual hash) and checked for blur and contrast
   ([`quality.ts`](../src/lib/image/quality.ts)).
2. The record is saved to IndexedDB ([`db.ts`](../src/features/intake/db.ts)) and queued
   ([`queue.ts`](../src/features/intake/queue.ts)). The screen updates from the database, so a
   reload loses nothing.

## 2. The agent reads and checks it (about 3 minutes)

1. [`run-receipt.ts`](../src/features/intake/run-receipt.ts) runs the steps and logs each one on
   the record.
2. Read: [`/api/extract`](../src/app/api/extract/route.ts) →
   [`handle-extract.ts`](../src/lib/extract/handle-extract.ts) tries the providers in order
   ([`fallback.ts`](../src/lib/extract/fallback.ts),
   [`readers.ts`](../src/server/ai/readers.ts)); every reply is validated against one schema
   ([`schema.ts`](../src/lib/extract/schema.ts)). The model returns printed text, not numbers.
3. Verify: [`verify.ts`](../src/lib/pipeline/verify.ts) combines the line-item sum
   ([`totals-check.ts`](../src/lib/receipt/totals-check.ts)), the OCR match
   ([`ocr-match.ts`](../src/lib/pipeline/ocr-match.ts)) and, when needed, a second model's read.
   [`confidence.ts`](../src/lib/receipt/confidence.ts) turns that evidence into Sure / Check /
   Unreadable per field.
4. Convert: the ECB rate for the receipt's own date ([`frankfurter.ts`](../src/lib/fx/frankfurter.ts)),
   or the amount from the person's bank statement ([`charged.ts`](../src/lib/pipeline/charged.ts)).
5. Pages of one invoice are joined ([`continuation.ts`](../src/lib/pipeline/continuation.ts),
   [`join-pages.ts`](../src/features/intake/join-pages.ts)).

## 3. The report is built (about 2 minutes)

1. [`build-report.ts`](../src/lib/pipeline/build-report.ts) turns all records into rows: what is
   counted, what is held and why ([`issues.ts`](../src/lib/pipeline/issues.ts)), duplicates
   ([`duplicates.ts`](../src/lib/receipt/duplicates.ts)).
2. A person confirms or corrects a field ([`field-row.tsx`](../src/features/review/field-row.tsx),
   [`actions.ts`](../src/features/review/actions.ts)); the report rebuilds at once. Expenses with
   no photo (a lost receipt, mileage, per diem) are built in code by
   [`declared.ts`](../src/lib/pipeline/declared.ts) and
   [`per-diem.ts`](../src/lib/pipeline/per-diem.ts) and never go to a model. The live "Agent
   activity" timeline ([`activity.ts`](../src/lib/pipeline/activity.ts)) is derived from the
   same step logs, so it can only show work the records hold.
3. Policy flags ([`lib/policy`](../src/lib/policy)) and audit notes
   ([`audit.ts`](../src/lib/receipt/audit.ts)) are added on top; they never change totals.

   A **second opinion** on request ([`second-opinion.ts`](../src/lib/pipeline/second-opinion.ts))
   re-reads with another model and the person's note ([`hint.ts`](../src/lib/extract/hint.ts): capped,
   cleaned, framed as where to look) and compares field by field with the same `sameValue` the
   pipeline uses; nothing changes until the person picks. GST input credit is
   [`gst-credit.ts`](../src/lib/report/gst-credit.ts); the optional PDF step log is
   [`agent-log.ts`](../src/lib/report/agent-log.ts); offline is [`public/sw.js`](../public/sw.js).

## 4. Export and questions (about 2 minutes)

1. [`summary.ts`](../src/lib/report/summary.ts) builds one summary that the CSV
   ([`csv.ts`](../src/lib/report/csv.ts)) and the PDF ([`pdf.ts`](../src/features/export/pdf.ts))
   both use, and re-adds the counted rows to prove the total. The Excel file
   ([`xlsx.ts`](../src/lib/report/xlsx.ts) on [`xlsx-sheet.ts`](../src/lib/report/xlsx-sheet.ts))
   writes its totals as SUMIFS formulas over the same rows, stored with the computed value.
   The same summary carries the cash advance balance
   ([`details.ts`](../src/lib/report/details.ts)), the per-client amounts to bill
   ([`billable.ts`](../src/lib/report/billable.ts)) and the PDF's sign-off block
   ([`sign-off.ts`](../src/lib/report/sign-off.ts)), all worked out in exact decimals.
2. Questions: [`/api/ask`](../src/app/api/ask) → [`ask-agents.ts`](../src/server/ai/ask-agents.ts)
   gives the model three code tools; [`answer.ts`](../src/lib/ask/answer.ts) flags any number no
   tool returned. A fully checked answer can become the PDF summary
   ([`ai-summary.ts`](../src/lib/report/ai-summary.ts)). A spoken question is turned into text by
   the browser ([`voice-button.tsx`](../src/features/ask/voice-button.tsx)) and asked the same way;
   the agent answers in the question's language.

## 5. Where to look to judge quality

- A property test: [`charged.test.ts`](../src/lib/pipeline/charged.test.ts) or the settle-up
  oracle in [`settle-up.test.ts`](../src/lib/settle/settle-up.test.ts).
- An e2e test of a judge scenario: [`judge-flags.spec.ts`](../e2e/judge-flags.spec.ts).
- A bug and its fix: any entry in [`ENGINEERING_LOG.md`](ENGINEERING_LOG.md), then
  `git log --oneline` to see the commit that fixed it.
- Strictness: [`tsconfig.json`](../tsconfig.json) and [`eslint.config.mjs`](../eslint.config.mjs).
