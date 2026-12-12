# 2. Receipts stay in the browser

**Status:** accepted

## Context

Receipts carry names, card digits and places. A hackathon app has no time to build accounts,
access control and deletion for a server database, and judges should be able to try it with no
sign-up.

## Decision

Receipts, images, corrections and settings live in IndexedDB (Dexie). The server is stateless
apart from three short-lived things in Upstash Redis: the extraction cache keyed by a SHA-256
the server re-computes from the bytes, rate-limit counters, and Telegram pairing codes with
queued photos (which expire).

## Consequences

- No sign-up, no server data to leak, nothing to delete on our side.
- A report lives on one device; moving it means exporting CSV or PDF. Clearing site data removes
  it, which the UI says.
- The cache cannot be poisoned with someone else's reading: a hash that does not match the
  uploaded bytes is refused ([`handle-extract.test.ts`](../../src/lib/extract/handle-extract.test.ts)).
