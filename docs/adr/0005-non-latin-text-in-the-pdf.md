# 5. Non-Latin text in the PDF is drawn by the browser

**Status:** accepted

## Context

The PDF library's built-in fonts cover only Latin-1, so Hindi, Japanese, Cyrillic and Thai
merchant names were replaced by "see the CSV". Embedding fonts would add megabytes per script,
and the PDF library cannot shape Devanagari conjuncts even with a font.

## Decision

Cells and lines with characters outside Latin-1 are drawn with the browser's own system font onto
a canvas at four times the print resolution and placed in the PDF as images, in the table's text
colour. The cell is sized from the measured width. If the browser cannot draw, the old note is
used.

## Consequences

- Every script the user's system can show prints correctly, with correct shaping, and nothing is
  downloaded ([`pdf-text.ts`](../../src/features/export/pdf-text.ts)).
- Those names are images, so they cannot be selected or searched in the PDF; the CSV keeps the
  exact text. Listed in the README's known limitations.
- Checked end to end: "Hindi merchant names are drawn in the PDF instead of being replaced by a
  note" in [`finish-report.spec.ts`](../../e2e/finish-report.spec.ts).
