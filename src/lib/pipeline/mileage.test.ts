import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildReport } from "./build-report";
import { mileageRecord, type MileageInput } from "./mileage";

const NOW = new Date("2026-12-12T10:00:00Z");
const TRIP: MileageInput = {
  from: "Office",
  to: "Client site",
  date: "2026-12-01",
  distance: "42",
  unit: "km",
  rate: "0.30",
  currency: "EUR",
};

describe("mileage entries", () => {
  it("work out the total in code and are marked on the row", () => {
    const result = mileageRecord("m1", TRIP, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fileName).toBe("Mileage: Office → Client site");
    expect(result.value.corrections).toMatchObject({ total: "12.6", category: "local_transport" });
    const report = buildReport([result.value], new Map(), "EUR");
    expect(report.rows[0]).toMatchObject({ convertedTotal: "12.60", counted: true });
    expect(report.rows[0]?.flags).toContain("Mileage: 42 km at 0.3 EUR/km, worked out in code");
  });

  it("round to the currency's minor unit", () => {
    const miles = mileageRecord(
      "m2",
      { ...TRIP, distance: "12.5", unit: "mi", rate: "0.655", currency: "USD" },
      NOW,
    );
    expect(miles.ok && miles.value.corrections.total).toBe("8.19");
    const yen = mileageRecord(
      "m3",
      { ...TRIP, distance: "10", rate: "37.5", currency: "JPY" },
      NOW,
    );
    expect(yen.ok && yen.value.corrections.total).toBe("375");
  });

  it("refuse a missing route, a zero or huge distance, and a bad rate, saying why", () => {
    const bad = mileageRecord(
      "m4",
      { ...TRIP, from: " ", to: "", distance: "0", rate: "abc" },
      NOW,
    );
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.error).toContain("Distance");
    expect(bad.error).toContain("Rate");
    expect(bad.error).toContain("Route");
    expect(mileageRecord("m5", { ...TRIP, distance: "20000" }, NOW).ok).toBe(false);
    expect(mileageRecord("m6", { ...TRIP, date: "2099-01-01" }, NOW).ok).toBe(false);
  });

  it("always equal distance × rate rounded to cents", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 99_999 }),
        fc.integer({ min: 1, max: 9_999 }),
        (tenths, milli) => {
          const distance = (tenths / 10).toFixed(1);
          const rate = (milli / 1000).toFixed(3);
          const result = mileageRecord("p", { ...TRIP, distance, rate }, NOW);
          expect(result.ok).toBe(true);
          if (!result.ok) return;
          const exact = (BigInt(tenths) * BigInt(milli) * 100n + 5000n) / 10000n;
          expect(Number(result.value.corrections.total)).toBe(Number(exact) / 100);
        },
      ),
    );
  });
});
