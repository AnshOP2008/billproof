import { describe, expect, it } from "vitest";
import { parsePeople, validateSplit } from "./people";

describe("names for split costs", () => {
  it("trims, collapses spaces and drops repeats regardless of case", () => {
    expect(parsePeople(" Asha ,  Ravi  Kumar, asha,, ")).toEqual({
      ok: true,
      value: ["Asha", "Ravi Kumar"],
    });
  });

  it("rejects too many or too long names", () => {
    expect(parsePeople(Array.from({ length: 13 }, (_, i) => `P${i}`).join(","))).toEqual({
      ok: false,
      error: "Up to 12 people",
    });
    expect(parsePeople("x".repeat(41)).ok).toBe(false);
  });

  it("needs exactly one payer once a receipt is shared", () => {
    expect(validateSplit("Asha", "Asha, Ravi")).toEqual({
      ok: true,
      value: { paidBy: "Asha", sharedBy: ["Asha", "Ravi"] },
    });
    expect(validateSplit("", "")).toEqual({ ok: true, value: { paidBy: null, sharedBy: [] } });
    expect(validateSplit("", "Ravi")).toEqual({
      ok: false,
      error: "Say who paid before splitting",
    });
    expect(validateSplit("Asha, Ravi", "")).toEqual({
      ok: false,
      error: "One person paid: enter a single name",
    });
    expect(validateSplit("x".repeat(41), "").ok).toBe(false);
    expect(validateSplit("Asha", "x".repeat(41)).ok).toBe(false);
  });
});
