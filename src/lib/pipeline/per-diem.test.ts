import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { auditNotes, PER_DIEM_DAY_NOTE } from "../receipt/audit";
import { buildReport } from "./build-report";
import { perDiemOverlap, perDiemRecord, type PerDiemInput } from "./per-diem";

const NOW = new Date("2026-12-12T10:00:00Z");
const TRIP: PerDiemInput = {
  place: "Munich",
  first: "2026-03-09",
  last: "2026-03-12",
  rate: "28",
  currency: "EUR",
};

describe("per diem entries", () => {
  it("count both end days, work out the total in code and file it under Meals", () => {
    const result = perDiemRecord("p1", TRIP, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fileName).toBe("Per diem: Munich");
    expect(result.value.perDiem).toEqual({
      first: "2026-03-09",
      last: "2026-03-12",
      days: 4,
      rate: "28",
    });
    expect(result.value.corrections).toMatchObject({
      total: "112",
      category: "meals",
      date: "2026-03-09",
    });
    const report = buildReport([result.value], new Map(), "EUR");
    expect(report.rows[0]).toMatchObject({ convertedTotal: "112.00", counted: true });
    expect(report.rows[0]?.flags).toContain("Per diem: 4 days at 28 EUR/day, worked out in code");
    expect(report.totals.byCategory).toMatchObject({ meals: "112.00" });
  });

  it("say day, not days, for one day, and round to the currency's minor unit", () => {
    const one = perDiemRecord(
      "p2",
      { ...TRIP, last: TRIP.first, rate: "2500.5", currency: "INR" },
      NOW,
    );
    expect(one.ok && one.value.corrections.total).toBe("2500.5");
    if (!one.ok || one.value.perDiem === undefined) return;
    const report = buildReport([one.value], new Map(), "INR");
    expect(report.rows[0]?.flags).toContain(
      "Per diem: 1 day at 2500.5 INR/day, worked out in code",
    );
    const yen = perDiemRecord("p3", { ...TRIP, rate: "4500.4", currency: "JPY" }, NOW);
    expect(yen.ok && yen.value.corrections.total).toBe("18002");
  });

  it("refuse a missing place, reversed or too many days, a bad rate and a future date", () => {
    const bad = perDiemRecord("p4", { ...TRIP, place: " ", last: "2026-03-01", rate: "0" }, NOW);
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.error).toContain("Place");
    expect(bad.error).toContain("last day is before the first");
    expect(bad.error).toContain("Rate per day");
    expect(perDiemRecord("p5", { ...TRIP, first: "", last: "" }, NOW).ok).toBe(false);
    expect(perDiemRecord("p6", { ...TRIP, last: "2026-07-01" }, NOW).ok).toBe(false);
    expect(perDiemRecord("p7", { ...TRIP, first: "2099-01-01", last: "2099-01-02" }, NOW).ok).toBe(
      false,
    );
  });

  it("point out a meal receipt on a day the per diem already covers", () => {
    const covered = [{ first: "2026-03-09", last: "2026-03-12", days: 4, rate: "28" }];
    expect(perDiemOverlap("2026-03-09", covered)).toBe(true);
    expect(perDiemOverlap("2026-03-12", covered)).toBe(true);
    expect(perDiemOverlap("2026-03-13", covered)).toBe(false);
    const notes = auditNotes(
      [
        {
          id: "meal",
          title: "dinner.jpg",
          merchant: "Gasthaus",
          date: "2026-03-10",
          declared: false,
          mealOnPerDiemDay: true,
        },
      ],
      [],
      { start: "", end: "" },
    );
    expect(notes.get("meal")).toEqual([PER_DIEM_DAY_NOTE]);
  });

  it("always equal days × rate rounded to cents", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 89 }),
        fc.integer({ min: 1, max: 999_999 }),
        (extraDays, cents) => {
          const last = new Date(Date.UTC(2026, 0, 1 + extraDays)).toISOString().slice(0, 10);
          const rate = (cents / 100).toFixed(2);
          const result = perDiemRecord("q", { ...TRIP, first: "2026-01-01", last, rate }, NOW);
          expect(result.ok).toBe(true);
          if (!result.ok) return;
          expect(result.value.perDiem?.days).toBe(extraDays + 1);
          expect(Number(result.value.corrections.total)).toBe(((extraDays + 1) * cents) / 100);
        },
      ),
    );
  });
});
