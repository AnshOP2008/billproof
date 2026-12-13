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

/** "up 20%", "down 5%", "new", "gone", "unchanged". */
export function describeChange(change: CategoryChange): string {
  if (change.direction === "same") {
    return "unchanged";
  }
  if (change.percent === null) {
    return "new this time";
  }
  if (change.now === "0") {
    return "none this time";
  }
  return `${change.direction} ${String(Math.abs(change.percent))}%`;
}
