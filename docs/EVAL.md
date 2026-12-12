# How well the reading works

## Method

`npx tsx scripts/eval-samples.mts` sends every sample-trip photo (`public/samples/`) through the
real `/api/extract` chain twice, the way the app does: a first read, then a second read that
must use a different model. Each field is normalised by the same code the app uses and scored
against `public/samples/manifest.json`, which was written by hand alongside the receipts.

- Merchant: right if the names are at least 80 % similar (Dice coefficient over character
  pairs) or the read name contains the printed one (a branch name such as "新宿西口店" added).
- Date, currency, category: exact. Total: the same number.
- A field the receipt does not show (the cropped receipt's total) is right only when the model
  returns nothing for it.
- The blurry receipt is left out: the app refuses to send it to a model at all.

The latest raw table is in [`eval-results.md`](eval-results.md).

## Results (10 receipts, 50 fields, 12 Dec 2026)

| Read   | Model                 | First run       | After the prompt fix |
| ------ | --------------------- | --------------- | -------------------- |
| First  | Gemini 3.1 Flash-Lite | 50 of 50        | 50 of 50             |
| Second | Qwen 3.8 on Groq      | 44 of 50 (88 %) | 50 of 50             |

**First run.** The second model's six misses: it filed cab and taxi rides under travel (3) and
food under "other" (2), and it **invented a total of 80.00 for the cropped receipt** (the sum of
the lines it could see). The first read correctly returned no total, and in the app the receipt
showed "Total missing: enter it by hand" and stayed out of the total; the second read never
replaces a first-read value, it only raises or lowers confidence.

**The fix.** The category rules were only in the JSON schema's description, which Qwen appears
to weigh less than the prompt. They are now written in the prompt text too
([`schema.ts`](../src/lib/extract/schema.ts) `CATEGORY_GUIDE`), with explicit cases (taxis are
never travel; coffee and convenience-store food are meals). The cache key was bumped so no old
reading was reused.

**Re-run.** All 50 second-read fields were right, including the categories and a null total for
the cropped receipt. On the first attempt of the re-run, three second reads failed because the
free tiers were exhausted (Groq and OpenRouter answered 429, Cloudflare timed out after 15 s);
running again a minute later, with the other readings served from the cache, completed them.
That is the behaviour the app relies on: a failed second read leaves the first read in place and
the field at its computed confidence.

What the app caught without any model on these samples:

- the taxi receipt whose lines add up to 47.94 but whose printed total says 52.94 (arithmetic check),
- the blurry pharmacy receipt (sharpness score 1 against a threshold of 30),
- the cropped dinner receipt (no total, so it is listed under "Not counted yet"),
- the second photo of the Berlin receipt (same merchant, date and amount: held out as a duplicate).

## Real photos (10 public receipts, 12 Dec 2026)

The samples above are rendered by our own script, so they are clean. To test real photos we took
ten public-domain or freely licensed receipt photos from Wikimedia Commons (they are not stored in
this repository): a dim Kathmandu restaurant bill printed with two calendars, two Croatian bills
in kuna, a long Polish DIY-store receipt, an Indonesian convenience-store receipt, a Ukrainian
supermarket receipt, an Indian prepaid auto-rickshaw slip with Malayalam text, a handwritten
Hamburg taxi sum, a crumpled US store receipt and a Thai food-court slip. Seven have a hand-written
answer key; the same script scores them (`npx tsx scripts/eval-samples.mts <url> <manifest> <out>`).

**In the full app, end to end** (report currency EUR): 8 of 10 receipts were counted, every one
with the right total, currency and date, converted at the rate for its own date (kuna in 2011
and 2020, rupiah, zloty, hryvnia, baht, Nepalese and Indian rupees). The other two print no
date, so the app left the date empty, said "Date missing: enter it by hand" and kept them out
of the total. The CSV and PDF reconciled, and the Cyrillic and Thai merchant names were drawn in
the PDF.

**What the real photos changed:**

| Found                                                                                      | Fix                                                                                      |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| A readable but small, dim photo (sharpness 61) was refused as blurry                       | Blur cut-off lowered from 100 to 30: the blurred sample scores 1, real photos 61 to 2718 |
| The Kathmandu bill's 10 % service charge looked like a 59.50 mismatch                      | Prompt: a service charge is a tip; it now adds up exactly                                |
| The same bill prints 2071/11/25 (Nepali calendar) and 2015/03/09; one model took the first | Prompt: give the Gregorian date when two calendars are printed                           |
| No currency printed on the Kathmandu bill, so it was left empty                            | Prompt: infer from a clear city or country, marked partial so a person confirms it       |

**Field accuracy after the fix** (7 receipts with a key, 35 fields): first read 31 of 35. All
four misses are judgement calls on the merchant (the legal operator "PT. Lancar Wiguna
Sejahtera" for a Lawson store, "City Traffic Police, Kollam" for the prepaid-auto booth, the
hotel bar instead of the hotel group) or the category (drinks from a dollar store filed as
meals). Every total, currency and date was right, and no date was invented for the two
receipts that print none. The sample trip still scored 50 of 50 with the new prompt.

## Stress set (10 rendered receipts and a two-page PDF, 12 Dec 2026)

Cases the trip and the real photos did not cover, written as data in
[`scripts/samples/stress.mjs`](../scripts/samples/stress.mjs) and rendered by
[`scripts/render-stress.mjs`](../scripts/render-stress.mjs) into [`eval/stress/`](../eval/stress):
an Indian tax invoice with CGST and SGST and a printed round-off (PNG), a Japanese shop receipt
with 8 % and 10 % consumption tax included in the prices, a US diner bill with a coupon, sales tax
and tip, a screenshot of an online order page in pounds, a Chinese restaurant bill in yuan, an
Arabic bill in UAE dirhams written right to left, a faded thermal receipt photographed at 7°, a
taxi slip whose date and fare are handwritten, and a two-page PDF invoice whose total is only on
page 2.

Scored with the same script (`npx tsx scripts/eval-samples.mts http://localhost:3107
eval/stress/manifest.json eval/stress/results.md`) on a local production build:

|                                                                           | Result                    |
| ------------------------------------------------------------------------- | ------------------------- |
| First read (Gemini)                                                       | **49 of 50 fields** right |
| Second read (Qwen on Groq, Qwen on Cloudflare)                            | 48 of 50                  |
| First-read errors the second read disagreed with, so the app flagged them | 1 of 1                    |

The one first-read miss is the category of the Japanese receipt: a rice ball, a sandwich and tea
next to a phone power bank, a basket a person could file either way. The second read invented a
total for page 1 of the invoice, which prints none: it gave the net 2,498.40. It does not count,
because a second read only lowers confidence.

Uploading the same files to the app found two real defects, both now fixed with tests
([engineering log](ENGINEERING_LOG.md) 12 and 13): both pages of the PDF were rejected as too
faint, and the GST bill was held because its total is rounded to the rupee. After the fixes, all
nine files were counted with the right amounts, the PDF as **one receipt, "pages 1–2"**
(2,973.10 EUR), and the handwritten and faded receipts were read correctly.

## Limits, honestly

- Thirty receipts (twenty rendered, ten real) is a small sample. Together they cover fifteen
  currencies and eight scripts (Latin, Devanagari, Japanese, Chinese, Arabic, Cyrillic, Thai,
  Malayalam), plus handwriting.
- Running the eval found one real bug: printed receipts share a layout, so a 64-bit image hash
  put _different_ receipts 2 to 7 bits apart. An image match now also needs the same amount.
- Expect misses on crumpled, faded or handwritten receipts, and on which of several printed
  names counts as the merchant. That is why every value carries a computed
  confidence and nothing uncertain is counted until a person confirms it.
- In the app the second read runs only for receipts with a low-confidence field.
