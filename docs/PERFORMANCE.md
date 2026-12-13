# Performance

## Measured

| What                     | Result                                    | How                                                                                                        |
| ------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| JavaScript on first load | 238 KB compressed (304 KB for everything) | Production build, Chromium, bytes on the wire from the DevTools protocol, 3 fresh loads                    |
| First contentful paint   | 168–236 ms                                | Same runs, on localhost with no network throttling, so this is an upper bound on page cost, not on network |
| First read of a receipt  | Groq 1.3 s, Gemini 2.6 s, Cloudflare 15 s | One live call per provider, 12 Dec 2026                                                                    |
| A re-uploaded receipt    | No model call                             | Served from the cache by SHA-256 ([`handle-extract.test.ts`](../src/lib/extract/handle-extract.test.ts))   |

### Lighthouse on the live site (13 Dec 2026, after the Hindi screen, Lighthouse 12, headless Chromium)

| Profile                            | Performance                      | Accessibility | Best practices | SEO | FCP   | LCP       | TBT       | CLS |
| ---------------------------------- | -------------------------------- | ------------- | -------------- | --- | ----- | --------- | --------- | --- |
| Desktop (two runs)                 | 100, 100                         | 100           | 100            | 100 | 0.3 s | 0.3 s     | 0 ms      | 0   |
| Mobile (simulated slow 4G, 4× CPU) | 95–100, median 99 over five runs | 100           | 100            | 100 | 1.0 s | 1.7–2.8 s | 40–120 ms | 0   |

The Devanagari web font for the Hindi screen is not preloaded and covers only the Devanagari
unicode range. The language switch, the only Hindi on the English page, uses the system font
(which has Devanagari on Windows, Android, macOS and iOS), so the English page downloads no
Devanagari font: Lighthouse's network list shows two font files (about 53 KB) where it showed
three (about 173 KB) before this change. Mobile performance moves between runs with the
simulated CPU's timing; LCP is the number that moves.

Two problems Lighthouse found, both fixed and recorded in the
[engineering log](ENGINEERING_LOG.md):

- **Best practices 96** on the first deploy: zod's one-time `new Function` probe tripped our own
  CSP. zod now runs jitless, and an e2e test fails on any CSP violation during load.
- **Desktop performance 95** after the report-details panel was added: it appeared a moment after
  load and pushed the policy panel down (layout shift 0.125). It now renders from the first paint,
  marked `aria-busy` until the saved details load; layout shift is 0.

Mobile scores vary by a few points between runs on a shared laptop.

## What keeps it light

- **Heavy code loads only when used:** jsPDF and the Excel writer when someone exports, pdf.js when a PDF is dropped,
  Tesseract and its language data (self-hosted, English, German, Japanese) when a receipt is
  verified ([`pdf.ts`](../src/features/export/pdf.ts),
  [`pdf-pages.ts`](../src/features/intake/pdf-pages.ts), [`ocr.ts`](../src/features/intake/ocr.ts)).
- **Images are shrunk before upload:** at most 2000 px on the long side and under 4 MB as JPEG
  ([`image-tools.ts`](../src/features/intake/image-tools.ts)).
- **Bad photos cost nothing:** the blur and contrast check runs in the browser and stops a photo
  before any model call.
- **Two receipts at a time:** the queue reads two receipts in parallel, enough to keep the page busy
  without tripping free-tier rate limits ([`queue.ts`](../src/features/intake/queue.ts)).
- **Exchange rates are fetched once per currency pair and date** and stored in the browser; a
  failure backs off for 60 s instead of retrying in a loop.
- **The second read runs only when a field is in doubt**, so most receipts cost one model call.
- **Charts are plain HTML and CSS**, with no chart library.
