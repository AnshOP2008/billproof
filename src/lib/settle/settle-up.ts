/**
 * Fewest transfers to settle a group. People whose balances sum to zero can settle among
 * themselves with (group size − 1) transfers, so the minimum number of transfers is
 * (people with a balance) − (the most disjoint zero-sum groups). That maximum is found exactly
 * with a dynamic programme over subsets, O(2ⁿ · n), used up to 15 people with a balance;
 * larger groups fall back to greedy matching, which needs at most n − 1 transfers.
 */
import { valueAt } from "../shared/arrays";
import type { Balances } from "./balances";

export interface Transfer {
  readonly from: string;
  readonly to: string;
  /** Minor units. */
  readonly units: number;
}

export const EXACT_SEARCH_LIMIT = 15;

interface Entry {
  readonly person: string;
  readonly units: number;
}

export function settleUp(balances: Balances): Transfer[] {
  const entries = [...balances]
    .filter(([, units]) => units !== 0)
    .map(([person, units]) => ({ person, units }))
    .sort((first, second) => first.person.localeCompare(second.person));
  if (entries.length > EXACT_SEARCH_LIMIT) {
    return settleGreedily(entries);
  }
  return zeroSumGroups(entries).flatMap(settleGreedily);
}

/** Splits entries into the largest number of disjoint groups that each sum to zero. */
export function zeroSumGroups(entries: readonly Entry[]): Entry[][] {
  const count = entries.length;
  const full = (1 << count) - 1;
  const sums = new Array<number>(full + 1).fill(0);
  const best = new Array<number>(full + 1).fill(0);
  const lastAdded = new Array<number>(full + 1).fill(-1);
  for (let mask = 1; mask <= full; mask += 1) {
    const lowest = Math.log2(mask & -mask);
    sums[mask] = valueAt(sums, mask & (mask - 1)) + (entries[lowest]?.units ?? 0);
    for (let index = 0; index < count; index += 1) {
      const bit = 1 << index;
      if ((mask & bit) !== 0 && valueAt(best, mask ^ bit) >= valueAt(best, mask)) {
        best[mask] = valueAt(best, mask ^ bit);
        lastAdded[mask] = index;
      }
    }
    best[mask] = valueAt(best, mask) + (valueAt(sums, mask) === 0 ? 1 : 0);
  }
  return traceGroups(entries, sums, lastAdded, full);
}

function traceGroups(
  entries: readonly Entry[],
  sums: readonly number[],
  lastAdded: readonly number[],
  full: number,
): Entry[][] {
  const groups: Entry[][] = [];
  let current: Entry[] = [];
  let mask = full;
  while (mask !== 0) {
    if (valueAt(sums, mask) === 0 && current.length > 0) {
      groups.push(current);
      current = [];
    }
    const index = valueAt(lastAdded, mask);
    const entry = entries[index];
    if (entry !== undefined) {
      current.push(entry);
    }
    mask ^= 1 << index;
  }
  groups.push(current);
  return groups.filter((group) => group.length > 0);
}

/** Largest debtor pays largest creditor until everyone is square. */
export function settleGreedily(entries: readonly Entry[]): Transfer[] {
  const creditors = entries.filter((entry) => entry.units > 0).map((entry) => ({ ...entry }));
  const debtors = entries
    .filter((entry) => entry.units < 0)
    .map((entry) => ({ ...entry, units: -entry.units }));
  const transfers: Transfer[] = [];
  const byLargest = (first: Entry, second: Entry) => second.units - first.units;
  for (;;) {
    creditors.sort(byLargest);
    debtors.sort(byLargest);
    const creditor = creditors[0];
    const debtor = debtors[0];
    if (creditor === undefined || debtor === undefined || creditor.units === 0) {
      return transfers;
    }
    const units = Math.min(creditor.units, debtor.units);
    transfers.push({ from: debtor.person, to: creditor.person, units });
    creditors[0] = { ...creditor, units: creditor.units - units };
    debtors[0] = { ...debtor, units: debtor.units - units };
  }
}
