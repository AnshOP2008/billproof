import { describe, expect, it } from "vitest";
import { germanReceipt } from "../extract/fixtures";
import { normaliseExtraction } from "../extract/normalise";
import { TEST_TODAY } from "./fixtures";
import { containsAmount, containsDate, containsMerchant, foundByOcr } from "./ocr-match";
import { needsSecondRead, verifyReading } from "./verify";

const OCR_TEXT = `Café Einstein
Unter den Linden 42
Datum: 07.03.2026 13:42
1 Schnitzel 14,50
1 Apfelschorle 5,50
MwSt 19% 3,80
SUMME EUR 23,80`;

const read = (overrides = {}) => normaliseExtraction(germanReceipt(overrides), TEST_TODAY);

describe("OCR cross-check (Use of AI: verification in code)", () => {
  it("finds amounts by value whatever the separators", () => {
    expect(containsAmount(OCR_TEXT, "23.8")).toBe(true);
    expect(containsAmount("Total 1.234,56", "1234.56")).toBe(true);
    expect(containsAmount(OCR_TEXT, "99.99")).toBe(false);
  });

  it("finds dates in printed, European, US and Japanese forms", () => {
    expect(containsDate(OCR_TEXT, "2026-03-07", null)).toBe(true);
    expect(containsDate("2026年3月7日", "2026-03-07", null)).toBe(true);
    expect(containsDate("03/07/2026", "2026-03-07", null)).toBe(true);
    expect(containsDate("8 Mar", "2026-03-07", "07 Mär 26")).toBe(false);
  });

  it("finds a merchant when most of its words appear", () => {
    expect(containsMerchant(OCR_TEXT, "Café Einstein Berlin GmbH")).toBe(true);
    expect(containsMerchant("ローソン 新宿", "ローソン")).toBe(true);
    expect(containsMerchant(OCR_TEXT, "Starbucks Coffee")).toBe(false);
    expect(containsMerchant("A1", "A1")).toBe(true);
  });

  it("checks the currency by its printed marks, and skips what OCR cannot confirm", () => {
    const reading = read();
    expect(foundByOcr(OCR_TEXT, "currency", reading.fields.currency)).toBe(true);
    expect(foundByOcr("TOTAL 23.80", "currency", reading.fields.currency)).toBeUndefined();
    expect(foundByOcr(OCR_TEXT, "category", reading.fields.category)).toBeUndefined();
    const missing = read({ total: { text: null, legibility: "unreadable" } });
    expect(foundByOcr(OCR_TEXT, "total", missing.fields.total)).toBeUndefined();
  });
});

describe("computed confidence (must-have 5)", () => {
  it("is high for a clear receipt that OCR and arithmetic both confirm", () => {
    const verification = verifyReading({ read: read(), ocrText: OCR_TEXT, secondRead: null });
    expect(verification.totals.status).toBe("match");
    expect(verification.fields.total.level).toBe("high");
    expect(verification.fields.total.reasons).toContain("Also found by the independent OCR read");
    expect(needsSecondRead(verification)).toBe(false);
  });

  it("is low for an invented total that is printed nowhere and does not add up", () => {
    const invented = read({ total: { text: "32,80", legibility: "clear" } });
    const verification = verifyReading({ read: invented, ocrText: OCR_TEXT, secondRead: null });
    expect(verification.totals.status).toBe("mismatch");
    expect(verification.fields.total.level).toBe("low");
    expect(needsSecondRead(verification)).toBe(true);
  });

  it("uses a second model's reading: agreement noted, disagreement drops to low", () => {
    const agree = verifyReading({ read: read(), ocrText: null, secondRead: read() });
    expect(agree.fields.total.reasons).toContain("A second model read the same value");
    expect(agree.fields.merchant.reasons).toContain("A second model read the same value");
    const other = read({
      total: { text: "28,30", legibility: "clear" },
      date: { text: "2026-03-08", legibility: "clear" },
      merchant: { text: "Galeria Kaufhof", legibility: "clear" },
    });
    const disagree = verifyReading({ read: read(), ocrText: null, secondRead: other });
    expect(disagree.fields.total.level).toBe("low");
    expect(disagree.fields.date.level).toBe("low");
    expect(disagree.fields.merchant.level).toBe("low");
  });

  it("treats a second read that found nothing as disagreement, and checks with an unknown currency", () => {
    const blank = read({
      total: { text: null, legibility: "unreadable" },
      tax: { text: null, legibility: "unreadable" },
    });
    const unknownCurrency = read({ currency: { text: "??", legibility: "partial" } });
    const verification = verifyReading({
      read: unknownCurrency,
      ocrText: null,
      secondRead: blank,
    });
    expect(verification.fields.total.level).toBe("low");
    expect(verification.totals.status).toBe("match");
  });
});

describe("date checked against the printed digits", () => {
  const dated = (text: string, printedDate: string) =>
    verifyReading({
      read: read({ date: { text, legibility: "clear" }, printedDate }),
      ocrText: null,
      secondRead: null,
    }).fields.date;

  it("keeps a date read in the local order", () => {
    expect(dated("2026-03-07", "07.03.2026").level).toBe("high");
  });

  it("asks for a check when a euro receipt's two-way date was read month-first", () => {
    const date = dated("2026-07-03", "07/03/2026");
    expect(date.level).toBe("medium");
    expect(date.reasons).toContain(
      "The printed date could be day-first or month-first: check the order",
    );
  });

  it("holds out a date that matches no reading of the printed one", () => {
    const date = dated("2026-03-17", "07.03.2026");
    expect(date.level).toBe("low");
    expect(date.reasons).toContain("It does not match the date printed on the receipt");
  });
});
