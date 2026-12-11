import { describe, expect, it } from "vitest";
import { daysBetween, isIsoDate, localIsoDate, weekStart } from "./dates";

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

  it("gives the device's own calendar date, zero-padded", () => {
    expect(localIsoDate(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
    expect(localIsoDate(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });
});
