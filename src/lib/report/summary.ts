/**
 * Everything a finished report shows, as plain strings, built once from the live report. The
 * PDF is drawn from this, and its numbers are tested against the CSV and the totals, so every
 * export agrees. The reconciliation re-adds the counted rows independently of the totals.
 */
import Decimal from "decimal.js";
import { agentLogLines, type AgentLogLine, type AgentSteps } from "./agent-log";
import { gstCredit, type GstCredit } from "./gst-credit";
import type { Report } from "../pipeline/build-report";
import { convertAmount, sumAmounts, toMoneyString } from "../money/money";
import { CATEGORIES, CATEGORY_LABELS } from "../receipt/types";
import { computeBalances, fromMinorUnits, type SharedExpense } from "../settle/balances";
import { settleUp } from "../settle/settle-up";
import { perPerson } from "../receipt/attendees";
import type { Attendees, PolicyFlags } from "./csv";
import {
  advanceLine,
  advanceSettlement,
  budgetStatus,
  detailLines,
  type ReportDetails,
} from "./details";
import { billableByClient, billableLine } from "./billable";
import { signOff, type SignOff } from "./sign-off";
import { isCountable, type ReportRow } from "./totals";

export interface SummaryRow {
  readonly id: string;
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
  readonly auditNotes: readonly { readonly title: string; readonly message: string }[];
  /** Who attended each meal or event, with the cost per person when the receipt is counted. */
  readonly attendees: readonly {
    readonly title: string;
    readonly names: string;
    readonly perPerson: string;
  }[];
  /** Tax per receipt currency over the counted receipts, for VAT or GST reclaim. */
  readonly taxByCurrency: readonly TaxLine[];
  /** "Prepared by: …" lines for the header, and the budget line when a budget is set. */
  readonly details: readonly string[];
  readonly budgetLine: string | null;
  /** Who owes whom after the cash advance, when one is set. */
  readonly advanceLine: string | null;
  /** "Bill to <client>: …" per client, from counted receipts marked billable. */
  readonly billable: readonly string[];
  readonly aiSummary: string | null;
  readonly transfers: readonly {
    readonly from: string;
    readonly to: string;
    readonly amount: string;
  }[];
  readonly reconciliation: readonly string[];
  /** Declaration and signature lines that close the PDF. */
  readonly signOff: SignOff;
  /** GST that can and cannot be claimed on counted Indian bills, or null when none show GST. */
  readonly gst: GstSummary | null;
  /** Every step the agent ran on each receipt, for the PDF's appendix. */
  readonly agentLog: readonly AgentLogLine[];
  readonly balanced: boolean;
}

/** GST input credit with each blocked receipt named by its title. */
export interface GstSummary {
  readonly claims: GstCredit["claims"];
  readonly blocked: readonly {
    readonly title: string;
    readonly gst: string;
    readonly reason: string;
  }[];
  readonly claimable: string;
  readonly notClaimable: string;
}

function gstSummary(rows: Report["rows"], titles: ReadonlyMap<string, string>): GstSummary | null {
  const credit = gstCredit(rows);
  if (credit === null) {
    return null;
  }
  return {
    ...credit,
    blocked: credit.blocked.map((entry) => ({
      title: titles.get(entry.id) ?? entry.id,
      gst: entry.gst,
      reason: entry.reason,
    })),
  };
}

export interface TaxLine {
  readonly currency: string;
  readonly tax: string;
  readonly converted: string;
  readonly receipts: number;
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
  readonly auditNotes: PolicyFlags;
  readonly details: ReportDetails;
  /** A checked AI summary written for this exact report, or null. */
  readonly aiSummary?: string | null;
  /** Who attended each meal or event, by receipt id. */
  readonly attendees?: Attendees;
  /** The agent's stored steps for each receipt, by receipt id. */
  readonly agentSteps?: AgentSteps;
}

export function buildSummary({
  report,
  titles,
  sharing,
  generatedOn,
  policyFlags,
  auditNotes,
  details,
  aiSummary = null,
  attendees = new Map(),
  agentSteps = new Map(),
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
    aiSummary,
    grandTotal: totals.grandTotal,
    rows: rows.map((row) => ({
      id: row.id,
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
    policyViolations: notesFor(rows, policyFlags, titles),
    auditNotes: notesFor(rows, auditNotes, titles),
    attendees: attendeeLines(rows, attendees, titles, currency),
    taxByCurrency: taxByCurrency(counted, currency),
    details: detailLines(details, currency),
    budgetLine: budgetLineFor(totals.grandTotal, details.budget, currency),
    advanceLine: advanceLineFor(totals.grandTotal, details.advance, currency),
    billable: billableByClient(rows, currency).map((total) => billableLine(total, currency)),
    transfers: transfersFor(report, sharing),
    signOff: signOff(details),
    agentLog: agentLogLines(rows, agentSteps, titles),
    gst: gstSummary(rows, titles),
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

function attendeeLines(
  rows: readonly ReportRow[],
  attendees: Attendees,
  titles: ReadonlyMap<string, string>,
  currency: string,
): ReportSummary["attendees"] {
  return rows.flatMap((row) => {
    const names = attendees.get(row.id) ?? [];
    if (names.length === 0) {
      return [];
    }
    const each = isCountable(row) ? perPerson(row.convertedTotal, names.length, currency) : null;
    return [
      { title: titles.get(row.id) ?? row.id, names: names.join(", "), perPerson: each ?? "" },
    ];
  });
}

function notesFor(
  rows: readonly ReportRow[],
  notes: PolicyFlags,
  titles: ReadonlyMap<string, string>,
): { title: string; message: string }[] {
  return rows.flatMap((row) =>
    (notes.get(row.id) ?? []).map((message) => ({ title: titles.get(row.id) ?? row.id, message })),
  );
}

function budgetLineFor(grandTotal: string, budget: string, currency: string): string | null {
  const status = budgetStatus(grandTotal, budget, currency);
  if (status === null) {
    return null;
  }
  return status.over
    ? `Over the ${status.budget} ${currency} budget by ${status.left} ${currency}.`
    : `${status.percent}% of the ${status.budget} ${currency} budget used; ${status.left} ${currency} left.`;
}

function advanceLineFor(grandTotal: string, advance: string, currency: string): string | null {
  const settlement = advanceSettlement(grandTotal, advance, currency);
  return settlement === null ? null : advanceLine(settlement, currency);
}

/** Tax summed in each receipt currency, and converted at each receipt's own rate. */
export function taxByCurrency(
  counted: readonly (ReportRow & { convertedTotal: string })[],
  reportCurrency: string,
): TaxLine[] {
  const groups = new Map<string, { taxes: string[]; converted: string[] }>();
  for (const row of counted) {
    if (row.originalTax === null || row.originalCurrency === null || row.rate === null) {
      continue;
    }
    const group = groups.get(row.originalCurrency) ?? { taxes: [], converted: [] };
    group.taxes.push(row.originalTax);
    group.converted.push(
      toMoneyString(convertAmount(row.originalTax, row.rate, reportCurrency), reportCurrency),
    );
    groups.set(row.originalCurrency, group);
  }
  return [...groups.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([currency, group]) => ({
      currency,
      tax: toMoneyString(sumAmounts(group.taxes), currency),
      converted: toMoneyString(sumAmounts(group.converted), reportCurrency),
      receipts: group.taxes.length,
    }));
}
