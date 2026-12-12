import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sumAmounts } from "../money/money";
import { accountingCsv, formatDate, plainText } from "./accounting";
import { splitCsv } from "../statement/csv-rows";
import type { ReportRow } from "./totals";

function row(id: string, overrides: Partial<ReportRow> = {}): ReportRow {
  return {
    id,
    merchant: 'Gasthaus, Zum "Löwen"',
    date: "2026-03-05",
    category: "meals",
    originalTotal: "59.10",
    originalCurrency: "EUR",
    originalTax: null,
    rate: "106.61",
    rateDate: "2026-03-05",
    convertedTotal: "6300.65",
    counted: true,
    flags: [],
    ...overrides,
  };
}

describe("accounting export", () => {
  it("writes QuickBooks' three columns with money out negative and plain text", () => {
    const file = accountingCsv(
      [
        row("aaaaaaaa-1"),
        row("b", { counted: false }),
        row("c", { convertedTotal: "1323", originalTotal: "59.1" }),
      ],
      "INR",
      "quickbooks",
      "day-first",
    );
    expect(file.csv).toBe(
      "Date,Description,Amount\r\n" +
        "05/03/2026,Meals: Gasthaus Zum Löwen (59.10 EUR),-6300.65\r\n" +
        "05/03/2026,Meals: Gasthaus Zum Löwen (59.10 EUR),-1323.00\r\n",
    );
    expect(file.lines).toBe(2);
  });

  it("writes Xero's statement columns, month-first when asked, and lists undated expenses", () => {
    const file = accountingCsv(
      [row("aaaaaaaa-1", { category: null, merchant: null }), row("u", { date: null })],
      "JPY",
      "xero",
      "month-first",
    );
    expect(splitCsv(file.csv)).toEqual([
      ["Date", "Amount", "Payee", "Description", "Reference"],
      ["03/05/2026", "-6301", "", "Expense: Unknown merchant (59.10 EUR)", "aaaaaaaa"],
    ]);
    expect(file.undated).toEqual(["u"]);
    expect(formatDate("2026-12-01", "day-first")).toBe("01/12/2026");
    expect(plainText(' a;\t"b"\r\n c ')).toBe("a b c");
  });

  it("adds up to minus the report's counted total, for any amounts", () => {
    const amount = fc.integer({ min: 1, max: 10_000_000 }).map((cents) => (cents / 100).toFixed(2));
    fc.assert(
      fc.property(fc.array(amount, { maxLength: 20 }), (totals) => {
        const rows = totals.map((total, index) => row(String(index), { convertedTotal: total }));
        const file = accountingCsv(rows, "EUR", "quickbooks", "day-first");
        const amounts = splitCsv(file.csv)
          .slice(1)
          .map((cells) => cells[2] ?? "");
        expect(sumAmounts(amounts).negated().toFixed(2)).toBe(sumAmounts(totals).toFixed(2));
      }),
    );
  });
});
