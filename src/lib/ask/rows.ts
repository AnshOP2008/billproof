/** The compact copy of the report sent with a question: no images, no OCR text, no notes. */
import type { ReportRow } from "../report/totals";
import { MAX_ASK_ROWS, type AskRow } from "./api";

export function toAskRows(
  rows: readonly ReportRow[],
  paidBy: ReadonlyMap<string, string | null>,
): AskRow[] {
  return rows.slice(0, MAX_ASK_ROWS).map((row) => ({
    id: row.id,
    merchant: row.merchant?.slice(0, 120) ?? null,
    date: row.date,
    category: row.category,
    amount: row.convertedTotal,
    originalAmount: row.originalTotal,
    originalCurrency: row.originalCurrency,
    counted: row.counted && row.convertedTotal !== null,
    paidBy: paidBy.get(row.id) ?? null,
  }));
}
