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
  "Attendees",
  "Tax ID",
  "Billable to",
] as const;

/** Policy messages per receipt id; empty when no policy is set. */
export type PolicyFlags = ReadonlyMap<string, readonly string[]>;
const NO_POLICY_FLAGS: PolicyFlags = new Map();
/** Who attended each meal or event, by receipt id. */
export type Attendees = ReadonlyMap<string, readonly string[]>;
const NO_ATTENDEES: Attendees = new Map();

/** "GSTIN 29AAGCB7383J1Z4 (check digit wrong)"; several ids joined by "; ". */
export function taxIdText(row: ReportRow): string {
  return (row.taxIds ?? [])
    .map((id) => `${id.kind} ${id.value}${id.valid ? "" : " (check digit wrong)"}`)
    .join("; ");
}

function rowCells(row: ReportRow, policyFlags: PolicyFlags, attendees: Attendees): string[] {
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
    (attendees.get(row.id) ?? []).join("; "),
    taxIdText(row),
    row.billableTo ?? "",
  ];
}

export function buildCsv(
  rows: readonly ReportRow[],
  totals: ReportTotals,
  policyFlags: PolicyFlags = NO_POLICY_FLAGS,
  attendees: Attendees = NO_ATTENDEES,
): string {
  const header = CSV_COLUMNS.map((column) =>
    column === "Amount" ? `Amount (${totals.currency})` : column,
  );
  const lines = [header, ...rows.map((row) => rowCells(row, policyFlags, attendees))];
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
