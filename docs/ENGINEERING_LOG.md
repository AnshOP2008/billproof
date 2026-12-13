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

**6. A readable real photo was refused as blurry.**
_Found:_ running ten real public receipt photos through the app ([`EVAL.md`](EVAL.md)). _Cause:_
the sharpness cut-off (100) was calibrated only on our own rendered samples; a small, dim photo
scored 61 and both models read it correctly. _Fix:_ cut-off 30, between the blurred sample (1)
and the softest real photo. _Test:_ "sits between the blurred sample (score 1) and the softest
readable real photo (61)" in [`quality.test.ts`](../src/lib/image/quality.test.ts).

**7. A Kathmandu bill did not add up and got the wrong date.**
_Found:_ the same real-photo run. _Cause:_ the 10 % service charge was not read as a tip, and the
bill prints both a Nepali-calendar date (2071/11/25) and the Gregorian one. _Fix:_ the prompt
says a service charge is a tip and to give the Gregorian date; the re-run read the bill 5 of 5
on both models and the sample trip stayed 50 of 50. _Test:_ the eval script with the real-photo
answer key ([`eval-samples.mts`](../scripts/eval-samples.mts)).

**8. An answer said "comes from receipt ." with a gap.**
_Found:_ the live smoke test after deploying. _Cause:_ receipt ids are removed from the answer
sentence (the links show them), leaving "receipt" with nothing after it. _Fix:_ "receipt
&lt;id&gt;" now reads "the receipt linked below". _Test:_ "points to the links when the sentence
names a receipt by its id" in [`answer.test.ts`](../src/lib/ask/answer.test.ts).

**9. Panels lost their state when the first receipt arrived.**
_Found:_ the new backup e2e test failed 5 times in 8 under parallel load. _Cause:_ the page
switched to a different element tree once it had receipts, so React rebuilt the side panels: the
restore message vanished, and so would a half-typed policy or a Telegram pairing code shown
before the first receipt. _Fix:_ one tree for both layouts; only class names change. _Test:_ "a
backup restores the report in a fresh browser" in
[`more-features.spec.ts`](../e2e/more-features.spec.ts), 8 of 8 when repeated in parallel.

**10. A form label made a select's name "Category Other".**
_Found:_ the lost-receipt e2e test could not find the field by its label. _Cause:_ the label
wrapped the select, so the accessible name included the selected option. _Fix:_ the label sits
next to its control. _Test:_ "a lost receipt can be added by hand…" in
[`more-features.spec.ts`](../e2e/more-features.spec.ts).

**11. The page shifted after load on desktop.**
_Found:_ Lighthouse on the live site (performance 95, layout shift 0.125). _Cause:_ the report
details panel rendered only after its saved values loaded, pushing the policy panel down. _Fix:_
it renders from the first paint, `aria-busy` until loaded, then remounts with the saved values.
_Result:_ desktop 100 in all four categories, layout shift 0 ([`PERFORMANCE.md`](PERFORMANCE.md)).

**12. Clean PDF invoices were rejected as "too faint to read".**
_Found:_ uploading a rendered two-page invoice PDF to a local production build; both pages
stopped at the quality check (contrast 12 and 15, limit 20). _Cause:_ contrast was the spread of
all pixels, and a white page with a few lines of black text has little spread, exactly like a
washed-out photo. _Fix:_ a second measure, the ink spread (median minus the darkest 0.1 % of
pixels); an image is faint only when both are low. _Test:_ "a clean PDF page…" in
[`quality.test.ts`](../src/lib/image/quality.test.ts).

**13. An Indian GST bill was held as "total doesn't match".**
_Found:_ the same upload. _Cause:_ the bill rounds the payable total to the rupee and prints
"Round off -0.40"; items plus CGST and SGST make 1569.40, the total says 1569.00. _Fix:_ a total
is accepted when it is exactly the added-up amount rounded to a cash step (1, 0.5, 0.1 or 0.05
units, and only steps finer than the currency allows are skipped); the card says it was rounded.
Any other difference is still a mismatch. _Test:_ "accepts a total rounded to a cash step…" in
[`totals-check.test.ts`](../src/lib/receipt/totals-check.test.ts).

**14. A two-page invoice became two half receipts.**
_Found:_ the same upload, after fix 12. _Cause:_ every PDF page is read as its own receipt, which
is right for a scan of many receipts but wrong for an invoice whose total is on its last page:
page 1 showed "total missing" and page 2 "date missing". _Fix:_ once every page of a PDF is read,
runs of consecutive pages from the same seller where only the last has a total (at most three)
are stacked into one image, read again and shown as "pages 1–2"; the half receipts are removed.
_Test:_ [`continuation.test.ts`](../src/lib/pipeline/continuation.test.ts) (including a property
test: no page is in two groups, and only a group's last page has a total) and
[`pdf-invoice.spec.ts`](../e2e/pdf-invoice.spec.ts) with the real PDF.

**15. Two fields on the page were both named "To".**
_Found:_ the full local CI run after adding mileage entries: the report-details e2e test could
not tell the trip end field from the new mileage field. _Cause:_ both labels read "To", so a
screen reader user would also hear two identical fields. _Fix:_ the mileage fields are "Drove
from" and "Drove to". _Test:_ [`finish-report.spec.ts`](../e2e/finish-report.spec.ts) and the
mileage test in [`more-features.spec.ts`](../e2e/more-features.spec.ts) find each field by its
exact label.

**16. A semicolon inside a quoted header made the statement reader split on semicolons.**
_Found:_ before commit, by the CSV round-trip property test, which shrank the failure to a
header cell holding only ";". _Cause:_ the separator was chosen by counting commas and
semicolons on the first line, including those inside quotes. _Fix:_ quoted cells are removed
before counting. _Test:_ the round-trip property in
[`statement.test.ts`](../src/lib/statement/statement.test.ts).

**17. A card charge was matched to a duplicate copy instead of the receipt that counts.**
_Found:_ trying "Check against your card statement" on the sample trip in the browser. _Cause:_
the two photos of the Berlin bill tied on amount, date and name, and the tie fell to whichever
random id sorted first. _Fix:_ a counted receipt wins a tie over a copy left out of the total,
and a left-over copy says why. _Test:_ "gives a charge to the counted receipt" in
[`statement.test.ts`](../src/lib/statement/statement.test.ts).

**18. The first draft of the date check would have rejected correct Japanese dates.**
_Found:_ reviewing the draft against real receipt formats before wiring it in. _Cause:_ it read
"26.03.07" only as day-month-year (26 March 2007), so a correct read of 7 March 2026 would have
counted as contradicting the receipt and been held out of the total. _Fix:_ a two-digit year
also gets a year-first reading, and JPY, CNY, KRW and TWD use year-first as their local order.
Then all 21 sample and stress receipts were read by the live models and checked: no false
alarms. _Test:_ "reads short East Asian dates year-first" in
[`printed-date.test.ts`](../src/lib/receipt/printed-date.test.ts).

**19. The first draft of the currency check would have seen currencies in plain words.**
_Found:_ reviewing the draft before wiring it in. _Cause:_ it matched any ISO 4217 code, and
many are English words a receipt prints ("CUP", "ALL", "TOP"), so a dollar coffee receipt
would have looked as if it named Cuban pesos and lost confidence. _Fix:_ codes come from an
allow-list of common currencies that are not words; "$" is ignored. _Test:_ "ignores ISO codes
that are also everyday words" in [`ocr-currency.test.ts`](../src/lib/pipeline/ocr-currency.test.ts).

**20. Settled duplicates stayed on the "Ready to file?" checklist.**
_Found:_ a judge-style pass of the sample trip on the live site. _Cause:_ the checklist listed
every duplicate note, on both copies, whether or not a choice had been made, so pressing "keep
both" changed the total but not the list. _Fix:_ a duplicate is a to-do only on the copy still
held out of the totals; the cards keep their notes. _Test:_ "chases a duplicate only on the copy
still held out" in [`readiness.test.ts`](../src/lib/report/readiness.test.ts), and the journey
e2e checks the list before and after "keep both".

**21. "This report is empty now." stayed on screen after receipts arrived.**
_Found:_ the same live pass, after starting a new report and loading the sample trip. _Cause:_
the Past reports panel kept its last status message. _Fix:_ that message shows only while the
report is empty. _Test:_ the past-reports e2e in [`more-features.spec.ts`](../e2e/more-features.spec.ts).

**22. A per-night hotel limit was checked per receipt.**
_Found:_ typing "Hotels up to 12000 a night" into the spending policy on the live site. _Cause:_
rules could only be per receipt or per person, so the model labelled the rule "per night" but the
code divided by nothing, and a two-night Berlin bill showed as 19476.64 over instead of 3738.32.
_Fix:_ rules can be per night; the nights are read in code from the bill's own lines ("2
Nächte", "3 nights", "2泊"), and a bill with no count is checked as one night and says so.
_Test:_ [`nights.test.ts`](../src/lib/receipt/nights.test.ts) and "divides a hotel bill by the
nights printed on it" in [`evaluate.test.ts`](../src/lib/policy/evaluate.test.ts); then
re-checked on the live site with a real model.

**23. The brief's own question, "How much did we spend on travel in March?", hit a dead end.**
_Found:_ asking it on the live sample trip while auditing every line of the brief. _Cause:_ the
trip has taxis (local transport) and a hotel (lodging) but no flights or trains, so the agent
summed the travel category and said INR 0.00 with no receipts: correct by category, useless to a
person. Telling the model about related categories in its instructions did not change the live
answer. _Fix:_ the sum tool itself returns `otherCategories`, the totals and receipt ids of every
other category in the same period, whenever a category filter finds nothing; the agent names
them. The live answer now gives local transport 5269.63 and lodging 31476.64 INR, matching the
chart, with the three receipts linked. _Test:_ "names what other categories come to when the one
asked about is empty" in [`tools.test.ts`](../src/lib/ask/tools.test.ts); re-asked on the live site.

**24. The OCR word boxes were read but never stored.**
_Found:_ building "see where it read this": the outline never appeared, and the stored record
had no word boxes. _Cause:_ the agent's `save` copies only the fields it owns (`read`,
`provider`, `verification`) onto the latest record, so a person's correction made mid-run is
kept; the new `ocrWords` field was not on that list and was dropped. _Fix:_ `save` carries
`ocrWords` too. _Test:_ e2e "pointing at a field outlines it on the photo…" in
[`journey.spec.ts`](../e2e/journey.spec.ts), which runs the real OCR in the browser.

**25. A receipt that duplicated two others was listed twice on the ready-to-file checklist.**
_Found:_ React's duplicate-key warning in the console after loading the sample trip twice.
_Cause:_ each duplicate pair adds its own message, and both messages read the same. _Fix:_ the
checklist lists each problem once per receipt. _Test:_ "names a problem once when the same
receipt repeats two others" in [`readiness.test.ts`](../src/lib/report/readiness.test.ts).

**26. A Hindi answer could have carried an amount past the number check.** _Found:_ while adding
Hindi answers, by reading the check: it looks for the digits 0-9 only, and a Hindi answer may
write "२३.८०". _Cause:_ JavaScript's `\d` matches ASCII digits unless the pattern is Unicode-aware,
so Devanagari amounts were invisible to it and could never be flagged. _Fix:_ Devanagari digits
are turned into 0-9 before the check, so they are checked and shown like any other amount.
_Test:_ "checks a Hindi answer's amounts too, even written in Devanagari digits" in
[`answer.test.ts`](../src/lib/ask/answer.test.ts).

**27. A blurry receipt showed its later steps as "Waiting" forever.** _Found:_ in a live run
with real models, the blurry pharmacy photo stopped at the image check as designed, but its AI
read, verify and currency steps still said "Waiting", as if the agent were stuck. _Cause:_ a step
with no log entry was shown as pending, whether or not the receipt had stopped. _Fix:_ once a
receipt has stopped (it can only be retried), unreached steps show as "Skipped". _Test:_ the
blurry-photo check in [`judge-flags.spec.ts`](../e2e/judge-flags.spec.ts) asserts no "Waiting".

**28. The activity timeline said "Idle" while receipts were still queued.** _Found:_ watching
the sample trip load: between one receipt's read and the next one starting, no step was running.
_Cause:_ "idle" was derived from running steps only. _Fix:_ the panel uses the report's own busy
state and says "Waiting for the next step (n of 11 receipts done)". _Test:_
[`activity.spec.ts`](../e2e/activity.spec.ts).

**29. A service worker would have hidden requests from the browser tests.** _Found:_ while
adding offline support: Playwright's request mocks do not see requests a service worker handles.
_Cause:_ the worker sits between the page and the network. _Fix:_ the worker never touches
`/api/`, and Playwright blocks it in every test except the one that reloads offline.
_Test:_ [`offline.spec.ts`](../e2e/offline.spec.ts) with every other e2e test still mocking AI.

**30. A second-opinion value could have come from an unreadable field.** _Found:_ writing the
side-by-side comparison's tests: a second model may return a value it marks "unreadable".
_Cause:_ the first draft offered any value that passed its format check. _Fix:_ only values that
pass the format check and are not unreadable can be picked. _Test:_ "never offers a value the
second model could not read cleanly" in
[`second-opinion.test.ts`](../src/lib/pipeline/second-opinion.test.ts).

**31. The email webhook's secret was first set in the URL, which the service no longer allows.**
_Found:_ during setup the inbound-mail service rejected a URL with a username and password, and
the first secret was exposed in the process. _Fix:_ a new secret was generated and the route
reads it from the Authorization header ("Bearer …"), compared in constant time on SHA-256
digests. _Test:_ "refuses a wrong or missing secret before reading the email" in
[`handle-inbound.test.ts`](../src/lib/email/handle-inbound.test.ts); live, a wrong secret gets 401.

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
- **jsPDF writes "(" and ")" escaped inside PDF text,** so tests that read the PDF back look for
  phrases without parentheses.
- **An inbound-mail service refused a Gmail sign-up** (work domains only); another free service
  accepted it. See [ADR 6](adr/0006-receipts-by-email-without-mailbox-access.md).
