/**
 * CSV export, RFC 4180 quoting. Text cells that a spreadsheet would run as a formula
 * (starting with = + - @, tab or carriage return) get a leading apostrophe; plain numbers,
 * including negative amounts, are left as numbers.
 */
import type { ReportRow, ReportTotals } from "./totals";

const FORMULA_START = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[+-]?\d+(\.\d+)?$/;

export function escapeCell(value: string): string {
  const safe = FORMULA_START.test(value) && !PLAIN_NUMBER.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const CSV_COLUMNS = [
  "Receipt",
  "Merchant",
  "Date",
  "Category",
  "Original amount",
  "Original currency",
  "Rate",
  "Rate date",
  "Amount",
  "Counted",
  "Flags",
  "Policy",
  "Tax (original currency)",
] as const;

/** Policy messages per receipt id; empty when no policy is set. */
export type PolicyFlags = ReadonlyMap<string, readonly string[]>;
const NO_POLICY_FLAGS: PolicyFlags = new Map();

function rowCells(row: ReportRow, policyFlags: PolicyFlags): string[] {
  return [
    row.id,
    row.merchant ?? "",
    row.date ?? "",
    row.category ?? "",
    row.originalTotal ?? "",
    row.originalCurrency ?? "",
    row.rate ?? "",
    row.rateDate ?? "",
    row.convertedTotal ?? "",
    row.counted ? "yes" : "no (needs review)",
    row.flags.join("; "),
    (policyFlags.get(row.id) ?? []).join("; "),
    row.originalTax ?? "",
  ];
}

export function buildCsv(
  rows: readonly ReportRow[],
  totals: ReportTotals,
  policyFlags: PolicyFlags = NO_POLICY_FLAGS,
): string {
  const header = CSV_COLUMNS.map((column) =>
    column === "Amount" ? `Amount (${totals.currency})` : column,
  );
  const lines = [header, ...rows.map((row) => rowCells(row, policyFlags))];
  const blank = CSV_COLUMNS.map(() => "");
  const footer = (label: string, value: string) => {
    const cells = [...blank];
    cells[0] = label;
    cells[8] = value;
    return cells;
  };
  lines.push(
    blank,
    footer(`Total of ${totals.countedRows} counted receipts`, totals.grandTotal),
    footer(`Receipts left out until reviewed: ${totals.excludedRows.length}`, ""),
  );
  return `${lines.map((cells) => cells.map(escapeCell).join(",")).join("\r\n")}\r\n`;
}
