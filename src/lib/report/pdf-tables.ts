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

/** True when the PDF's built-in fonts cannot draw the text (Devanagari, Japanese, …). */
export function needsSystemFont(text: string): boolean {
  return OUTSIDE_LATIN1.test(text);
}

/**
 * Fallback for when the browser cannot draw text into an image: the characters the built-in
 * fonts cannot draw are dropped and the cell says where the exact text is.
 */
export function pdfSafe(text: string): string {
  if (!OUTSIDE_LATIN1.test(text)) {
    return text;
  }
  const latin = text.replace(ALL_OUTSIDE_LATIN1, "").replace(/\s+/g, " ").trim();
  return latin === "" ? NON_LATIN_NOTE : `${latin} ${NON_LATIN_NOTE}`;
}

/** The tables with their exact text; the renderer draws non-Latin cells with the system font. */
export function pdfTables(summary: ReportSummary): PdfTable[] {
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
  if (summary.auditNotes.length > 0) {
    tables.push({
      title: "Audit notes",
      head: ["Receipt", "Note"],
      body: summary.auditNotes.map((entry) => [entry.title, entry.message]),
    });
  }
  if (summary.attendees.length > 0) {
    tables.push({
      title: "Attendees at meals and events",
      head: ["Receipt", "Who was there", `Per person (${currency})`],
      body: summary.attendees.map((entry) => [entry.title, entry.names, entry.perPerson]),
    });
  }
  if (summary.taxByCurrency.length > 0) {
    tables.push({
      title: "Tax shown on counted receipts (for VAT or GST reclaim)",
      head: ["Currency", "Tax", `In ${currency}`, "Receipts"],
      body: summary.taxByCurrency.map((line) => [
        line.currency,
        line.tax,
        line.converted,
        String(line.receipts),
      ]),
    });
  }
  if (summary.transfers.length > 0) {
    tables.push({
      title: "Settle up",
      head: ["From", "To", currency],
      body: summary.transfers.map((entry) => [entry.from, entry.to, entry.amount]),
    });
  }
  if (summary.gst !== null) {
    tables.push({
      title: "GST input credit (Indian bills)",
      head: ["Seller GSTIN or receipt", "GST (INR)", "Can it be claimed?"],
      body: [
        ...summary.gst.claims.map((claim) => [
          claim.gstin,
          claim.gst,
          claim.receipts === 1 ? "Yes (1 receipt)" : `Yes (${String(claim.receipts)} receipts)`,
        ]),
        ...summary.gst.blocked.map((entry) => [entry.title, entry.gst, `No: ${entry.reason}`]),
        ["Total you can claim", summary.gst.claimable, ""],
        ["Total you cannot claim", summary.gst.notClaimable, ""],
      ],
    });
  }
  if (summary.agentLog.length > 0) {
    tables.push({
      title: "How the agent handled each receipt",
      head: ["Receipt", "Step", "Result", "What it found"],
      body: summary.agentLog.map((line) => [line.title, line.step, line.result, line.detail]),
    });
  }
  return tables;
}
