import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sumAmounts } from "../money/money";
import { CATEGORIES } from "../receipt/types";
import { buildCsv, escapeCell, taxIdText } from "./csv";
import { buildTotals, type ReportRow } from "./totals";

const row = (overrides: Partial<ReportRow>): ReportRow => ({
  id: "r1",
  merchant: "Café Einstein",
  date: "2026-03-09",
  category: "meals",
  originalTotal: "23.80",
  originalCurrency: "EUR",
  originalTax: null,
  rate: "106.1745",
  rateDate: "2026-03-09",
  convertedTotal: "2526.95",
  counted: true,
  flags: [],
  ...overrides,
});

const rows: ReportRow[] = [
  row({}),
  row({ id: "r2", category: "travel", date: "2026-03-16", convertedTotal: "41000.00" }),
  row({ id: "r3", counted: false, convertedTotal: "999.00", flags: ["Blurry"] }),
  row({ id: "r4", convertedTotal: null }),
];

describe("report totals (judge test 6: the report adds up)", () => {
  it("counts only trusted rows and lists the rest with a reason", () => {
    const totals = buildTotals(rows, "INR");
    expect(totals.grandTotal).toBe("43526.95");
    expect(totals.countedRows).toBe(2);
    expect(totals.excludedRows).toEqual([
      { id: "r3", reason: "Low-confidence amount waiting for confirmation" },
      { id: "r4", reason: "Amount could not be converted yet" },
    ]);
    expect(totals.byCategory).toEqual({ meals: "2526.95", travel: "41000.00" });
    expect(totals.byWeek).toEqual({ "2026-03-09": "2526.95", "2026-03-16": "41000.00" });
  });

  it("updates when a person confirms a field (judge test 4)", () => {
    const confirmed = rows.map((item) => (item.id === "r3" ? { ...item, counted: true } : item));
    expect(buildTotals(confirmed, "INR").grandTotal).toBe("44525.95");
  });

  it("puts uncategorised and undated rows in 'other' and 'undated'", () => {
    const totals = buildTotals([row({ category: null, date: null })], "INR");
    expect(totals.byCategory).toEqual({ other: "2526.95" });
    expect(totals.byWeek).toEqual({ undated: "2526.95" });
  });

  it("property: category totals and weekly totals each reconcile to the grand total", () => {
    const rowArbitrary = fc.record({
      paise: fc.integer({ min: 0, max: 10_000_000 }),
      category: fc.constantFrom(...CATEGORIES),
      day: fc.integer({ min: 1, max: 28 }),
      counted: fc.boolean(),
    });
    fc.assert(
      fc.property(fc.array(rowArbitrary, { maxLength: 40 }), (generated) => {
        const reportRows = generated.map((item, index) =>
          row({
            id: `r${index}`,
            category: item.category,
            date: `2026-03-${String(item.day).padStart(2, "0")}`,
            convertedTotal: (item.paise / 100).toFixed(2),
            counted: item.counted,
          }),
        );
        const totals = buildTotals(reportRows, "INR");
        const grand = totals.grandTotal;
        expect(sumAmounts(Object.values(totals.byCategory)).toFixed(2)).toBe(grand);
        expect(sumAmounts(Object.values(totals.byWeek)).toFixed(2)).toBe(grand);
      }),
    );
  });
});

describe("CSV export (must-have 7)", () => {
  it("escapes spreadsheet formulas but keeps negative numbers as numbers", () => {
    expect(escapeCell('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(escapeCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(escapeCell("-15.00")).toBe("-15.00");
    expect(escapeCell("-cmd")).toBe("'-cmd");
    expect(escapeCell("Kaffee, groß")).toBe('"Kaffee, groß"');
  });

  it("has a header, one line per receipt and a reconciliation footer", () => {
    const csv = buildCsv(rows, buildTotals(rows, "INR"));
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toContain("Amount (INR)");
    expect(lines).toHaveLength(1 + rows.length + 3);
    expect(lines.at(-2)).toBe("Total of 2 counted receipts,,,,,,,,43526.95,,,,,,,");
    expect(lines.at(-1)).toBe("Receipts left out until reviewed: 2,,,,,,,,,,,,,,,");
    expect(csv).toContain("no (needs review),Blurry");
    expect(
      lines[0]?.endsWith(",Flags,Policy,Tax (original currency),Attendees,Tax ID,Billable to"),
    ).toBe(true);
  });

  it("names each tax number found, and marks one whose check digit is wrong", () => {
    const taxIds = [
      { kind: "GSTIN", value: "27AAPFU0939F1ZV", valid: true },
      { kind: "VAT", value: "DE136695978", valid: false },
    ] as const;
    expect(taxIdText(row({ taxIds }))).toBe(
      "GSTIN 27AAPFU0939F1ZV; VAT DE136695978 (check digit wrong)",
    );
    expect(taxIdText(row({}))).toBe("");
  });
});
