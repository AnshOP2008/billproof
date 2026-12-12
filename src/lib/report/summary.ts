/**
 * Everything a finished report shows, as plain strings, built once from the live report. The
 * PDF is drawn from this, and its numbers are tested against the CSV and the totals, so every
 * export agrees. The reconciliation re-adds the counted rows independently of the totals.
 */
import Decimal from "decimal.js";
import type { Report } from "../pipeline/build-report";
import { sumAmounts, toMoneyString } from "../money/money";
import { CATEGORIES, CATEGORY_LABELS } from "../receipt/types";
import { computeBalances, fromMinorUnits, type SharedExpense } from "../settle/balances";
import { settleUp } from "../settle/settle-up";
import type { PolicyFlags } from "./csv";
import { isCountable } from "./totals";

export interface SummaryRow {
  readonly title: string;
  readonly merchant: string;
  readonly date: string;
  readonly category: string;
  readonly original: string;
  readonly rate: string;
  readonly amount: string;
  readonly counted: boolean;
  readonly flags: string;
  readonly policy: string;
}

export interface ReportSummary {
  readonly currency: string;
  readonly generatedOn: string;
  readonly grandTotal: string;
  readonly rows: readonly SummaryRow[];
  readonly byCategory: readonly { readonly label: string; readonly amount: string }[];
  readonly byWeek: readonly { readonly week: string; readonly amount: string }[];
  readonly excluded: readonly { readonly title: string; readonly reason: string }[];
  readonly policyViolations: readonly { readonly title: string; readonly message: string }[];
  readonly transfers: readonly {
    readonly from: string;
    readonly to: string;
    readonly amount: string;
  }[];
  readonly reconciliation: readonly string[];
  readonly balanced: boolean;
}

export interface Sharing {
  readonly paidBy: string | null;
  readonly sharedBy: readonly string[];
}

export interface SummaryInput {
  readonly report: Report;
  readonly titles: ReadonlyMap<string, string>;
  readonly sharing: ReadonlyMap<string, Sharing>;
  readonly generatedOn: string;
  readonly policyFlags: PolicyFlags;
}

export function buildSummary({
  report,
  titles,
  sharing,
  generatedOn,
  policyFlags,
}: SummaryInput): ReportSummary {
  const { rows, totals } = report;
  const currency = totals.currency;
  const counted = rows.filter(isCountable);
  const resum = toMoneyString(sumAmounts(counted.map((row) => row.convertedTotal)), currency);
  const balanced = new Decimal(resum).equals(totals.grandTotal);
  const verdict = balanced
    ? "matches the report total."
    : "does NOT match the report total " + totals.grandTotal + ".";
  return {
    currency,
    generatedOn,
    grandTotal: totals.grandTotal,
    rows: rows.map((row) => ({
      title: titles.get(row.id) ?? row.id,
      merchant: row.merchant ?? "",
      date: row.date ?? "",
      category: row.category === null ? "" : CATEGORY_LABELS[row.category],
      original: originalAmount(row.originalTotal, row.originalCurrency),
      rate: row.rate === null ? "" : `${row.rate} (${row.rateDate ?? "same currency"})`,
      amount: row.convertedTotal ?? "",
      counted: isCountable(row),
      flags: row.flags.join("; "),
      policy: (policyFlags.get(row.id) ?? []).join("; "),
    })),
    byCategory: CATEGORIES.flatMap((category) => {
      const amount = totals.byCategory[category];
      return amount === undefined ? [] : [{ label: CATEGORY_LABELS[category], amount }];
    }),
    byWeek: Object.entries(totals.byWeek).map(([week, amount]) => ({ week, amount })),
    excluded: totals.excludedRows.map((excluded) => ({
      title: titles.get(excluded.id) ?? excluded.id,
      reason: excluded.reason,
    })),
    policyViolations: rows.flatMap((row) =>
      (policyFlags.get(row.id) ?? []).map((message) => ({
        title: titles.get(row.id) ?? row.id,
        message,
      })),
    ),
    transfers: transfersFor(report, sharing),
    reconciliation: [
      `${rows.length} receipts in the report; ${counted.length} counted; ${totals.excludedRows.length} left out and listed with the reason.`,
      `Re-adding the ${counted.length} counted amounts gives ${resum} ${currency}: ${verdict}`,
      "Each amount was converted at the exchange rate for its own receipt date.",
    ],
    balanced,
  };
}

function originalAmount(total: string | null, currency: string | null): string {
  if (total === null) {
    return "";
  }
  return currency === null ? total : `${toMoneyString(total, currency)} ${currency}`;
}

/** Fewest transfers that settle who paid against who shared, over the counted receipts. */
export function transfersFor(report: Report, sharing: ReadonlyMap<string, Sharing>) {
  const currency = report.totals.currency;
  const expenses: SharedExpense[] = report.rows.filter(isCountable).flatMap((row) => {
    const shared = sharing.get(row.id);
    return shared?.paidBy === null || shared === undefined || shared.sharedBy.length === 0
      ? []
      : [
          {
            id: row.id,
            paidBy: shared.paidBy,
            sharedBy: shared.sharedBy,
            amount: row.convertedTotal,
          },
        ];
  });
  return settleUp(computeBalances(expenses, currency)).map((transfer) => ({
    from: transfer.from,
    to: transfer.to,
    amount: fromMinorUnits(transfer.units, currency),
  }));
}
