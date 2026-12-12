/**
 * Reads a card or bank statement exported as CSV. Banks disagree on almost everything, so this
 * finds the columns by their header names (English, German, Spanish or French), accepts comma or semicolon separators, reads
 * day/month order from the dates themselves, and works out whether charges are written as
 * positive or negative numbers. Anything it cannot read is reported, never guessed.
 */
import Decimal from "decimal.js";
import { parseAmount } from "../money/money";
import { isIsoDate } from "../shared/dates";
import { failure, success, type Result } from "../shared/result";
import { splitCsv } from "./csv-rows";

export interface StatementLine {
  /** 1-based line number in the file, so a person can find it. */
  readonly line: number;
  readonly date: string;
  readonly description: string;
  /** The charge as a positive amount with "." as the decimal mark. */
  readonly amount: string;
}

export interface Statement {
  readonly charges: readonly StatementLine[];
  /** Refunds and payments to the card: listed, never matched to receipts. */
  readonly credits: readonly StatementLine[];
  /** Rows that could not be read, with the reason. */
  readonly skipped: readonly { readonly line: number; readonly reason: string }[];
  readonly dateOrder: "iso" | "day-first" | "month-first";
}

const HEADERS = {
  date: /^(transaction |trans\.? |posting |posted |booking |value )?date$|^(posted|date posted|datum|buchungsdatum|fecha|date d'opération)$/,
  description:
    /^(description|merchant|payee|details|narrative|name|transaction|memo|beschreibung|verwendungszweck|empfänger|concepto|libellé)$/,
  amount: /^(amount|value|transaction amount|billing amount|betrag|importe|montant)$/,
  debit: /^(debit|withdrawal|withdrawals|charge|charges|paid out|money out)$/,
  credit: /^(credit|deposit|deposits|paid in|money in|refund)$/,
} as const;

type Column = keyof typeof HEADERS;

function findColumns(header: readonly string[]): Partial<Record<Column, number>> {
  const columns: Partial<Record<Column, number>> = {};
  header.forEach((cell, index) => {
    const name = cell.trim().toLowerCase().replace(/\s+/g, " ");
    for (const column of Object.keys(HEADERS)) {
      if (isColumn(column) && columns[column] === undefined && HEADERS[column].test(name)) {
        columns[column] = index;
      }
    }
  });
  return columns;
}

function isColumn(name: string): name is Column {
  return name in HEADERS;
}

const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;

/** Which day/month order makes every date in the file valid; day-first when both do. */
export function dateOrder(dates: readonly string[]): Statement["dateOrder"] | null {
  const slashed = dates.filter((date) => !isIsoDate(date));
  if (slashed.length === 0) {
    return "iso";
  }
  const fits = (order: "day-first" | "month-first") =>
    slashed.every((date) => toIsoDate(date, order) !== null);
  if (fits("day-first")) {
    return "day-first";
  }
  return fits("month-first") ? "month-first" : null;
}

export function toIsoDate(text: string, order: Statement["dateOrder"]): string | null {
  const trimmed = text.trim().slice(0, 10);
  if (isIsoDate(trimmed)) {
    return trimmed;
  }
  const parts = SLASHED.exec(trimmed);
  if (parts === null || order === "iso") {
    return null;
  }
  const [first, second, year] = [parts[1] ?? "", parts[2] ?? "", parts[3] ?? ""];
  const [day, month] = order === "day-first" ? [first, second] : [second, first];
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}

/** "(12.50)" is how some banks write a negative amount. */
function signedAmount(text: string): Decimal | null {
  const trimmed = text.trim();
  if (trimmed === "") {
    return null;
  }
  const bracketed = /^\((.*)\)$/.exec(trimmed);
  const value = parseAmount(bracketed?.[1] ?? trimmed);
  if (value === null || bracketed === null) {
    return value;
  }
  return value.negated();
}

interface RawRow {
  readonly line: number;
  readonly date: string;
  readonly description: string;
  readonly value: Decimal;
}

function rawAmount(cells: readonly string[], columns: Partial<Record<Column, number>>) {
  const cell = (column: Column) => (columns[column] === undefined ? "" : cells[columns[column]]);
  if (columns.amount !== undefined) {
    return signedAmount(cell("amount") ?? "");
  }
  const debit = signedAmount(cell("debit") ?? "");
  const credit = signedAmount(cell("credit") ?? "");
  // With separate columns a debit is a charge (positive) and a credit a refund (negative).
  return debit !== null && !debit.isZero() ? debit.abs() : (credit?.abs().negated() ?? null);
}

function readRows(rows: readonly (readonly string[])[], columns: Partial<Record<Column, number>>) {
  const read: RawRow[] = [];
  const skipped: { line: number; reason: string }[] = [];
  rows.forEach((cells, index) => {
    const line = index + 2;
    if (cells.every((cell) => cell.trim() === "")) {
      return;
    }
    const value = rawAmount(cells, columns);
    const date = cells[columns.date ?? -1]?.trim() ?? "";
    if (value === null || value.isZero()) {
      skipped.push({ line, reason: "no amount" });
    } else if (date === "") {
      skipped.push({ line, reason: "no date" });
    } else {
      const description = cells[columns.description ?? -1]?.trim() ?? "";
      read.push({ line, date, description, value });
    }
  });
  return { read, skipped };
}

/**
 * Charges are whichever sign most rows have when one amount column holds both: a statement
 * is mostly purchases, whether the bank prints them as 12.50 or -12.50.
 */
function chargesAreNegative(rows: readonly RawRow[], oneColumn: boolean): boolean {
  if (!oneColumn) {
    return false;
  }
  const negative = rows.filter((row) => row.value.isNegative()).length;
  return negative > rows.length - negative;
}

export function parseStatement(text: string): Result<Statement> {
  const [header, ...rows] = splitCsv(text);
  if (header === undefined || rows.length === 0) {
    return failure("The file has no rows. Export the statement from your bank as CSV.");
  }
  const columns = findColumns(header);
  const hasAmount = columns.amount !== undefined || columns.debit !== undefined;
  if (columns.date === undefined || !hasAmount) {
    return failure(
      "Could not find a date and an amount column. The first row should name the columns, " +
        "for example: Date, Description, Amount.",
    );
  }
  const { read, skipped } = readRows(rows, columns);
  const order = dateOrder(read.map((row) => row.date));
  if (order === null) {
    return failure("Some dates are not real dates in either day/month or month/day order.");
  }
  const negative = chargesAreNegative(read, columns.amount !== undefined);
  const charges: StatementLine[] = [];
  const credits: StatementLine[] = [];
  for (const row of read) {
    const date = toIsoDate(row.date, order);
    if (date === null) {
      skipped.push({ line: row.line, reason: "date not readable" });
      continue;
    }
    const isCharge = negative ? row.value.isNegative() : row.value.isPositive();
    const line = { line: row.line, date, description: row.description };
    (isCharge ? charges : credits).push({ ...line, amount: row.value.abs().toFixed() });
  }
  return success({ charges, credits, skipped, dateOrder: order });
}
