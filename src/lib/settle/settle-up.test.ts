import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computeBalances, fromMinorUnits, splitEvenly, type SharedExpense } from "./balances";
import { EXACT_SEARCH_LIMIT, settleUp, type Transfer } from "./settle-up";

/**
 * Independent oracle: exhaustive backtracking that always zeroes the first open balance
 * against every opposite-signed one. Slow but obviously correct, and shares no code with
 * the subset dynamic programme under test.
 */
function bruteForceMinimumTransfers(units: readonly number[]): number {
  const open = units.filter((value) => value !== 0);
  const search = (values: number[], start: number): number => {
    let first = start;
    while (first < values.length && values[first] === 0) {
      first += 1;
    }
    if (first === values.length) {
      return 0;
    }
    const current = values[first] ?? 0;
    let best = Number.POSITIVE_INFINITY;
    for (let other = first + 1; other < values.length; other += 1) {
      const candidate = values[other] ?? 0;
      if (candidate * current < 0) {
        values[other] = candidate + current;
        best = Math.min(best, 1 + search(values, first + 1));
        values[other] = candidate;
      }
    }
    return best;
  };
  return search([...open], 0);
}

function applyTransfers(balances: Map<string, number>, transfers: readonly Transfer[]) {
  const after = new Map(balances);
  for (const { from, to, units } of transfers) {
    after.set(from, (after.get(from) ?? 0) + units);
    after.set(to, (after.get(to) ?? 0) - units);
  }
  return after;
}

const PEOPLE = ["Aarav", "Diya", "Kabir", "Meera", "Rohan", "Sara"];

const expenseArbitrary = fc.record({
  id: fc.uuid(),
  paidBy: fc.constantFrom(...PEOPLE),
  sharedBy: fc.subarray(PEOPLE, { minLength: 1 }),
  amount: fc.integer({ min: 1, max: 5_000_000 }).map((paise) => fromMinorUnits(paise, "INR")),
});

describe("split costs: who owes whom (bonus)", () => {
  it("settles the sample trip with the fewest transfers", () => {
    const expenses: SharedExpense[] = [
      {
        id: "hotel",
        paidBy: "Aarav",
        sharedBy: ["Aarav", "Diya", "Kabir", "Meera"],
        amount: "40000",
      },
      {
        id: "dinner",
        paidBy: "Diya",
        sharedBy: ["Aarav", "Diya", "Kabir", "Meera"],
        amount: "8000",
      },
      { id: "taxi", paidBy: "Kabir", sharedBy: ["Kabir", "Meera"], amount: "2000" },
    ];
    const balances = computeBalances(expenses, "INR");
    expect(Object.fromEntries(balances)).toEqual({
      Aarav: 2_800_000,
      Diya: -400_000,
      Kabir: -1_100_000,
      Meera: -1_300_000,
    });
    const transfers = settleUp(balances);
    expect(transfers).toHaveLength(3);
    expect([...applyTransfers(balances, transfers).values()].every((units) => units === 0)).toBe(
      true,
    );
  });

  it("splits unevenly divisible amounts exactly, extra units to the first names", () => {
    expect(Object.fromEntries(splitEvenly(100, ["Kabir", "Aarav", "Diya"]))).toEqual({
      Aarav: 34,
      Diya: 33,
      Kabir: 33,
    });
  });

  it("uses two small groups when they cancel out on their own", () => {
    const balances = new Map([
      ["Aarav", 500],
      ["Diya", -500],
      ["Kabir", 300],
      ["Meera", -100],
      ["Rohan", -200],
    ]);
    expect(settleUp(balances)).toHaveLength(3);
    expect(bruteForceMinimumTransfers([...balances.values()])).toBe(3);
  });

  it("returns nothing when everyone is already square, and ignores unshared expenses", () => {
    expect(settleUp(new Map([["Aarav", 0]]))).toEqual([]);
    const lonely = computeBalances(
      [{ id: "x", paidBy: "Aarav", sharedBy: [], amount: "10" }],
      "INR",
    );
    expect(lonely.size).toBe(0);
  });

  it("property: balances always sum to exactly zero", () => {
    fc.assert(
      fc.property(fc.array(expenseArbitrary, { maxLength: 30 }), (expenses) => {
        const total = [...computeBalances(expenses, "INR").values()].reduce((a, b) => a + b, 0);
        expect(total).toBe(0);
      }),
    );
  });

  it("property: transfers settle everyone, with the same count as the brute-force oracle", () => {
    fc.assert(
      fc.property(fc.array(expenseArbitrary, { minLength: 1, maxLength: 12 }), (expenses) => {
        const balances = computeBalances(expenses, "INR");
        const transfers = settleUp(balances);
        expect([...applyTransfers(balances, transfers).values()].every((u) => u === 0)).toBe(true);
        expect(transfers.every((transfer) => transfer.units > 0)).toBe(true);
        expect(transfers).toHaveLength(bruteForceMinimumTransfers([...balances.values()]));
      }),
      { numRuns: 300 },
    );
  });

  it("falls back to greedy for very large groups and still settles everyone", () => {
    const size = EXACT_SEARCH_LIMIT + 3;
    const balances = new Map<string, number>();
    for (let index = 0; index < size; index += 1) {
      balances.set(`person-${index}`, index < size - 1 ? 100 : -100 * (size - 1));
    }
    const transfers = settleUp(balances);
    expect(transfers).toHaveLength(size - 1);
    expect([...applyTransfers(balances, transfers).values()].every((units) => units === 0)).toBe(
      true,
    );
  });
});
