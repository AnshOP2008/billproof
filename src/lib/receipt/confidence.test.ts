import { describe, expect, it } from "vitest";
import { isCountedInTotals, scoreField, type FieldEvidence } from "./confidence";

const clear: FieldEvidence = { hasValue: true, legibility: "clear", formatValid: true };

describe("computed confidence per field (must-have 5)", () => {
  it("is high when the model read it clearly and every check agrees", () => {
    const result = scoreField({ ...clear, ocrFound: true, arithmetic: "match" });
    expect(result.level).toBe("high");
    expect(result.reasons).toContain("Also found by the independent OCR read");
  });

  it("is low with no value at all: nothing is ever invented", () => {
    const result = scoreField({ hasValue: false, legibility: "unreadable", formatValid: false });
    expect(result).toEqual({ level: "low", reasons: ["Not readable on the receipt"] });
  });

  it("drops to low when the arithmetic does not add up", () => {
    expect(scoreField({ ...clear, arithmetic: "mismatch" }).level).toBe("low");
  });

  it("is low when the model saw the field but could not read it", () => {
    expect(scoreField({ ...clear, legibility: "unreadable" }).level).toBe("low");
  });

  it("notes when a second model read the same value", () => {
    const result = scoreField({ ...clear, secondReadAgrees: true });
    expect(result.reasons).toContain("A second model read the same value");
  });

  it("drops to low when a second model read disagrees", () => {
    expect(scoreField({ ...clear, secondReadAgrees: false }).level).toBe("low");
  });

  it("drops one level when OCR cannot find the value on the receipt", () => {
    expect(scoreField({ ...clear, ocrFound: false }).level).toBe("medium");
    expect(scoreField({ ...clear, legibility: "partial", ocrFound: false }).level).toBe("low");
  });

  it("lifts a partly legible value to high when OCR and arithmetic both confirm it", () => {
    const evidence: FieldEvidence = {
      ...clear,
      legibility: "partial",
      ocrFound: true,
      arithmetic: "match",
    };
    expect(scoreField(evidence).level).toBe("high");
  });

  it("is low when the value has an impossible format (bad date, unknown currency)", () => {
    expect(scoreField({ ...clear, formatValid: false }).level).toBe("low");
  });
});

describe("never invent a number (guardrail)", () => {
  it("keeps low-confidence values out of totals until a person confirms them", () => {
    expect(isCountedInTotals("high", false)).toBe(true);
    expect(isCountedInTotals("medium", false)).toBe(true);
    expect(isCountedInTotals("low", false)).toBe(false);
    expect(isCountedInTotals("low", true)).toBe(true);
  });
});
