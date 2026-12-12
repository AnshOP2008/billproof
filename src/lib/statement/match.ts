/**
 * Reconciles a card statement with the report: pairs each charge with at most one receipt and
 * each receipt with at most one charge, then lists what is left on both sides. Charges with no
 * receipt are what an approver asks about first; receipts not on the statement were probably
 * paid in cash or on another card.
 *
 * A pair must agree on the amount and fall in the posting window. Among the pairs that do, the
 * closest ones are taken first (smallest amount gap, then fewest days apart, then a merchant
 * name in common, and a counted receipt before an excluded copy), so the result does not
 * depend on the order of the file or the receipts.
 */
import Decimal from "decimal.js";
import { daysBetween } from "../shared/dates";
import type { ReportRow } from "../report/totals";
import type { StatementLine } from "./parse";

/** Card charges post on the day of purchase or up to a week later; one day earlier allows for time zones. */
export const POSTING_WINDOW = { before: 1, after: 7 } as const;
/** A bank's exchange margin plus fees rarely exceeds this, so a converted amount may differ by it. */
export const FX_TOLERANCE = new Decimal("0.03");

export interface Match {
  readonly line: StatementLine;
  readonly receiptId: string;
  /** The receipt's amount in the statement currency, as compared. */
  readonly receiptAmount: string;
  /** True when the receipt was in the statement's own currency and the amounts are equal. */
  readonly exact: boolean;
  readonly days: number;
}

export interface Reconciliation {
  readonly matches: readonly Match[];
  readonly chargesWithoutReceipt: readonly StatementLine[];
  readonly receiptsNotOnStatement: readonly { readonly id: string; readonly reason: string }[];
}

interface Comparable {
  readonly id: string;
  readonly date: string;
  readonly amount: Decimal;
  readonly exact: boolean;
  readonly merchant: string;
  readonly counted: boolean;
}

/** The receipt's amount in the statement currency, or why it cannot be compared. */
function comparable(row: ReportRow, currency: string, reportCurrency: string): Comparable | string {
  if (row.date === null) {
    return "no date to compare";
  }
  const merchant = row.merchant ?? "";
  const counted = row.counted && row.convertedTotal !== null;
  if (row.originalCurrency === currency && row.originalTotal !== null) {
    return {
      id: row.id,
      date: row.date,
      amount: new Decimal(row.originalTotal),
      exact: true,
      merchant,
      counted,
    };
  }
  if (currency === reportCurrency && row.convertedTotal !== null) {
    return {
      id: row.id,
      date: row.date,
      amount: new Decimal(row.convertedTotal),
      exact: false,
      merchant,
      counted,
    };
  }
  return `in ${row.originalCurrency ?? "an unknown currency"}, which this statement cannot be compared with`;
}

function words(text: string): Set<string> {
  return new Set(text.toLowerCase().match(/\p{L}{3,}/gu) ?? []);
}

export function sharesAName(merchant: string, description: string): boolean {
  const theirs = words(description);
  return [...words(merchant)].some((word) => theirs.has(word));
}

export interface Candidate {
  readonly lineIndex: number;
  readonly receipt: Comparable;
  readonly gap: Decimal;
  readonly days: number;
  readonly named: boolean;
}

function candidate(line: StatementLine, lineIndex: number, receipt: Comparable): Candidate | null {
  const days = daysBetween(receipt.date, line.date);
  if (days < -POSTING_WINDOW.before || days > POSTING_WINDOW.after) {
    return null;
  }
  const charged = new Decimal(line.amount);
  const gap = charged.minus(receipt.amount).abs();
  const allowed = receipt.exact ? new Decimal(0) : receipt.amount.times(FX_TOLERANCE);
  if (gap.greaterThan(allowed)) {
    return null;
  }
  const named = sharesAName(receipt.merchant, line.description);
  return {
    lineIndex,
    receipt,
    gap: receipt.amount.isZero() ? gap : gap.div(receipt.amount),
    days,
    named,
  };
}

function closerFirst(a: Candidate, b: Candidate): number {
  return (
    a.gap.comparedTo(b.gap) ||
    // A copy left out of the total should not take the charge from the receipt that counts.
    Number(b.receipt.counted) - Number(a.receipt.counted) ||
    Math.abs(a.days) - Math.abs(b.days) ||
    Number(b.named) - Number(a.named) ||
    a.lineIndex - b.lineIndex ||
    a.receipt.id.localeCompare(b.receipt.id)
  );
}

/**
 * The most charges that can each get their own receipt (augmenting paths, Kuhn's algorithm).
 * Lines whose best option is closest go first, and each tries its options closest first, so
 * among the largest matchings the one found keeps the close pairs: a greedy pick could give a
 * receipt to the wrong charge and leave another charge with nothing.
 */
export function largestMatching(
  byLine: ReadonlyMap<number, readonly Candidate[]>,
): Map<number, Candidate> {
  const owner = new Map<string, number>();
  const chosen = new Map<number, Candidate>();
  const tryLine = (index: number, seen: Set<string>): boolean => {
    for (const option of byLine.get(index) ?? []) {
      const id = option.receipt.id;
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      const holder = owner.get(id);
      if (holder === undefined || tryLine(holder, seen)) {
        owner.set(id, index);
        chosen.set(index, option);
        return true;
      }
    }
    return false;
  };
  const order = [...byLine.entries()]
    .filter((entry): entry is [number, readonly [Candidate, ...Candidate[]]] => entry[1].length > 0)
    .sort((a, b) => closerFirst(a[1][0], b[1][0]));
  for (const [index] of order) {
    tryLine(index, new Set());
  }
  return chosen;
}

function leftOverReason(receipt: Comparable): string {
  return receipt.counted
    ? "no charge with this amount near this date"
    : "no charge of its own; it is left out of the total";
}

/** Each charge's possible receipts, closest first; charges with none are left out. */
function optionsByLine(lines: readonly StatementLine[], receipts: readonly Comparable[]) {
  const byLine = new Map<number, Candidate[]>();
  for (const [index, line] of lines.entries()) {
    const options = receipts
      .map((receipt) => candidate(line, index, receipt))
      .filter((item): item is Candidate => item !== null)
      .sort(closerFirst);
    if (options.length > 0) {
      byLine.set(index, options);
    }
  }
  return byLine;
}

export function reconcile(
  lines: readonly StatementLine[],
  rows: readonly ReportRow[],
  currency: string,
  reportCurrency: string,
): Reconciliation {
  const receipts: Comparable[] = [];
  const notOnStatement: { id: string; reason: string }[] = [];
  for (const row of rows) {
    const item = comparable(row, currency, reportCurrency);
    if (typeof item === "string") {
      notOnStatement.push({ id: row.id, reason: item });
    } else {
      receipts.push(item);
    }
  }
  const chosen = largestMatching(optionsByLine(lines, receipts));
  const usedReceipts = new Set<string>();
  const matches: Match[] = [];
  for (const [index, pick] of chosen) {
    const line = lines[index];
    if (line !== undefined) {
      usedReceipts.add(pick.receipt.id);
      const receiptAmount = pick.receipt.amount.toFixed();
      matches.push({
        line,
        receiptId: pick.receipt.id,
        receiptAmount,
        exact: pick.receipt.exact,
        days: pick.days,
      });
    }
  }
  for (const receipt of receipts) {
    if (!usedReceipts.has(receipt.id)) {
      notOnStatement.push({ id: receipt.id, reason: leftOverReason(receipt) });
    }
  }
  matches.sort((a, b) => a.line.line - b.line.line);
  return {
    matches,
    chargesWithoutReceipt: lines.filter((_, index) => !chosen.has(index)),
    receiptsNotOnStatement: notOnStatement,
  };
}
