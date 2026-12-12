# Performance

## Measured

| What                     | Result                                    | How                                                                                                        |
| ------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| JavaScript on first load | 238 KB compressed (304 KB for everything) | Production build, Chromium, bytes on the wire from the DevTools protocol, 3 fresh loads                    |
| First contentful paint   | 168–236 ms                                | Same runs, on localhost with no network throttling, so this is an upper bound on page cost, not on network |
| First read of a receipt  | Groq 1.3 s, Gemini 2.6 s, Cloudflare 15 s | One live call per provider, 12 Dec 2026                                                                    |
| A re-uploaded receipt    | No model call                             | Served from the cache by SHA-256 ([`handle-extract.test.ts`](../src/lib/extract/handle-extract.test.ts))   |

Lighthouse on the deployed site will be added after the first deploy.

## What keeps it light

- **Heavy code loads only when used:** jsPDF when someone exports, pdf.js when a PDF is dropped,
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
