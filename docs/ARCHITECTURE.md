# Architecture

One rule shapes everything: **a model may read a receipt, but only code decides what is counted.**
Every number in the report comes out of `src/lib`, which has no React, no network and no
storage, so it can be unit-tested and property-tested on its own.

## Data flow

```mermaid
flowchart LR
  subgraph Browser
    A[Files, PDF pages,<br/>pasted images, Telegram photos,<br/>emailed attachments] --> B[Intake<br/>compress, SHA-256, dHash,<br/>blur/contrast check]
    B -->|unreadable| X[Flag: retake the photo]
    B --> C[(IndexedDB<br/>receipts + images)]
    C --> D[Agent per receipt<br/>read → verify → convert → checks]
    D --> E[Tesseract OCR<br/>eng / deu / jpn]
    D --> R[Review screen<br/>edit, confirm, keep both]
    R --> C
    C --> F[buildReport<br/>exact decimals]
    F --> G[Totals, charts,<br/>split, policy flags]
    F --> H[CSV / PDF export]
  end
  subgraph Server [Next.js API routes, no receipt database]
    I[/api/extract/] --> J{Cache by<br/>verified SHA-256}
    J -->|miss| K[Gemini → Groq Qwen →<br/>Cloudflare Qwen → OpenRouter Gemma]
    L[/api/ask/] --> M[GPT-OSS on Groq → Gemini<br/>tools run in code]
    N[/api/policy/] --> O[Rules as zod objects]
    P[/api/telegram/* and<br/>/api/email/inbound/] --> Q[(Upstash: pairing,<br/>queued photos, rate limits)]
  end
  D -->|image + hash| I
  G -->|question + rows| L
  R -->|policy text| N
  Q -->|photos| A
  D -->|rate for the receipt's date| FX[Frankfurter<br/>ECB rates]
```

## The agent for one receipt

Each step writes a log entry onto the stored record, so the review card shows exactly what ran
([`run-receipt.ts`](../src/features/intake/run-receipt.ts)):

1. **Quality** (browser): variance of the Laplacian, contrast and size. A failing photo is never
   sent to a model ([`quality.ts`](../src/lib/image/quality.ts)). Before the image is re-encoded,
   its own metadata is read for signs of AI generation or editing
   ([`provenance.ts`](../src/lib/image/provenance.ts)).
2. **Read** (server): a vision model fills a zod schema in which every amount is the _printed
   text_ and every field says how legible it was ([`schema.ts`](../src/lib/extract/schema.ts)).
   Providers are tried in order on any error, timeout, rate limit or schema failure
   ([`fallback.ts`](../src/lib/extract/fallback.ts)).
3. **Verify** (browser): line items + tax + tip − discount against the total
   ([`totals-check.ts`](../src/lib/receipt/totals-check.ts)), OCR text must contain the same
   numbers and currency marks ([`ocr-match.ts`](../src/lib/pipeline/ocr-match.ts),
   [`ocr-currency.ts`](../src/lib/pipeline/ocr-currency.ts)), the date must fit the printed digits
   in the currency's usual day/month order
   ([`printed-date.ts`](../src/lib/receipt/printed-date.ts)), and a field still in doubt gets a
   second read from a _different_ provider ([`verify.ts`](../src/lib/pipeline/verify.ts)). The
   result is a level per field (Sure, Check, Unsure) with its reasons
   ([`confidence.ts`](../src/lib/receipt/confidence.ts)).
4. **Convert**: the ECB rate for the receipt's own date, cached per day
   ([`frankfurter.ts`](../src/lib/fx/frankfurter.ts)).
5. **Checks**: duplicates, gaps, policy rules and audit notes (split purchases, dates outside
   the trip, unusual tax rates, image provenance), recomputed on every change
   ([`build-report.ts`](../src/lib/pipeline/build-report.ts),
   [`audit.ts`](../src/lib/receipt/audit.ts)).

A row is counted unless one of its money fields is Unsure; an Unsure field counts once a person
corrects or confirms it ([`isCountedInTotals`](../src/lib/receipt/confidence.ts)).

## Folders

| Folder         | What lives there                                                   | Rules                                             |
| -------------- | ------------------------------------------------------------------ | ------------------------------------------------- |
| `src/lib`      | Pure logic: money, receipts, pipeline, report, ask tools, policies | No React, no I/O; ≥ 90 % coverage enforced        |
| `src/server`   | Provider clients, Redis, rate limits, env parsing                  | `server-only`; env checked by zod                 |
| `src/app/api`  | Thin route handlers                                                | Parse with zod, call a `handle-*` function in lib |
| `src/features` | React UI by feature, plus browser I/O (Dexie, OCR, PDF pages)      | No business rules: they call `src/lib`            |
| `e2e`          | Playwright on the production build, AI routes mocked               | Named after the judge tests                       |
| `scripts`      | Sample-receipt renderer, eval runner, Telegram webhook setup       | Not shipped                                       |

## Why these choices

Short decision records are in [`docs/adr/`](adr/).
