# 4. Exact decimal money, rounded once per currency

**Status:** accepted

## Context

Totals must match the CSV and PDF to the paisa or cent. Binary floating point cannot represent
0.10 exactly, and currencies differ in minor units (yen has none).

## Decision

All amounts are strings parsed into decimals (`decimal.js`). Conversion multiplies by the day's
rate and rounds once to the report currency's minor units; sums add those rounded values, so the
rows on screen always add up to the total shown. CSV, PDF and the screen are built from the same
`buildSummary` result.

## Consequences

- A property test checks that the export's rows sum to its total for random inputs, and an oracle
  test checks settle-up transfers against brute force
  ([`report.test.ts`](../../src/lib/report/report.test.ts),
  [`settle-up.test.ts`](../../src/lib/settle/settle-up.test.ts)).
- Slightly more code than `number` arithmetic, and every edge has to parse text.
