import { describe, expect, it } from "vitest";
import type { RateQuote } from "../fx/frankfurter";
import { buildReport, rateKey } from "../pipeline/build-report";
import { readRecord } from "../pipeline/fixtures";
import { withCorrection } from "../pipeline/record";
import { buildCsv } from "./csv";
import { perPerson } from "../receipt/attendees";
import { needsSystemFont, NON_LATIN_NOTE, pdfSafe, pdfTables } from "./pdf-tables";
import { EMPTY_DETAILS } from "./details";
import { buildSummary, type Sharing } from "./summary";

const RATE: RateQuote = { base: "EUR", quote: "INR", date: "2026-03-06", rate: "90.5" };
const RATES = new Map([[rateKey("EUR", "INR", "2026-03-07"), RATE]]);

function tripReport() {
  const records = [
    readRecord("a"),
    withCorrection(
      readRecord("b", { merchant: { text: "Hotel Adlon", legibility: "clear" } }),
      "total",
      "150",
    ),
    readRecord("c", { total: { text: "9,99", legibility: "unreadable" } }),
  ];
  return buildReport(records, RATES, "INR");
}

const titles = new Map([
  ["a", "cafe.jpg"],
  ["b", "hotel.jpg"],
]);
const sharing = new Map<string, Sharing>([
  ["a", { paidBy: "Asha", sharedBy: ["Asha", "Ravi"] }],
  ["b", { paidBy: "Ravi", sharedBy: [] }],
]);
const policyFlags = new Map([["a", ['No alcohol: "Pils 0,5l"']]]);

describe("judge test 6: the exports agree with the totals", () => {
  const report = tripReport();
  const summary = buildSummary({
    report,
    titles,
    sharing,
    generatedOn: "2026-12-12",
    policyFlags,
    auditNotes: new Map(),
    details: EMPTY_DETAILS,
  });

  it("shows the same amounts in the PDF, the CSV and the totals", () => {
    const csvLines = buildCsv(report.rows, report.totals).trim().split("\r\n");
    const csvAmounts = csvLines.slice(1, 1 + report.rows.length).map((line) => line.split(",")[8]);
    const [receipts, byCategory] = pdfTables(summary);
    expect(receipts?.body.map((cells) => cells[6])).toEqual(csvAmounts);
    expect(csvAmounts).toEqual(["2153.90", "13575.00", "904.10"]);
    expect(byCategory?.body.at(-1)).toEqual(["Total", report.totals.grandTotal]);
    expect(report.totals.grandTotal).toBe("15728.90");
    expect(summary.balanced).toBe(true);
    expect(summary.reconciliation[1]).toBe(
      "Re-adding the 2 counted amounts gives 15728.90 INR: matches the report total.",
    );
  });

  it("lists what was left out, who owes whom, and the rate used for each row", () => {
    expect(summary.rows[2]?.original).toBe("9.99 EUR");
    const noCurrency = buildSummary({
      report: buildReport(
        [readRecord("d", { currency: { text: null, legibility: "unreadable" } })],
        RATES,
        "INR",
      ),
      titles,
      sharing,
      generatedOn: "x",
      policyFlags: new Map(),
      auditNotes: new Map(),
      details: EMPTY_DETAILS,
    });
    expect(noCurrency.rows[0]?.original).toBe("23.8");
    expect(summary.excluded).toEqual([
      { title: "c", reason: "Low-confidence amount waiting for confirmation" },
    ]);
    expect(summary.transfers).toEqual([{ from: "Ravi", to: "Asha", amount: "1076.95" }]);
    expect(summary.rows[0]).toMatchObject({
      title: "cafe.jpg",
      original: "23.80 EUR",
      rate: "90.5 (2026-03-06)",
      category: "Meals",
      counted: true,
    });
    const titlesOf = pdfTables(summary).map((table) => table.title);
    expect(titlesOf).toEqual([
      "Receipts",
      "By category",
      "By week",
      "Left out of the total",
      "Policy flags",
      "Tax shown on counted receipts (for VAT or GST reclaim)",
      "Settle up",
    ]);
  });

  it("carries policy flags into the CSV and the PDF without changing any amount", () => {
    const plainCsv = buildCsv(report.rows, report.totals);
    const flaggedCsv = buildCsv(report.rows, report.totals, policyFlags);
    const firstId = report.rows[0]?.id ?? "";
    const withGuests = buildCsv(
      report.rows,
      report.totals,
      policyFlags,
      new Map([[firstId, ["Me", "Priya (Acme)"]]]),
    );
    expect(withGuests.split("\r\n")[0]).toMatch(/,Attendees,Tax ID,Billable to$/);
    expect(withGuests.split("\r\n")[1]).toMatch(/,Me; Priya \(Acme\),,$/);
    const amounts = (csv: string) => csv.split("\r\n").map((line) => line.split(",")[8]);
    expect(amounts(flaggedCsv)).toEqual(amounts(plainCsv));
    const [header, cafe, hotel] = flaggedCsv.split("\r\n");
    expect(header?.endsWith(",Policy,Tax (original currency),Attendees,Tax ID,Billable to")).toBe(
      true,
    );
    expect(cafe).toContain(',"No alcohol: ""Pils 0,5l""",');
    expect(hotel).not.toContain("No alcohol");
    expect(summary.rows[0]?.policy).toBe('No alcohol: "Pils 0,5l"');
    const policyTable = pdfTables(summary).find((table) => table.title === "Policy flags");
    expect(policyTable?.body).toEqual([["cafe.jpg", 'No alcohol: "Pils 0,5l"']]);
    expect(summary.balanced).toBe(true);
  });

  it("lists attendees with the cost per person in the PDF", () => {
    const cafe = report.rows[0];
    const withGuests = buildSummary({
      report,
      titles,
      sharing,
      generatedOn: "2026-12-12",
      policyFlags,
      auditNotes: new Map(),
      details: EMPTY_DETAILS,
      attendees: new Map([["a", ["Me", "Priya (Acme)"]]]),
    });
    const each = perPerson(cafe?.convertedTotal ?? null, 2, report.totals.currency);
    expect(withGuests.attendees).toEqual([
      { title: "cafe.jpg", names: "Me, Priya (Acme)", perPerson: each },
    ]);
    const table = pdfTables(withGuests).find((t) => t.title === "Attendees at meals and events");
    expect(table?.body).toEqual([["cafe.jpg", "Me, Priya (Acme)", each]]);
    expect(summary.attendees).toEqual([]);
  });

  it("says so when the totals do not add up", () => {
    const tampered = { ...report, totals: { ...report.totals, grandTotal: "1.00" } };
    const broken = buildSummary({
      report: tampered,
      titles,
      sharing: new Map(),
      generatedOn: "x",
      policyFlags: new Map(),
      auditNotes: new Map(),
      details: EMPTY_DETAILS,
    });
    expect(broken.balanced).toBe(false);
    expect(broken.reconciliation[1]).toMatch(/does NOT match the report total 1\.00\.$/);
    expect(pdfTables(broken).map((table) => table.title)).toEqual([
      "Receipts",
      "By category",
      "By week",
      "Left out of the total",
      "Tax shown on counted receipts (for VAT or GST reclaim)",
    ]);
  });
});

describe("text in the PDF", () => {
  it("keeps Latin-1 text and marks scripts the PDF fonts cannot draw", () => {
    expect(pdfSafe("Café Einstein")).toBe("Café Einstein");
    expect(pdfSafe("ローソン")).toBe(NON_LATIN_NOTE);
    expect(pdfSafe("Lawson ローソン 渋谷")).toBe(`Lawson ${NON_LATIN_NOTE}`);
  });

  it("keeps Hindi and Japanese text exact in the PDF tables, for the renderer to draw", () => {
    expect(needsSystemFont("शर्मा भोजनालय")).toBe(true);
    expect(needsSystemFont("ローソン")).toBe(true);
    expect(needsSystemFont("Gasthaus Zum Löwen")).toBe(false);
  });
});

describe("tax summary for VAT or GST reclaim", () => {
  it("sums tax per receipt currency and converts it at each receipt's own rate", async () => {
    const { taxByCurrency } = await import("./summary");
    const counted = [
      { originalTax: "3.80", originalCurrency: "EUR", rate: "90.5", convertedTotal: "1" },
      { originalTax: "1.20", originalCurrency: "EUR", rate: "91", convertedTotal: "1" },
      { originalTax: "40.25", originalCurrency: "INR", rate: "1", convertedTotal: "1" },
      { originalTax: null, originalCurrency: "JPY", rate: "0.55", convertedTotal: "1" },
    ].map((partial, index) => ({
      id: String(index),
      merchant: null,
      date: null,
      category: null,
      originalTotal: null,
      rateDate: null,
      counted: true,
      flags: [],
      ...partial,
    }));
    expect(taxByCurrency(counted, "INR")).toEqual([
      { currency: "EUR", tax: "5.00", converted: "453.10", receipts: 2 },
      { currency: "INR", tax: "40.25", converted: "40.25", receipts: 1 },
    ]);
  });
});
