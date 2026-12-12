/**
 * The tables in the PDF, as rows of text. Kept apart from the drawing code so a test can check
 * that the PDF shows exactly the numbers the CSV and the totals do.
 */
import type { ReportSummary } from "./summary";

export interface PdfTable {
  readonly title: string;
  readonly head: readonly string[];
  readonly body: readonly (readonly string[])[];
}

/** Characters the PDF's built-in fonts can draw (Latin-1). */
const OUTSIDE_LATIN1 = /[^\u0020-\u00FF]/;
const ALL_OUTSIDE_LATIN1 = /[^\u0020-\u00FF]/g;
export const NON_LATIN_NOTE = "(non-Latin text: see the CSV)";

/**
 * The built-in PDF fonts cannot draw scripts such as Japanese or Devanagari. Rather than print
 * garbage, those characters are dropped and the cell says where the exact text is.
 */
export function pdfSafe(text: string): string {
  if (!OUTSIDE_LATIN1.test(text)) {
    return text;
  }
  const latin = text.replace(ALL_OUTSIDE_LATIN1, "").replace(/\s+/g, " ").trim();
  return latin === "" ? NON_LATIN_NOTE : `${latin} ${NON_LATIN_NOTE}`;
}

export function pdfTables(summary: ReportSummary): PdfTable[] {
  return buildTables(summary).map((table) => ({
    ...table,
    body: table.body.map((cells) => cells.map(pdfSafe)),
  }));
}

function buildTables(summary: ReportSummary): PdfTable[] {
  const { currency } = summary;
  const tables: PdfTable[] = [
    {
      title: "Receipts",
      head: [
        "Receipt",
        "Merchant",
        "Date",
        "Category",
        "Original",
        "Rate (date)",
        currency,
        "Counted",
      ],
      body: summary.rows.map((row) => [
        row.title,
        row.merchant,
        row.date,
        row.category,
        row.original,
        row.rate,
        row.amount,
        row.counted ? "Yes" : "No",
      ]),
    },
    {
      title: "By category",
      head: ["Category", currency],
      body: [
        ...summary.byCategory.map((entry) => [entry.label, entry.amount]),
        ["Total", summary.grandTotal],
      ],
    },
    {
      title: "By week",
      head: ["Week starting", currency],
      body: summary.byWeek.map((entry) => [entry.week, entry.amount]),
    },
  ];
  if (summary.excluded.length > 0) {
    tables.push({
      title: "Left out of the total",
      head: ["Receipt", "Why"],
      body: summary.excluded.map((entry) => [entry.title, entry.reason]),
    });
  }
  if (summary.policyViolations.length > 0) {
    tables.push({
      title: "Policy flags",
      head: ["Receipt", "Rule broken"],
      body: summary.policyViolations.map((entry) => [entry.title, entry.message]),
    });
  }
  if (summary.transfers.length > 0) {
    tables.push({
      title: "Settle up",
      head: ["From", "To", currency],
      body: summary.transfers.map((entry) => [entry.from, entry.to, entry.amount]),
    });
  }
  return tables;
}
