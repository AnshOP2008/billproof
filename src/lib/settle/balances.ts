/**
 * Who paid what and who shared it, turned into one balance per person. Work is done in whole
 * minor units (paise, cents, yen) so every split is exact and balances always sum to zero.
 */
import Decimal from "decimal.js";
import { fractionDigits } from "../money/money";

export interface SharedExpense {
  readonly id: string;
  readonly paidBy: string;
  readonly sharedBy: readonly string[];
  /** In the report currency. */
  readonly amount: string;
}

/** Positive: the group owes this person. Negative: this person owes the group. */
export type Balances = ReadonlyMap<string, number>;

export function toMinorUnits(amount: string, currency: string): number {
  return new Decimal(amount)
    .times(new Decimal(10).pow(fractionDigits(currency)))
    .round()
    .toNumber();
}

export function fromMinorUnits(units: number, currency: string): string {
  const digits = fractionDigits(currency);
  return new Decimal(units).dividedBy(new Decimal(10).pow(digits)).toFixed(digits);
}

/**
 * Equal shares; the minor units that do not divide evenly go one each to the first sharers in
 * name order, so the result does not depend on input order.
 */
export function splitEvenly(totalUnits: number, sharers: readonly string[]): Map<string, number> {
  const ordered = [...new Set(sharers)].sort();
  const shares = new Map<string, number>();
  const baseShare = Math.floor(totalUnits / ordered.length);
  const remainder = totalUnits - baseShare * ordered.length;
  ordered.forEach((person, index) => shares.set(person, baseShare + (index < remainder ? 1 : 0)));
  return shares;
}

export function computeBalances(
  expenses: readonly SharedExpense[],
  currency: string,
): Map<string, number> {
  const balances = new Map<string, number>();
  const adjust = (person: string, delta: number) =>
    balances.set(person, (balances.get(person) ?? 0) + delta);
  for (const expense of expenses) {
    if (expense.sharedBy.length === 0) {
      continue;
    }
    const units = toMinorUnits(expense.amount, currency);
    adjust(expense.paidBy, units);
    for (const [person, share] of splitEvenly(units, expense.sharedBy)) {
      adjust(person, -share);
    }
  }
  return balances;
}
