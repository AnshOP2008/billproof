import { describe, expect, it } from "vitest";
import { daysBetween, isIsoDate, weekStart } from "./dates";

describe("dates", () => {
  it("accepts real calendar dates only", () => {
    expect(isIsoDate("2026-03-07")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("07/03/2026")).toBe(false);
  });

  it("counts whole days between dates in either direction", () => {
    expect(daysBetween("2026-03-07", "2026-03-08")).toBe(1);
    expect(daysBetween("2026-03-08", "2026-03-07")).toBe(-1);
    expect(daysBetween("2026-03-29", "2026-03-30")).toBe(1);
  });

  it("finds the Monday that starts each ISO week", () => {
    expect(weekStart("2026-03-09")).toBe("2026-03-09");
    expect(weekStart("2026-03-15")).toBe("2026-03-09");
    expect(weekStart("2026-03-16")).toBe("2026-03-16");
  });
});
