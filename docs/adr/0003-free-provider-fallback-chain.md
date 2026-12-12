# 3. Four free vision providers in a fallback chain

**Status:** accepted

## Context

The app must keep working on a public link during judging. Free model tiers have small and
changing rate limits, and any one provider can be down or return JSON that breaks the schema.

## Decision

Reading tries Gemini 3.1 Flash-Lite, then Qwen 3.8 on Groq, then Qwen 3.8 on Cloudflare Workers
AI, then Gemma 4 on OpenRouter. Each call has its own timeout and no hidden retries; a provider
is skipped on any error, timeout, 429 or schema failure, and the reason is kept and shown on the
receipt. The second read asks for a provider other than the first. Results are cached by image
hash for 30 days, so a re-upload costs no quota.

## Consequences

- Measured first-read latency: Groq 1.3 s, Gemini 2.6 s, Cloudflare 15 s (one live call each,
  12 Dec 2026). A fallback to Cloudflare is slow but still finishes.
- If every provider fails, the receipt says why and its fields can be typed by hand; the rest of
  the report keeps working.
- Providers differ in accuracy (see [`EVAL.md`](../EVAL.md)), which is why the verifier treats a
  second read as evidence only, never as a replacement value.
