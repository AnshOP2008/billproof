import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { RateQuote } from "../fx/frankfurter";
import { sumAmounts } from "../money/money";
import { buildReport, neededRates, rateKey } from "./build-report";
import { readRecord, TEST_TODAY } from "./fixtures";
import { validateCorrection, withConfirmation, withCorrection, withStep } from "./record";
import { effectiveField } from "./record";

const EUR_TO_INR: RateQuote = { base: "EUR", quote: "INR", date: "2026-03-06", rate: "90.5" };
const RATES = new Map([[rateKey("EUR", "INR", "2026-03-07"), EUR_TO_INR]]);

describe("conversion at each receipt's own date (must-have 3)", () => {
  it("asks for one rate per currency and date, none for the report currency", () => {
    const records = [
      readRecord("a"),
      readRecord("b"),
      readRecord("c", { currency: { text: "INR", legibility: "clear" } }),
    ];
    expect(neededRates(records, "INR")).toEqual([
      { base: "EUR", quote: "INR", date: "2026-03-07" },
    ]);
  });

  it("converts with the API's rate and records the rate date it used", () => {
    const report = buildReport([readRecord("a")], RATES, "INR");
    expect(report.rows[0]).toMatchObject({
      originalTotal: "23.8",
      rate: "90.5",
      rateDate: "2026-03-06",
      convertedTotal: "2153.90",
      counted: true,
    });
    expect(report.totals.grandTotal).toBe("2153.90");
  });

  it("leaves a row out, with a reason, until its rate is known", () => {
    const report = buildReport([readRecord("a")], new Map(), "INR");
    expect(report.rows[0]?.convertedTotal).toBeNull();
    expect(report.issues.get("a")?.map((issue) => issue.kind)).toContain("no_rate");
    expect(report.totals.excludedRows).toHaveLength(1);
  });
});

describe("judge test 2: a blurry or cropped receipt is flagged, not guessed", () => {
  it("lists only the unreadable flag and counts nothing", () => {
    const blurry = readRecord(
      "blur",
      {},
      {
        quality: { verdict: "blurry", blurScore: 12, contrast: 50, reason: "Too blurry" },
        read: null,
        verification: null,
      },
    );
    const report = buildReport([blurry], RATES, "INR");
    expect(report.issues.get("blur")).toEqual([
      { kind: "unreadable", message: "Unreadable: Too blurry. Nothing was guessed." },
    ]);
    expect(report.rows[0]).toMatchObject({ originalTotal: null, counted: false });
  });

  it("flags missing fields, a failed read and a non-receipt", () => {
    const missing = readRecord("m", { total: { text: null, legibility: "unreadable" } });
    const failed = withStep(readRecord("f", {}, { read: null }), {
      id: "read",
      status: "failed",
      detail: "every provider is busy",
    });
    const notReceipt = readRecord("n", { isReceipt: false });
    const unopened = readRecord(
      "u",
      {},
      {
        quality: null,
        read: null,
        steps: [{ id: "quality", status: "failed", detail: "File is larger than 25 MB" }],
      },
    );
    expect(buildReport([unopened], RATES, "INR").issues.get("u")?.[0]?.message).toBe(
      "Could not open the file: File is larger than 25 MB",
    );
    const report = buildReport([missing, failed, notReceipt], RATES, "INR");
    expect(report.issues.get("m")?.[0]).toMatchObject({ kind: "missing", field: "total" });
    expect(report.issues.get("f")?.[0]?.kind).toBe("read_failed");
    expect(report.issues.get("n")?.[0]?.kind).toBe("not_receipt");
  });

  it("flags an impossible value and a total that does not add up", () => {
    const record = readRecord("x", {
      currency: { text: "EURO", legibility: "clear" },
      total: { text: "30,00", legibility: "clear" },
    });
    const kinds = buildReport([record], RATES, "INR")
      .issues.get("x")
      ?.map((issue) => issue.kind);
    expect(kinds).toEqual(expect.arrayContaining(["invalid", "totals_mismatch", "low_confidence"]));
  });
});

describe("judge test 3: the same receipt twice gives a duplicate warning", () => {
  it("warns on both copies and counts the amount once", () => {
    const report = buildReport(
      [readRecord("a"), readRecord("a2", {}, { sha256: "a".padEnd(64, "0") })],
      RATES,
      "INR",
    );
    expect(report.issues.get("a")?.some((issue) => issue.relatedId === "a2")).toBe(true);
    expect(report.issues.get("a2")).toContainEqual({
      kind: "duplicate",
      message:
        "Possible duplicate: The same file was uploaded twice. Left out of the total until you choose.",
      relatedId: "a",
      heldOut: true,
    });
    expect(report.totals.countedRows).toBe(1);
    expect(report.totals.excludedRows[0]?.reason).toBe("The same file was uploaded twice");
  });

  it("counts both when a person says they are different receipts", () => {
    const kept = readRecord("b", {}, { sha256: "a".padEnd(64, "0"), keepDespiteDuplicate: true });
    const report = buildReport([readRecord("a"), kept], RATES, "INR");
    expect(report.totals.countedRows).toBe(2);
    expect(report.issues.get("b")?.[0]?.message).toMatch(/You kept both\.$/);
    expect(report.issues.get("a")?.[0]?.message).toMatch(/This copy is counted\.$/);
  });
});

describe("judge test 4: correcting a field by hand updates the report and totals", () => {
  it("uses the corrected total at once", () => {
    const corrected = withCorrection(readRecord("a"), "total", "100");
    const report = buildReport([corrected], RATES, "INR");
    expect(report.rows[0]?.convertedTotal).toBe("9050.00");
    expect(effectiveField(corrected, "total")).toMatchObject({
      level: "high",
      source: "corrected",
    });
  });

  it("counts a low-confidence total only once a person confirms it", () => {
    const doubtful = readRecord("a", { total: { text: "23,80", legibility: "unreadable" } });
    expect(buildReport([doubtful], RATES, "INR").totals.countedRows).toBe(0);
    const confirmed = withConfirmation(withConfirmation(doubtful, "total"), "total");
    expect(confirmed.confirmed).toEqual(["total"]);
    expect(buildReport([confirmed], RATES, "INR").totals.countedRows).toBe(1);
  });

  it("validates typed corrections with the same rules as the model's reading", () => {
    expect(validateCorrection("total", " 1.234,50 ", TEST_TODAY)).toEqual({
      ok: true,
      value: "1234.5",
    });
    expect(validateCorrection("date", "2099-01-01", TEST_TODAY).ok).toBe(false);
    expect(validateCorrection("currency", "", TEST_TODAY)).toEqual({
      ok: false,
      error: "Enter a value",
    });
    expect(validateCorrection("merchant", "x".repeat(121), TEST_TODAY).ok).toBe(false);
    expect(validateCorrection("category", "meals", TEST_TODAY).ok).toBe(true);
    expect(validateCorrection("tax", "1,90", TEST_TODAY).ok).toBe(true);
  });

  it("keeps the agent steps in pipeline order", () => {
    const record = withStep(
      withStep(readRecord("a"), { id: "convert", status: "done", detail: "" }),
      {
        id: "quality",
        status: "done",
        detail: "",
      },
    );
    expect(record.steps.map((step) => step.id)).toEqual(["quality", "convert"]);
  });
});

describe("judge test 6: the report adds up", () => {
  it("grand total always equals the sum of counted rows (property)", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 10_000_000 }), { maxLength: 25 }), (cents) => {
        const records = cents.map((amount, index) =>
          withCorrection(
            readRecord(`r${index}`, { lineItems: [] }),
            "total",
            (amount / 100).toFixed(2),
          ),
        );
        const report = buildReport(records, RATES, "INR");
        const counted = report.rows
          .filter((row) => row.counted)
          .map((row) => row.convertedTotal ?? "0");
        expect(sumAmounts(counted).toFixed(2)).toBe(report.totals.grandTotal);
      }),
    );
  });
});
