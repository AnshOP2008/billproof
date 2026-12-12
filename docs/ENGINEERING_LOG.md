# Engineering log

Real defects found while building, how they were found, the fix, and the test that now proves
it. Only problems that actually happened are listed.

## Defects

**1. Different receipts flagged as duplicates.**
_Found:_ running the sample trip end to end; unrelated receipts were held out of the total.
_Cause:_ printed receipts share a layout, so their 64-bit perceptual hashes were only 2–7 bits
apart. _Fix:_ an image match now also needs the same amount; the file-hash rule and the
merchant/date/amount rule are unchanged. _Test:_
[`duplicates.test.ts`](../src/lib/receipt/duplicates.test.ts).

**2. Gemini refused the extraction schema.**
_Found:_ the first live call. _Cause:_ length limits in the JSON schema made Gemini's
constrained decoder too large. _Fix:_ limits are no longer sent to the model; they are enforced on
the reply with zod `refine`. _Test:_ "rejects a reply that breaks the schema, an unknown category
or an implausible size" in [`normalise.test.ts`](../src/lib/extract/normalise.test.ts).

**3. A second model invented a total.**
_Found:_ the field-accuracy eval ([`EVAL.md`](EVAL.md)): Qwen returned 80.00 for a receipt cut off
above its total. _Effect:_ none on the report, because a second read only raises or lowers
confidence and never replaces a first-read value; the receipt stayed "Total missing". _Test:_
"uses a second model's reading: agreement noted, disagreement drops to low" in
[`verify.test.ts`](../src/lib/pipeline/verify.test.ts).

**4. The second model filed cabs under travel and coffee under "other".**
_Found:_ the same eval (6 misses of 50 fields). _Cause:_ the category rules lived only in the
schema description, which that model appears to weigh less than the prompt. _Fix:_ the rules are now also in
the prompt text, and the re-run scored 50 of 50 ([`EVAL.md`](EVAL.md)). _Test:_ "states every category rule in the prompt text as well as in the schema" in [`normalise.test.ts`](../src/lib/extract/normalise.test.ts).

**5. The live page broke its own Content-Security-Policy on every load.**
_Found:_ Lighthouse on the first deploy (best practices 96, one CSP issue). _Cause:_ zod probes
for `new Function` support on first parse, and the CSP forbids eval. _Fix:_ zod runs in jitless
mode (same checks, interpreted). _Test:_ "the page loads without breaking its own
Content-Security-Policy" in [`home.spec.ts`](../e2e/home.spec.ts), and
[`zod-config.test.ts`](../src/lib/shared/zod-config.test.ts).

## Tooling problems and their causes

- **A stale production server was tested by mistake:** a `next start` left running on the e2e
  port served an older build, and Playwright reused it, so every upload test failed. The suite
  passed once the stale server was stopped; CI always starts a fresh one.
- **Browser tests could not read exported files:** the Content-Security-Policy blocks `fetch` of
  `blob:` URLs. Tests capture the download event instead.
- **The OpenRouter free model returned 429 during a live test.** It is last in the chain, and every
  failure reason is shown on the receipt rather than hidden.
- **Cloudflare's Llama vision model needs a per-account licence acceptance.** Qwen on Cloudflare is
  used instead, so the chain works with a fresh key.
