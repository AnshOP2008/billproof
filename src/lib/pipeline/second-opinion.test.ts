import { describe, expect, it } from "vitest";
import { germanReceipt } from "../extract/fixtures";
import { normaliseExtraction } from "../extract/normalise";
import { readRecord, TEST_TODAY } from "./fixtures";
import { withCorrection } from "./record";
import { agreementCount, compareReads } from "./second-opinion";

const reread = (changes: Parameters<typeof germanReceipt>[0]) =>
  normaliseExtraction(germanReceipt(changes), TEST_TODAY);

describe("a second model's opinion", () => {
  it("agrees field by field when both readings match, amounts compared as decimals", () => {
    const comparisons = compareReads(readRecord("a"), reread({}));
    expect(comparisons.every((entry) => entry.agreement === "agree")).toBe(true);
    expect(agreementCount(comparisons)).toEqual({ agree: 6, compared: 6 });
  });

  it("names a field the second model read differently, with both values", () => {
    const comparisons = compareReads(
      readRecord("a"),
      reread({ total: { text: "28,30", legibility: "clear" } }),
    );
    expect(comparisons.find((entry) => entry.field === "total")).toEqual({
      field: "total",
      current: "23.8",
      second: "28.3",
      agreement: "differ",
    });
    expect(agreementCount(comparisons)).toEqual({ agree: 5, compared: 6 });
  });

  it("compares against the person's correction, not the first reading", () => {
    const corrected = withCorrection(readRecord("a"), "total", "28.30");
    const total = compareReads(
      corrected,
      reread({ total: { text: "28,30", legibility: "clear" } }),
    ).find((entry) => entry.field === "total");
    expect(total?.agreement).toBe("agree");
  });

  it("never offers a value the second model could not read cleanly", () => {
    const total = compareReads(
      readRecord("a"),
      reread({ total: { text: "2?,80", legibility: "unreadable" } }),
    ).find((entry) => entry.field === "total");
    expect(total).toMatchObject({ second: null, agreement: "differ" });
    const tax = compareReads(
      readRecord("a", { tax: { text: null, legibility: "unreadable" } }),
      reread({ tax: { text: null, legibility: "unreadable" } }),
    ).find((entry) => entry.field === "tax");
    expect(tax?.agreement).toBe("neither");
  });
});
