import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sumAmounts } from "../money/money";
import { askRow, TRIP } from "./fixtures";
import { filterRows, listReceipts, rankReceipts, sumReceipts } from "./tools";

describe("Q&A tools", () => {
  it("filters by merchant (partial or fuzzy), category, dates and payer", () => {
    expect(filterRows(TRIP, { merchant: "einstein" }).map((row) => row.id)).toEqual(["cafe"]);
    expect(filterRows(TRIP, { merchant: "Deutche Bahn" }).map((row) => row.id)).toEqual(["train"]);
    expect(filterRows(TRIP, { category: "meals" }).map((row) => row.id)).toEqual(["cafe", "lunch"]);
    expect(filterRows(TRIP, { from: "2026-03-08", to: "2026-03-08" })).toHaveLength(1);
    expect(filterRows(TRIP, { paidBy: " asha " }).map((row) => row.id)).toEqual(["train", "lunch"]);
  });

  it("leaves out uncounted receipts unless asked", () => {
    expect(filterRows(TRIP, {})).toHaveLength(4);
    expect(filterRows(TRIP, { includeUncounted: true })).toHaveLength(5);
    expect(filterRows(TRIP, { includeUncounted: true, from: "2026-01-01" })).toHaveLength(4);
  });

  it("sums in exact decimals and names the receipts used", () => {
    const meals = sumReceipts(TRIP, { category: "meals" }, "INR");
    expect(meals).toMatchObject({
      total: "3190.20",
      count: 2,
      average: "1595.10",
      receiptIds: ["cafe", "lunch"],
    });
    expect(sumReceipts(TRIP, { category: "office" }, "INR").average).toBeNull();
    expect(meals.otherCategories).toEqual([]);
    const all = sumReceipts(TRIP, { includeUncounted: true }, "INR");
    expect(all).toMatchObject({ total: "27648.40", count: 4, withoutAmount: 1, groups: [] });
  });

  it("names what other categories come to when the one asked about is empty", () => {
    const travel = sumReceipts(TRIP, { category: "travel", from: "2026-03-09" }, "INR");
    expect(travel).toMatchObject({ total: "0.00", count: 0, receiptIds: [] });
    expect(travel.otherCategories).toEqual([
      { key: "lodging", total: "15951.00", count: 1, receiptIds: ["hotel"] },
      { key: "meals", total: "1063.40", count: 1, receiptIds: ["lunch"] },
    ]);
    expect(sumReceipts(TRIP, { from: "2027-01-01" }, "INR").otherCategories).toEqual([]);
  });

  it("groups by category, merchant, week, month and payer", () => {
    const byCategory = sumReceipts(TRIP, { groupBy: "category" }, "INR").groups;
    expect(byCategory).toContainEqual({ key: "meals", total: "3190.20", count: 2 });
    expect(sumReceipts(TRIP, { groupBy: "week" }, "INR").groups.map((g) => g.key)).toEqual([
      "week of 2026-03-02",
      "week of 2026-03-09",
    ]);
    expect(sumReceipts(TRIP, { groupBy: "month" }, "INR").groups).toEqual([
      { key: "2026-03", total: "27648.40", count: 4 },
    ]);
    const byPayer = sumReceipts(TRIP, { groupBy: "paidBy" }, "INR").groups;
    expect(byPayer.map((group) => group.key)).toEqual(["not set", "Asha", "Ravi"]);
    const odd = [askRow("x", { merchant: null, category: null, date: null })];
    expect(sumReceipts(odd, { groupBy: "merchant" }, "INR").groups[0]?.key).toBe(
      "Unknown merchant",
    );
    expect(sumReceipts(odd, { groupBy: "category" }, "INR").groups[0]?.key).toBe("other");
    expect(sumReceipts(odd, { groupBy: "week" }, "INR").groups[0]?.key).toBe("undated");
    expect(sumReceipts(odd, { groupBy: "month" }, "INR").groups[0]?.key).toBe("undated");
  });

  it("ranks by amount or date", () => {
    const top = rankReceipts(TRIP, { order: "largest", limit: 1 }).receipts;
    expect(top[0]).toMatchObject({ id: "hotel", amount: "15951.00", original: "150.00 EUR" });
    expect(rankReceipts(TRIP, { order: "smallest" }).receipts[0]?.id).toBe("lunch");
    expect(rankReceipts(TRIP, { order: "latest" }).receipts[0]?.date).toBe("2026-03-09");
    expect(rankReceipts(TRIP, { order: "earliest", includeUncounted: true }).receipts).toHaveLength(
      3,
    );
  });

  it("lists at most 25 receipts but counts them all", () => {
    const many = Array.from({ length: 30 }, (_, index) => askRow(`r${index}`));
    const listed = listReceipts(many, {});
    expect(listed.count).toBe(30);
    expect(listed.receipts).toHaveLength(25);
    const noOriginal = listReceipts([askRow("n", { originalAmount: null })], {});
    expect(noOriginal.receipts[0]?.original).toBeNull();
  });

  it("a grouped sum always adds up to the ungrouped total", () => {
    const amount = fc.integer({ min: 0, max: 10_000_000 }).map((cents) => (cents / 100).toFixed(2));
    fc.assert(
      fc.property(fc.array(amount, { maxLength: 40 }), (amounts) => {
        const rows = amounts.map((value, index) =>
          askRow(`r${index}`, { amount: value, category: index % 2 === 0 ? "meals" : "travel" }),
        );
        const grouped = sumReceipts(rows, { groupBy: "category" }, "INR");
        const fromGroups = sumAmounts(grouped.groups.map((group) => group.total));
        expect(fromGroups.toFixed(2)).toBe(grouped.total);
      }),
    );
  });
});
