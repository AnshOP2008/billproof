# 1. The AI reads; code verifies and counts

**Status:** accepted

## Context

Vision models read receipts well but sometimes invent a value with full confidence: in our own
eval, the second model "found" a total of 80.00 on a receipt cut off above the total
([`EVAL.md`](../EVAL.md)). An expense report that is wrong by one invented number is worse than
no report.

## Decision

- Models return the **printed text** of each amount and how legible it was, never a computed
  number. Code parses the text with exact decimals.
- Confidence is **computed in code** from evidence: legibility, the arithmetic check, the OCR
  cross-check and agreement with a second model. The model's own opinion is one input.
- Nothing below "Sure" is counted until a person corrects or confirms it.
- The Q&A agent may only state numbers that a code tool returned; any other number is shown with
  a warning.

## Consequences

- A wrong reading costs the user one click to confirm or fix, instead of a wrong total.
- Some correct readings are marked "Check" (for example, a receipt with no line items cannot be
  added up). We accept that: confirming is cheap, a silent error is not.
