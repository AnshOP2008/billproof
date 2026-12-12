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
- the blurry pharmacy receipt (sharpness score 1 against a threshold of 100),
- the cropped dinner receipt (no total, so it is listed under "Not counted yet"),
- the second photo of the Berlin receipt (same merchant, date and amount: held out as a duplicate).

## Limits, honestly

- Ten receipts is a small sample, and these were rendered by our own script, so they are cleaner
  than real phone photos. They do cover five currencies and three scripts (Latin, Devanagari,
  Japanese).
- Running the eval found one real bug: printed receipts share a layout, so a 64-bit image hash
  put _different_ receipts 2 to 7 bits apart. An image match now also needs the same amount.
- 50 of 50 on ten clean, rendered receipts does not mean 100 % on real phone photos; expect
  misses on crumpled, faded or handwritten receipts. That is why every value carries a computed
  confidence and nothing uncertain is counted until a person confirms it.
- In the app the second read runs only for receipts with a low-confidence field.
