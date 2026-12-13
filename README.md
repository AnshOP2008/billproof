# BillProof

[![CI](https://github.com/AnshOP2008/billproof/actions/workflows/ci.yml/badge.svg)](https://github.com/AnshOP2008/billproof/actions/workflows/ci.yml)
[![CodeQL](https://github.com/AnshOP2008/billproof/actions/workflows/codeql.yml/badge.svg)](https://github.com/AnshOP2008/billproof/actions/workflows/codeql.yml)

Turn a pile of receipts — photos, PDFs and screenshots, in any language and currency — into a
checked expense report that adds up. The AI reads; code verifies every number.

**[Open the live app](https://bill-proof.vercel.app)** (no sign-up; press "Load sample trip") ·
**Demo video:** link added on submission day ·
**[Repo](https://github.com/AnshOP2008/billproof)** · Track: AI for work

Built for a team trip across four countries, with receipts in Hindi, German and Japanese,
paid in rupees, euros, yen and dollars. By hand that is an evening of typing, looking up old
exchange rates and arguing over who owes whom; here it is one drop, a few confirmations and a
download. This README is updated in the same commit as the code and describes only what exists.

## The problem, and who it is for

**The problem.** After a work trip, someone has to turn a bag of crumpled bills, PDF invoices and
payment screenshots into an expense report. Each receipt is typed by hand, in whatever language
it was printed in; each foreign amount needs the exchange rate _for that day_; blurry, cut-off,
wrong and duplicate receipts slip through; and the finance team then sends the report back.
It takes an evening, and the mistakes cost real money in both directions.

**Who it is for.**

- **People who travel for work** (sales, consultants, field staff) and file the claim.
- **Small teams, clubs and student groups** who share a trip and must split it fairly.
- **Freelancers** who bill clients for expenses and need a clean PDF, CSV or Excel file.
- **Finance and approvers** on the other side, who get a report where every number is checked,
  every problem is named, and policy breaks are already flagged.

**What it does.** Drop in photos, PDFs or screenshots, in any language and currency. An AI model
reads each one into fields; code then checks the arithmetic against the printed total,
cross-checks the photo with OCR, converts each amount at the ECB rate for its own date, and flags
blurry, missing, mismatched and duplicate receipts instead of guessing. Every field shows how sure
the app is; you confirm or correct it, and the totals, charts and downloads (CSV, Excel, PDF,
QuickBooks/Xero) update at once. You can ask questions about your spending in English or Hindi,
by text or voice, and read the whole screen in English or हिन्दी.

**How it uses AI** (details in [How the AI is used](#how-the-ai-is-used-and-what-happens-when-it-is-wrong)):

1. **Reading receipts:** a vision model fills a strict schema (merchant, date, total, tax,
   currency, line items, category), with a chain of four providers so one outage does not stop
   the app. A second model re-reads when the first is unsure.
2. **Answering questions:** a tool-calling agent answers "how much on meals in March?" by calling
   code tools over your rows; any number it did not get from a tool is flagged.
3. **Turning a written policy into rules:** "Meals up to 1500 per person, no alcohol" becomes
   validated rules that code checks on every receipt.

The AI never has the last word on money: amounts are parsed, added up and converted in code
with exact decimals, and nothing below "Sure" is counted until a person confirms it.

## What it looks like

Screenshots of the live app with the sample trip loaded (11 receipts, report currency INR).

| Every field with how sure it is, the photo, the agent's steps and the totals                                                                                                     | A total that does not match its lines is flagged, not counted                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Review screen: the Bengaluru cab receipt with each field marked Sure, its GSTIN check digit verified, and the report total of 43528.11 INR](docs/screenshots/review-light.png) | ![The New York taxi receipt flagged: items add up to 47.94 but the total says 52.94, so the total is Unsure and left out](docs/screenshots/flagged-light.png) |
| **The same screen in Hindi, with the same numbers**                                                                                                                              | **On a phone, in dark mode: a blurry photo is never sent to the AI**                                                                                          |
| ![The review screen in Hindi: headings, buttons and labels in Devanagari, amounts unchanged](docs/screenshots/review-hindi.png)                                                  | ![Phone view in dark mode: the blurry pharmacy receipt marked too blurry to read, nothing guessed](docs/screenshots/phone-dark.png)                           |

## For evaluators

> **Judging the code? Three files show all the work without reading every line:**
>
> - [`docs/FEATURES.md`](docs/FEATURES.md): every feature (must-haves, bonuses, report
>   finishing, safety), each with the code that does it and the test that proves it.
> - [`docs/ENGINEERING_LOG.md`](docs/ENGINEERING_LOG.md): 26 real bugs, how each was found, the
>   cause, the fix and the test that now guards it.
> - [`docs/ENGINEERING_STORY.md`](docs/ENGINEERING_STORY.md): the decisions, the hard parts, how
>   it is tested and how the work was done.

- **Live app:** https://bill-proof.vercel.app · **Repo:** https://github.com/AnshOP2008/billproof.
  No sign-up: press **Load sample trip** to load
  11 receipts from a trip to Bengaluru, Delhi, Berlin, Tokyo and New York, or press
  **Take the tour** for a guided walk through every part of the screen.
- **Sample receipts to upload yourself:**
  [download all 11 as one zip](https://bill-proof.vercel.app/samples/billproof-sample-receipts.zip)
  (also linked under the upload button), or open them one by one in
  [`public/samples`](public/samples). All are synthetic, made for testing.

  | File                                                                              | What it tests                                       | Judge test |
  | --------------------------------------------------------------------------------- | --------------------------------------------------- | ---------- |
  | [`01-cab-bengaluru-inr.jpg`](public/samples/01-cab-bengaluru-inr.jpg)             | Indian rupees, GST, DD/MM date                      | 1          |
  | [`02-dhaba-delhi-hindi.jpg`](public/samples/02-dhaba-delhi-hindi.jpg)             | Hindi, Devanagari script                            | 1          |
  | [`03-gasthaus-berlin-eur.jpg`](public/samples/03-gasthaus-berlin-eur.jpg)         | German, euros with decimal commas, beer on the bill | 1          |
  | [`04-hotel-berlin-eur.jpg`](public/samples/04-hotel-berlin-eur.jpg)               | German hotel invoice, two VAT rates                 | 1          |
  | [`05-ramen-tokyo-jpy.jpg`](public/samples/05-ramen-tokyo-jpy.jpg)                 | Japanese, yen has no decimals                       | 1          |
  | [`06-konbini-tokyo-jpy.jpg`](public/samples/06-konbini-tokyo-jpy.jpg)             | Japanese convenience store, reduced tax rate        | 1          |
  | [`07-coffee-nyc-usd.jpg`](public/samples/07-coffee-nyc-usd.jpg)                   | US dollars, sales tax and a tip                     | 1          |
  | [`08-taxi-nyc-total-mismatch.jpg`](public/samples/08-taxi-nyc-total-mismatch.jpg) | Printed total 5.00 more than its lines              | 2          |
  | [`09-pharmacy-blurry.jpg`](public/samples/09-pharmacy-blurry.jpg)                 | Too blurry: flagged, never guessed                  | 2          |
  | [`10-dinner-cropped.jpg`](public/samples/10-dinner-cropped.jpg)                   | Cut off above the total: "Total missing"            | 2          |
  | [`11-gasthaus-photo-again.jpg`](public/samples/11-gasthaus-photo-again.jpg)       | A second, tilted photo of 03: "Possible duplicate"  | 3          |

- **Newest, worth a minute each:** download **Excel** and click the total cell (a live SUMIFS
  formula); under the question box choose **हिन्दी** and press **Ask by voice** (Chrome or Edge),
  or type a question in Hindi, and the answer comes back in Hindi with its receipts linked;
  point at any field on a receipt card and the photo outlines where it was printed; remove a
  receipt and press **Undo**; on a receipt card open **Check with a second model**, type a note
  and compare both readings; untick the agent log under the downloads for a shorter PDF; under Past reports press **Start a new report** and add receipts
  again to see each category **compared with** the last report; the Bengaluru cab card shows its
  **GSTIN with the check digit verified** (the Delhi dhaba shows GST but no GSTIN, so it gets a
  note: a GST reclaim needs one), and the totals show the **GST input credit** you can claim; switch **Theme** (top right) between System, Light and Dark; choose **भाषा / Language → हिन्दी**
  (top right) and the whole screen, receipt cards, totals, downloads and panels, reads in Hindi,
  with the same amounts, and stays in Hindi after a reload.
- **Your receipts stay in your browser** (IndexedDB). Each image goes to an AI model only to be
  read; there is no account and no server database of receipts. (Photos sent through the
  optional Telegram bot pass through Telegram; the server only queues their file ids until the
  paired browser collects them. An emailed receipt's attachment waits in Redis, given to the paired
  browser once and then deleted, and expires after 7 days if never collected.)

### The six judge tests

| #   | Try this                                                                            | What you should see                                                                                                                                                                                         | Automated test                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Load sample trip (Hindi, German, Japanese, rupees, euros, yen, dollars)             | Every receipt read and converted to the report currency at the rate for its own date                                                                                                                        | [`docs/EVAL.md`](docs/EVAL.md) (real models), [`normalise.test.ts`](src/lib/extract/normalise.test.ts)                                                                    |
| 2   | `09-pharmacy-blurry.jpg`, `10-dinner-cropped.jpg`, `08-taxi-nyc-total-mismatch.jpg` | Blurry: never sent to a model, "retake the photo". Cropped: "Total missing". Mismatch: "Items add up to 47.94 but the total says 52.94". None is counted until fixed                                        | [`quality.test.ts`](src/lib/image/quality.test.ts), [`build-report.test.ts`](src/lib/pipeline/build-report.test.ts), e2e [`judge-flags.spec.ts`](e2e/judge-flags.spec.ts) |
| 3   | `11-gasthaus-photo-again.jpg` (a second photo of receipt 03)                        | "Possible duplicate", left out of the total until you choose; "keep both" puts it back                                                                                                                      | [`duplicates.test.ts`](src/lib/receipt/duplicates.test.ts), e2e [`journey.spec.ts`](e2e/journey.spec.ts)                                                                  |
| 4   | Change any total, date, currency or category                                        | The card, the totals, the charts and the exports update at once; the field is marked "Corrected by you"                                                                                                     | [`build-report.test.ts`](src/lib/pipeline/build-report.test.ts), [`report.test.ts`](src/lib/report/report.test.ts), e2e [`journey.spec.ts`](e2e/journey.spec.ts)          |
| 5   | Ask "What did I spend on meals?" or "How much did we spend on travel in March?"     | An answer built from tool calls over your rows, with chips linking to each receipt used, and a warning on any number the tools did not produce; a category with no receipts names what related ones came to | [`handle-ask.test.ts`](src/lib/ask/handle-ask.test.ts), e2e [`ask-and-keyboard.spec.ts`](e2e/ask-and-keyboard.spec.ts)                                                    |
| 6   | Download CSV and PDF                                                                | Every row, category subtotal and the grand total match the screen to the paisa/cent; policy flags are listed in both; the PDF ends with a reconciliation line                                               | [`summary.test.ts`](src/lib/report/summary.test.ts), [`report.test.ts`](src/lib/report/report.test.ts), e2e [`journey.spec.ts`](e2e/journey.spec.ts)                      |

### How we meet the brief

| Must-have                                               | Where                                                                                                                                                          | Proof                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Photos, PDFs, screenshots, many at once              | [`features/intake`](src/features/intake), [`drop-zone.tsx`](src/features/review/drop-zone.tsx)                                                                 | every e2e spec uploads through the real file input; a two-page PDF invoice in [`pdf-invoice.spec.ts`](e2e/pdf-invoice.spec.ts)                                                                                                                                                                                                                                                                                                                                       |
| 2. Structured extraction in any language and currency   | [`lib/extract`](src/lib/extract), [`server/ai/readers.ts`](src/server/ai/readers.ts)                                                                           | [`normalise.test.ts`](src/lib/extract/normalise.test.ts), [`EVAL.md`](docs/EVAL.md)                                                                                                                                                                                                                                                                                                                                                                                  |
| 3. Convert at each receipt's own date                   | [`lib/fx`](src/lib/fx), [`build-report.ts`](src/lib/pipeline/build-report.ts)                                                                                  | [`frankfurter.test.ts`](src/lib/fx/frankfurter.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                              |
| 4. Flag unreadable, missing, mismatched and duplicates  | [`issues.ts`](src/lib/pipeline/issues.ts), [`duplicates.ts`](src/lib/receipt/duplicates.ts)                                                                    | [`judge-flags.spec.ts`](e2e/judge-flags.spec.ts), [`journey.spec.ts`](e2e/journey.spec.ts)                                                                                                                                                                                                                                                                                                                                                                           |
| 5. Confidence per field; review and correct             | [`confidence.ts`](src/lib/receipt/confidence.ts), [`field-row.tsx`](src/features/review/field-row.tsx)                                                         | [`confidence.test.ts`](src/lib/receipt/confidence.test.ts), [`journey.spec.ts`](e2e/journey.spec.ts)                                                                                                                                                                                                                                                                                                                                                                 |
| 6. Ask questions of the report                          | [`lib/ask`](src/lib/ask), [`server/ai/ask-agents.ts`](src/server/ai/ask-agents.ts)                                                                             | [`handle-ask.test.ts`](src/lib/ask/handle-ask.test.ts), [`ask-and-keyboard.spec.ts`](e2e/ask-and-keyboard.spec.ts)                                                                                                                                                                                                                                                                                                                                                   |
| 7. Export CSV and PDF that add up                       | [`lib/report`](src/lib/report), [`features/export`](src/features/export)                                                                                       | [`summary.test.ts`](src/lib/report/summary.test.ts); the Excel file too, its SUMIFS total checked against its own rows in [`xlsx.test.ts`](src/lib/report/xlsx.test.ts) (property)                                                                                                                                                                                                                                                                                   |
| Bonuses: charts, split costs, policies, Telegram, email | [`spend-charts.tsx`](src/features/review/spend-charts.tsx), [`lib/settle`](src/lib/settle), [`lib/policy`](src/lib/policy), [`lib/telegram`](src/lib/telegram) | [`settle-up.test.ts`](src/lib/settle/settle-up.test.ts) (oracle), [`evaluate.test.ts`](src/lib/policy/evaluate.test.ts), [`telegram.test.ts`](src/lib/telegram/telegram.test.ts), [`result.test.ts`](src/lib/telegram/result.test.ts), [`telegram.spec.ts`](e2e/telegram.spec.ts) (Telegram and email), [`inbound.test.ts`](src/lib/email/inbound.test.ts), [`handle-inbound.test.ts`](src/lib/email/handle-inbound.test.ts), [`policy.spec.ts`](e2e/policy.spec.ts) |

The full requirement → test table, with counts and coverage, is in
[`docs/TEST_REPORT.md`](docs/TEST_REPORT.md).

### Evidence per judging criterion

| Criterion   | Where to look                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| It works    | One click: **Load sample trip**. The six judge tests above, automated in [`e2e/`](e2e) on a production build; field accuracy 50/50 with real models in [`EVAL.md`](docs/EVAL.md); a provider outage falls through four models, then to typing by hand                                                                                                                                                                                                                             |
| Use of AI   | Schema-constrained vision reading with a [four-provider chain](src/lib/extract/fallback.ts); [confidence computed from evidence](src/lib/receipt/confidence.ts) with a second read by a different model, and a [second opinion on request](src/lib/pipeline/second-opinion.ts) with the person's note; a [tool-calling Q&A agent](src/lib/ask/tools.ts); policies turned into [validated rules](src/lib/policy/rules.ts)                                                          |
| Engineering | 417 unit and property tests at 99.1 % coverage, a settle-up oracle, 69 e2e runs with axe (light, dark and Hindi), a [live smoke script](scripts/verify-live.mjs), Lighthouse 100 in all four categories on desktop (mobile: 100 in three, performance 95–100 over five runs), [CI](.github/workflows/ci.yml) (lint, types, tests, build, audit, gitleaks, e2e), [CodeQL](.github/workflows/codeql.yml), Dependabot, [ADRs](docs/adr/), [engineering log](docs/ENGINEERING_LOG.md) |
| Usefulness  | Any language and currency, rates for each receipt's own date, a ready-to-file checklist, report details and a budget, tax per currency for reclaims, GST input credit per seller GSTIN, works offline once opened, split costs with fewest payments, spending policies in plain words, receipts from Telegram, email or the phone camera, a PDF with every receipt image; no sign-up, receipts stay in the browser and details and policy are remembered for next month           |
| Demo        | [`docs/DEMO.md`](docs/DEMO.md): three minutes, the six judge tests in order, all on the sample trip                                                                                                                                                                                                                                                                                                                                                                               |

### Why someone comes back next month

Expense reports repeat: every trip, every month, every event. BillProof gets faster the second
time, without an account:

- **It learns your fixes:** file a merchant under a category once and its next receipt is filed
  the same way, marked as remembered ([`memory.ts`](src/lib/receipt/memory.ts)).
- **Your setup stays:** name, client, purpose, budget and spending policy are saved in the browser
  and apply to the next report.
- **Past reports stay:** start a new report and the finished one is kept under Past reports, to
  reopen, download again or delete ([`archive.ts`](src/lib/history/archive.ts)), and the next
  report shows each category against it, e.g. "Meals up 20%"
  ([`compare.ts`](src/lib/report/compare.ts)).
- **Receipts arrive as you spend:** pair once (7 days) and photos sent to the Telegram bot, or
  forwarded by email to the address the panel shows, are waiting when you open the app; the bot
  replies with what was counted.
- **Nothing is retyped:** a receipt read once is cached by its fingerprint for 30 days, and a
  backup file moves everything to another browser or phone.

### How a receipt becomes a report line

1. **In the browser:** PDFs are split into pages (pages of one invoice whose total is only on
   the last page are joined back into one receipt once read); every image is compressed, hashed (SHA-256 and a
   perceptual hash) and checked for blur, contrast and size. Unreadable photos stop here.
2. **First read:** a vision model returns every field with how clearly it could see it, as
   structured output checked by a zod schema. Providers fall back in order (Gemini, Qwen on Groq,
   Qwen on Cloudflare, Gemma on OpenRouter) on errors, timeouts or rate limits.
3. **Verification, in code:** line items + tax + tip − discount must equal the total; an OCR pass in
   the browser (Tesseract) must find the same numbers and currency marks; the date must fit the
   digits printed on the receipt, read in the currency's usual day/month order (a date that
   contradicts them is held back); low-confidence receipts get a second read
   from a different model. Each field gets a level (Sure, Check, Unsure) with the reasons shown.
4. **Report, in code:** exact decimal arithmetic, currency conversion at the receipt date's rate,
   duplicate detection, and nothing uncertain counted until a person confirms it.

While it works, the **Agent activity** timeline shows the step running now ("Now: AI read ·
05-ramen-tokyo-jpy.jpg") and every finished step with its time and finding (which model read
it, what the cross-check found, which rate was used), each linked to its receipt card. It is
built only from the step logs stored on each receipt, so it shows what the agent really did.
If the agent stops on a receipt (a photo too blurry to read), its remaining steps show as
skipped, never as waiting.

Bonuses: spend charts, split costs with the fewest settle-up payments, a spending policy written in
plain words and turned into checked rules, and receipts sent **by Telegram bot or by email** instead of uploading (pair once with a code; Telegram checked end to end on 12 Dec 2026). Once the receipt is read, the bot replies with what was counted, or what needs a look and why. For email, forward a receipt from Gmail or any mail app to `box+CODE@cloudmailin.net`, shown in the panel: no Google sign-in and no mailbox access, just an inbound address. The route checks a secret in constant time, keeps only photos and PDFs, and an unknown code or an email with nothing attached bounces back to the sender with the reason ([`lib/email`](src/lib/email)).

### Finishing the report, not just reading receipts

- **Ready to file?** A checklist of everything still to chase (photos to retake, fields to
  confirm, duplicates, policy breaks, audit notes, missing details), each line linked to its receipt.
- **Report details and budget:** who it is from and for (a client, a club, a team), the purpose,
  the trip dates and an optional budget; the totals show how much is left, and the PDF prints it all.
- **Audit notes** an approver would raise: two receipts from the same merchant on the same day
  (a purchase split to dodge a limit), receipts dated outside the trip, and receipts more than 60
  days older than the report's last day (a common claim deadline), and a tax amount far from
  every standard VAT/GST rate for the currency (often the subtotal misread as tax), and an image
  whose own metadata says it was generated or edited by AI, or saved by a photo editor (read from
  the original file before it is re-encoded). They never change totals.
- **Tax per currency** (VAT, GST, PDV, PPN) over the counted receipts, for reclaiming it.
- **GST input credit (Indian bills):** the totals panel and the PDF add up the GST you can claim,
  per seller GSTIN whose check digit is right, and list each bill whose GST cannot be claimed
  (no GSTIN on the photo, or one that fails its check) with the reason. A property test checks
  that claimable plus not claimable is always all the GST.
- **A PDF you can send:** details, every table, the reconciliation line, and an image of every
  receipt at the end. Hindi, Japanese, Cyrillic and Thai names are drawn by the browser's own
  fonts, so nothing is replaced by a placeholder.
- **The agent's step log in the PDF, your choice:** a tick box under the downloads adds a table
  of how the agent handled each receipt (which model read it, what the OCR and arithmetic checks
  found, which rate was used). Untick it for a shorter PDF; the PDF is built in the browser, so
  either way it makes no request (an e2e test counts the requests).
- **Take the tour:** a welcome and 23 more stops, each highlighting one part of the screen, saying
  what it is for and what every button there does. Collapsed panels open while they are shown,
  the arrow keys move between stops, parts not on screen yet are skipped, and it can load the
  sample trip for you.
- **Take a photo** on phones opens the camera straight away, and the app installs to the home screen.
- **Lost a receipt?** Add the expense by hand: it is checked like a correction, counted, and marked
  "No receipt" on the card, in the checklist, the audit notes and both exports. Duplicate detection
  still runs, so declaring a receipt that was also uploaded is caught.
- **Your bank charged a different amount?** Type the amount from your statement and it replaces
  the converted amount for that receipt; the row says what the ECB rate would have given, and
  the rate shown becomes charged ÷ total. It also converts a currency the ECB does not publish.
- **Check against your card statement:** load the bank's CSV export and each charge is paired
  with a receipt of the same amount (within a 3 % bank margin when converted) dated up to a week
  earlier. Charges with no receipt are listed, each with one click to add it as declared;
  receipts not on the card are listed too. Columns are found by name (English, German, Spanish,
  French), and the matching is the largest possible, checked against brute force in tests.
- **For accounting software:** the counted expenses as a QuickBooks (Date, Description, Amount)
  or Xero (Date, Amount, Payee, Description, Reference) import file, money out as negative plain
  numbers, in the date order the company uses; a property test checks it sums to the report total.
- **Who was there?** Meal and entertainment receipts take the attendees, with company for guests;
  the card shows the cost per person, per-person policy limits divide by that count, and the CSV
  lists the names.
- **Limits per night and per day:** a policy such as "hotels up to 12000 a night" divides each
  lodging bill by the nights printed on it ("2 Nächte", "3 nights", "2 nuits", "2泊"), counted in
  code (a bill that names no nights is checked as one night and says so); "meals up to 3000 a
  day" adds up every counted meal on the same date and flags each receipt of a day that goes over.
- **Drove for work?** A mileage entry takes the route, distance and rate per km or mile; the
  total is distance × rate, worked out in code, and the row says so.
- **Paid a daily allowance?** A per diem entry takes the city, the first and last day and the
  rate per day; the days (both ends counted) and the total are worked out in code and filed under
  Meals. A meal receipt dated on one of those days is flagged, since the allowance already pays
  for it.
- **Billing a client?** Mark a receipt "Bill to" a client or project; the totals panel adds up
  what to invoice each client, from counted receipts only, and the CSV, Excel file and PDF carry
  it.
- **Ready to sign:** the PDF ends with a short declaration and lines for the claimant and the
  approver to sign and date, as paper expense reports do.
- **Got a cash advance?** Type it in Report details; the totals panel and the PDF say "The
  company owes you X" or "You return Y to the company", worked out in exact decimals.
- **A summary for the approver:** ask "Summarise this report for my manager"; if every number in
  the answer came from the report's tools, one click puts it at the top of the PDF, marked as
  written by AI. It is dropped automatically if any receipt or total changes afterwards.
- **Not sure about a reading? Ask a second model.** On any receipt card, "Check with a second
  model" has a different model read the photo again, with an optional note from you ("the total
  is the bottom line, in yen"). Both readings are shown field by field with "✓ Both agree" or a
  "Use 28.3" button; nothing changes until you pick, and a picked value is saved as your own
  correction. The note only tells the model where to look: it is capped, cleaned and framed so
  the model still reports only what is printed, and the answer goes through the same checks.
- **Works offline once opened:** a small service worker keeps the app's files, and receipts and
  rates are already on the device, so on a plane the report opens, can be corrected and exports
  to PDF, CSV and Excel. A notice says new receipts are read when you are back online.
- **One trip at a time:** "Start a new report" sets the current report aside under Past reports,
  to reopen, download again or delete later. The next report then shows each category against
  the last one, e.g. "Meals up 20%", rebuilt from the saved receipts by the same code.
- **Excel workbook:** every receipt, totals by category and a "To check" sheet. The totals are
  SUMIFS formulas over the receipt rows, stored with the value our code computed, so the file
  adds up inside Excel too; text is always stored as text, so no cell can run as a formula.
- **Ask by voice, in English or Hindi:** the microphone button uses the browser's own
  speech-to-text (no AI provider and no quota; Chrome sends the audio to Google's speech
  service, as the page says). It is hidden where the browser has none, such as Firefox. A
  question in Hindi, typed or spoken, is answered in Hindi with the same receipt links, and its
  amounts go through the same number check, Devanagari digits included.
- **It learns from your corrections:** set a merchant's category once and its next receipts get it,
  labelled "Remembered from your earlier correction for this merchant".
- **Backup and restore:** save the whole report (receipts, images, rates, settings) to one file and
  restore it in any browser; every restored record is checked by a schema, and nothing here is
  overwritten.

### How the AI is used, and what happens when it is wrong

| AI job                                  | Model (fallbacks)                                                 | What code checks                                                                                                                                                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read a receipt into fields              | Gemini 3.1 Flash-Lite (Qwen 3.8 on Groq, on Cloudflare; Gemma 4)  | zod schema; amounts parsed in code; arithmetic; OCR cross-check (total, tax, date, merchant and currency marks); date checked against the printed digits (day/month order by currency); second read by a different model if unsure |
| Second opinion, on request              | A different model from the chain, with the person's optional note | Same schema and checks; the note is capped, cleaned and framed as where to look, not a value; both readings shown side by side; nothing changes until the person picks a value                                                     |
| Answer a question about the report      | GPT-OSS 120B on Groq (Gemini)                                     | Maths runs in code tools; any number no tool returned is flagged; receipt links must be real ids                                                                                                                                   |
| Turn a policy in plain words into rules | Gemini (Groq)                                                     | Rules must fit a zod schema; code evaluates them; rules that fail are named, not dropped silently                                                                                                                                  |
| Turn a spoken question into text        | No model of ours: the browser's own speech recognition            | The words heard are shown, then asked like a typed question; a Hindi answer's amounts, Devanagari digits included, go through the same number check                                                                                |

On ten **real public receipt photos** (dim, crumpled, handwritten; Nepal, Croatia, Poland,
Indonesia, Ukraine, India, Germany, the US and Thailand) the app counted 8 with the right
amounts, rates and dates, and held the 2 that print no date for a person instead of inventing one.
On the sample trip both reads got **50 of 50 fields** right after one prompt fix; before it, the
second model filed taxis under travel and once **invented a total** for a cropped receipt. That
invented total never reached the report: a second read only changes confidence, and nothing
below "Sure" is counted until a person confirms it. A **stress set** of ten harder receipts (split
GST with a round-off, Japanese 8 %/10 % tax, tip and coupon, an online-order screenshot, Chinese,
Arabic, a faded tilted photo, a handwritten fare, a two-page PDF invoice) scored **49 of 50** on the
first read, and uploading it found and fixed three real defects. Method, misses and limits:
[`docs/EVAL.md`](docs/EVAL.md). When every provider fails, the receipt says why and its fields
can be typed by hand; the rest of the report keeps working.

### Decisions the brief left open

- **Duplicate:** the same file; or a similar photo with the same amount; or the same merchant, a date
  within one day and an amount within 1 %. Duplicates are held out, never deleted.
- **Blurry:** variance of the Laplacian below 30 (calibrated on real photos, see EVAL), or contrast below 20, or a side under 200 px.
- **Limits:** 50 files per drop, 25 MB per file, 10 pages per PDF, 500 receipts per question.

### Known limitations

- The eval covers 30 receipts (20 rendered, 10 real photos); a larger set would find more misses,
  most likely in which printed name counts as the merchant.
- In the PDF, non-Latin names are drawn as images, so they cannot be selected or searched there;
  the CSV keeps the exact text. A currency the ECB does not publish is converted only from an amount typed from a bank statement.
- The AI-image check reads only what the file says about itself. Metadata is easy to strip, so a
  clean file proves nothing; it catches careless fakes and honest edits, not a determined forger.
- The tax number check proves a GSTIN or German VAT number is well formed, not that it is
  registered (that needs the government lookup), and other EU VAT formats are not checked yet.
  OCR can misread one character, so a failed check asks the person to compare with the photo.
- HEIC photos work only where the browser can decode them; otherwise the app asks for JPG.
- A report lives in one browser until you save a backup file; there is no account or cloud sync by design.
- Email receipts use CloudMailin's free plan: at most 512 KB per email, so a full-size phone photo
  should go by Telegram or upload instead; screenshots, PDF bills and smaller photos fit.
- Offline, saved receipts and reports work, but a new receipt waits for the connection: the AI runs on the server, so its keys never reach the browser.
- Free model tiers have small rate limits; a busy minute falls through the chain to slower models.
- Voice questions need a browser with speech recognition (Chrome, Edge, Safari); Firefox has none,
  so the button is hidden there. Chrome sends the audio to Google's speech service to do it.
- In Hindi, the screen's own words are translated, but text made by the checks (problem
  descriptions, audit notes, readiness items, policy rule descriptions), the guided tour, the AI's
  readings, and the PDF, CSV and Excel files stay in English. Amounts, dates and currency codes are
  shown the same in both languages.
- The Excel file stores each total with its formula; Excel recalculates on opening, and a cell
  edited there changes the totals in that file only, not in the app.

## Documentation

[Features](docs/FEATURES.md) · [Engineering story](docs/ENGINEERING_STORY.md) · [Code walkthrough](docs/CODE_WALKTHROUGH.md) ·
[Architecture](docs/ARCHITECTURE.md) · [Decisions (ADRs)](docs/adr/) ·
[Test report](docs/TEST_REPORT.md) · [Eval](docs/EVAL.md) · [Engineering log](docs/ENGINEERING_LOG.md) ·
[Security](SECURITY.md) · [Accessibility](docs/ACCESSIBILITY.md) · [Performance](docs/PERFORMANCE.md) · [Demo script](docs/DEMO.md)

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

Needs Node.js 22 or newer.

```bash
npm ci
cp .env.example .env.local   # fill in the keys
npm run dev                  # http://localhost:3000
```

One AI key is enough to read receipts: `GOOGLE_GENERATIVE_AI_API_KEY` (free from Google AI
Studio) or `GROQ_API_KEY`; the others add fallbacks. Upstash keys add rate limits and the
Telegram and email hand-off, and are optional locally. Without any key the app still opens, and fields can
be typed by hand.

`npm run check` runs everything CI runs: lint, format check, type check, unit tests with
coverage, and the production build. `npm run e2e` runs the Playwright suite against a
production build (`npm run build` first).

## Tech stack

- **App:** Next.js (App Router), React, TypeScript, Tailwind CSS, Dexie (IndexedDB), zod,
  decimal.js, jsPDF with jspdf-autotable, pdf.js, Tesseract.js (English, German and Japanese
  data, self-hosted), fflate (zips the Excel file, written as plain XML by our code), and the
  browser's Web Speech API for voice questions.
- **AI:** Vercel AI SDK; Gemini 3.1 Flash-Lite (Google AI Studio), Qwen 3.8 and GPT-OSS 120B
  (Groq), Qwen 3.8 (Cloudflare Workers AI), Gemma 4 (OpenRouter).
- **Test data:** the sample trip (rendered by our script) and ten freely licensed receipt
  photos from Wikimedia Commons, used for testing only and not stored here.
- **Services:** Frankfurter (ECB exchange rates), Upstash Redis (cache, rate limits, Telegram
  pairing), Telegram Bot API, CloudMailin (inbound email), Vercel.
- **Quality:** Vitest, fast-check, Playwright, axe-core, ESLint (typescript-eslint, SonarJS,
  jsx-a11y), Prettier, CodeQL, gitleaks, Dependabot.
- **AI coding assistant:** Claude Code wrote most of the code, tests and docs from the brief
  and the decisions recorded in this repo. Every change went through the same checks before it
  was committed (types, lint at zero warnings, unit and e2e tests, the pre-commit hook), and
  features were checked on the live app with real models.

## Licence

[MIT](LICENSE)
