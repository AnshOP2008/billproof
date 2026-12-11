import { describe, expect, it } from "vitest";
import { toBars } from "./bars";

describe("spend chart bars", () => {
  it("scales each bar to the largest amount", () => {
    expect(
      toBars([
        { label: "Meals", amount: "50.00" },
        { label: "Travel", amount: "200.00" },
      ]),
    ).toEqual([
      { label: "Meals", amount: "50.00", percent: 25 },
      { label: "Travel", amount: "200.00", percent: 100 },
    ]);
  });

  it("draws nothing for empty or all-zero data", () => {
    expect(toBars([])).toEqual([]);
    expect(toBars([{ label: "Meals", amount: "0.00" }])[0]?.percent).toBe(0);
  });
});
