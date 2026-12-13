/**
 * Report totals. Only rows a person can trust are counted: low-confidence or missing amounts
 * stay out until confirmed, and the report lists them separately so nothing disappears.
 */
import Decimal from "decimal.js";
import { sumAmounts, toMoneyString } from "../money/money";
import { weekStart } from "../shared/dates";
import type { Category } from "../receipt/types";
import type { TaxId } from "../receipt/tax-id";

export interface ReportRow {
  readonly id: string;
  readonly merchant: string | null;
  readonly date: string | null;
  readonly category: Category | null;
  readonly originalTotal: string | null;
  readonly originalCurrency: string | null;
  /** Tax in the receipt's own currency, where the receipt shows it. */
  readonly originalTax: string | null;
  readonly rate: string | null;
  readonly rateDate: string | null;
  /** Total in the report currency; null when it cannot be computed. */
  readonly convertedTotal: string | null;
  /** False while any amount-related field is low confidence and unconfirmed. */
  readonly counted: boolean;
  readonly flags: readonly string[];
  /** Why the row is left out of the totals, when the reason is not about the amount itself. */
  readonly exclusionReason?: string;
  /** GSTIN and VAT numbers found in the OCR text; absent when the OCR check did not run. */
  readonly taxIds?: readonly TaxId[];
  /** The client this cost is billed on to, when the person marked it. */
  readonly billableTo?: string;
}

export interface ReportTotals {
  readonly currency: string;
  readonly grandTotal: string;
  readonly countedRows: number;
  readonly excludedRows: readonly { readonly id: string; readonly reason: string }[];
  readonly byCategory: Readonly<Partial<Record<Category, string>>>;
  /** Keyed by the Monday that starts each week. */
  readonly byWeek: Readonly<Record<string, string>>;
}

export function isCountable(row: ReportRow): row is ReportRow & { convertedTotal: string } {
  return row.counted && row.convertedTotal !== null;
}

export function buildTotals(rows: readonly ReportRow[], currency: string): ReportTotals {
  const counted = rows.filter(isCountable);
  const byCategory = new Map<Category, Decimal>();
  const byWeek = new Map<string, Decimal>();
  for (const row of counted) {
    const category = row.category ?? "other";
    byCategory.set(category, (byCategory.get(category) ?? new Decimal(0)).plus(row.convertedTotal));
    const week = row.date === null ? "undated" : weekStart(row.date);
    byWeek.set(week, (byWeek.get(week) ?? new Decimal(0)).plus(row.convertedTotal));
  }
  const format = (value: Decimal) => toMoneyString(value, currency);
  return {
    currency,
    grandTotal: format(sumAmounts(counted.map((row) => row.convertedTotal))),
    countedRows: counted.length,
    excludedRows: rows
      .filter((row) => !isCountable(row))
      .map((row) => ({ id: row.id, reason: exclusionReason(row) })),
    byCategory: Object.fromEntries([...byCategory].map(([key, value]) => [key, format(value)])),
    byWeek: Object.fromEntries(
      [...byWeek]
        .sort(([first], [second]) => first.localeCompare(second))
        .map(([key, value]) => [key, format(value)]),
    ),
  };
}

function exclusionReason(row: ReportRow): string {
  if (row.exclusionReason !== undefined) {
    return row.exclusionReason;
  }
  if (row.convertedTotal === null) {
    return "Amount could not be converted yet";
  }
  return "Low-confidence amount waiting for confirmation";
}
