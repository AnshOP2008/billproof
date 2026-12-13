import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { translate } from "@/lib/i18n/catalogue";
import { changeKey, changePercent, compareCategories, type CategoryChange } from "./compare";

const describeChange = (change: CategoryChange) =>
  translate("en", changeKey(change), { percent: changePercent(change) });

describe("comparing with the last report", () => {
  it("says how each category moved, in exact percentages", () => {
    const changes = compareCategories(
      { meals: "1200.00", lodging: "5000.00", travel: "300.00" },
      { meals: "1000.00", lodging: "5000.00", local_transport: "845.25" },
    );
    expect(changes.map((change) => [change.category, describeChange(change)])).toEqual([
      ["travel", "new this time"],
      ["local_transport", "none this time"],
      ["lodging", "unchanged"],
      ["meals", "up 20%"],
    ]);
    expect(changes.find((change) => change.category === "local_transport")).toMatchObject({
      now: "0",
      before: "845.25",
      percent: -100,
      direction: "down",
    });
  });

  it("rounds to a whole percent and marks a fall as down", () => {
    const [meals] = compareCategories({ meals: "950.00" }, { meals: "1000.00" });
    expect(meals).toMatchObject({ percent: -5, direction: "down" });
    expect(meals === undefined ? "" : describeChange(meals)).toBe("down 5%");
    expect(compareCategories({}, {})).toEqual([]);
  });

  it("always points the same way as the amounts", () => {
    const amount = fc.integer({ min: 0, max: 1_000_000 }).map((cents) => (cents / 100).toFixed(2));
    fc.assert(
      fc.property(amount, amount, (now, before) => {
        const [change] = compareCategories({ meals: now }, { meals: before });
        const sign = Math.sign(Number(now) - Number(before));
        const expected = { 1: "up", [-1]: "down", 0: "same" }[sign];
        expect(change?.direction).toBe(expected);
      }),
    );
  });
});
