/**
 * This report against the last one: how each category moved. Amounts are compared as exact
 * decimals; a percentage is given only when the earlier amount was not zero.
 */
import Decimal from "decimal.js";
import { CATEGORIES, type Category } from "@/lib/receipt/types";
import type { ReportTotals } from "./totals";

export interface CategoryChange {
  readonly category: Category;
  readonly now: string;
  readonly before: string;
  /** Whole-number percent change; null when the category is new this time. */
  readonly percent: number | null;
  readonly direction: "up" | "down" | "same";
}

function directionOf(difference: Decimal): CategoryChange["direction"] {
  if (difference.isZero()) {
    return "same";
  }
  return difference.isPositive() ? "up" : "down";
}

type ByCategory = ReportTotals["byCategory"];

export function compareCategories(now: ByCategory, before: ByCategory): CategoryChange[] {
  return CATEGORIES.flatMap((category): CategoryChange[] => {
    const current = now[category];
    const earlier = before[category];
    if (current === undefined && earlier === undefined) {
      return [];
    }
    const nowValue = new Decimal(current ?? "0");
    const beforeValue = new Decimal(earlier ?? "0");
    const difference = nowValue.minus(beforeValue);
    return [
      {
        category,
        now: current ?? "0",
        before: earlier ?? "0",
        percent: beforeValue.isZero()
          ? null
          : difference.div(beforeValue).times(100).toDecimalPlaces(0).toNumber(),
        direction: directionOf(difference),
      },
    ];
  });
}

export type ChangeKey =
  "compare.same" | "compare.new" | "compare.none" | "compare.up" | "compare.down";

/** Which message (lib/i18n, compare.*) describes the change; up and down take {percent}. */
export function changeKey(change: CategoryChange): ChangeKey {
  if (change.direction === "same") {
    return "compare.same";
  }
  if (change.percent === null) {
    return "compare.new";
  }
  if (change.now === "0") {
    return "compare.none";
  }
  return change.direction === "up" ? "compare.up" : "compare.down";
}

/** The size of the change in whole percent, without its sign (the key says the direction). */
export const changePercent = (change: CategoryChange): number => Math.abs(change.percent ?? 0);
