/**
 * The report as a file accounting software imports: one line per counted expense, in the
 * report currency, money out as a negative plain number (no symbols or thousands separators).
 * QuickBooks Online takes three columns (Date, Description, Amount); Xero's statement import
 * takes Date, Amount, Payee, Description, Reference. Both want the date in the order the
 * company's region uses, so the person picks it. Rows still under review are left out, as in
 * the total, so the file adds up to the same grand total.
 */
import { CATEGORY_LABELS } from "../receipt/types";
import { fractionDigits, roundToCurrency, toMoneyString } from "../money/money";
import { escapeCell } from "./csv";
import { isCountable, type ReportRow } from "./totals";

export type AccountingFormat = "quickbooks" | "xero";
export type DateOrder = "day-first" | "month-first";

const HEADERS: Record<AccountingFormat, readonly string[]> = {
  quickbooks: ["Date", "Description", "Amount"],
  xero: ["Date", "Amount", "Payee", "Description", "Reference"],
};

export function formatDate(isoDate: string, order: DateOrder): string {
  const [year = "", month = "", day = ""] = isoDate.split("-");
  return order === "day-first" ? `${day}/${month}/${year}` : `${month}/${day}/${year}`;
}

/** Importers choke on quotes, separators and line breaks inside text, so they become spaces. */
export function plainText(text: string): string {
  return text
    .replace(/[",;\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function description(row: ReportRow): string {
  const category = row.category === null ? "Expense" : CATEGORY_LABELS[row.category];
  const original =
    row.originalCurrency !== null && row.originalTotal !== null
      ? ` (${toMoneyString(row.originalTotal, row.originalCurrency)} ${row.originalCurrency})`
      : "";
  return plainText(`${category}: ${row.merchant ?? "Unknown merchant"}${original}`);
}

export interface AccountingFile {
  readonly csv: string;
  readonly lines: number;
  /** Counted expenses with no date, which no importer accepts: the person adds the date first. */
  readonly undated: readonly string[];
}

export function accountingCsv(
  rows: readonly ReportRow[],
  currency: string,
  format: AccountingFormat,
  order: DateOrder,
): AccountingFile {
  const counted = rows.filter(isCountable);
  const undated = counted.filter((row) => row.date === null).map((row) => row.id);
  const lines = counted.flatMap((row) => {
    if (row.date === null) {
      return [];
    }
    const date = formatDate(row.date, order);
    const amount = roundToCurrency(row.convertedTotal, currency)
      .negated()
      .toFixed(fractionDigits(currency));
    const text = description(row);
    return format === "quickbooks"
      ? [[date, text, amount]]
      : [[date, amount, plainText(row.merchant ?? ""), text, row.id.slice(0, 8)]];
  });
  const table = [HEADERS[format], ...lines];
  const csv = `${table.map((cells) => cells.map(escapeCell).join(",")).join("\r\n")}\r\n`;
  return { csv, lines: lines.length, undated };
}
