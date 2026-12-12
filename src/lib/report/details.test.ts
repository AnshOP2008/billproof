import { describe, expect, it } from "vitest";
import { budgetStatus, detailLines, EMPTY_DETAILS, parseDetails } from "./details";

describe("report details", () => {
  it("keeps valid fields and blanks broken ones instead of failing", () => {
    const parsed = parseDetails({
      preparedBy: "  Asha  ",
      reportFor: "Robotics club",
      purpose: "Tech fest",
      tripStart: "2026-03-01",
      tripEnd: "not a date",
      budget: "abc",
    });
    expect(parsed).toEqual({
      ...EMPTY_DETAILS,
      preparedBy: "Asha",
      reportFor: "Robotics club",
      purpose: "Tech fest",
      tripStart: "2026-03-01",
    });
    expect(parseDetails("garbage")).toEqual(EMPTY_DETAILS);
  });

  it("normalises a typed budget like any other amount", () => {
    expect(parseDetails({ ...EMPTY_DETAILS, budget: "50,000.00" }).budget).toBe("50000");
  });

  it("shows what is left of the budget, in exact decimals", () => {
    expect(budgetStatus("43531.73", "50000", "INR")).toEqual({
      budget: "50000.00",
      left: "6468.27",
      over: false,
      percent: 87,
    });
  });

  it("says by how much the budget is exceeded", () => {
    expect(budgetStatus("120.10", "100", "EUR")).toEqual({
      budget: "100.00",
      left: "20.10",
      over: true,
      percent: 120,
    });
  });

  it("has no budget line when none is set", () => {
    expect(budgetStatus("10", "", "INR")).toBeNull();
    expect(budgetStatus("10", "0", "INR")).toBeNull();
  });

  it("prints only the details that were filled in", () => {
    expect(
      detailLines(
        { ...EMPTY_DETAILS, preparedBy: "Asha", tripEnd: "2026-03-12", budget: "500" },
        "USD",
      ),
    ).toEqual(["Prepared by: Asha", "Dates: ? to 2026-03-12", "Budget: 500.00 USD"]);
    expect(detailLines(EMPTY_DETAILS, "USD")).toEqual([]);
  });
});
