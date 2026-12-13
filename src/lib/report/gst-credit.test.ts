import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildReport } from "../pipeline/build-report";
import { readRecord } from "../pipeline/fixtures";
import { EMPTY_DETAILS } from "./details";
import { gstCredit } from "./gst-credit";
import { pdfTables } from "./pdf-tables";
import { buildSummary } from "./summary";
import type { ReportRow } from "./totals";

function baseRow(): ReportRow {
  const [row] = buildReport([readRecord("base")], new Map(), "EUR").rows;
  if (row === undefined) {
    throw new Error("fixture row missing");
  }
  return row;
}
const base = baseRow();
const GOOD = "29ABCDE1234F1ZW";

function bill(
  id: string,
  gst: string | null,
  gstin?: { value: string; valid: boolean },
): ReportRow {
  return {
    ...base,
    id,
    originalCurrency: "INR",
    originalTax: gst,
    counted: true,
    taxIds: gstin === undefined ? [] : [{ kind: "GSTIN", ...gstin }],
  };
}

describe("GST input credit", () => {
  it("adds up GST per valid GSTIN and lists what cannot be claimed, with the reason", () => {
    const credit = gstCredit([
      bill("cab", "40.25", { value: GOOD, valid: true }),
      bill("cab2", "10", { value: GOOD, valid: true }),
      bill("dhaba", "63"),
      bill("typo", "18.5", { value: "29ABCDE1234F1ZX", valid: false }),
    ]);
    expect(credit).toEqual({
      claims: [{ gstin: GOOD, gst: "50.25", receipts: 2 }],
      blocked: [
        { id: "dhaba", gst: "63.00", reason: "No GSTIN found on the photo" },
        { id: "typo", gst: "18.50", reason: "GSTIN fails its check digit" },
      ],
      claimable: "50.25",
      notClaimable: "81.50",
    });
  });

  it("ignores uncounted bills, other currencies and bills with no GST", () => {
    const rows = [
      { ...bill("held", "5", { value: GOOD, valid: true }), counted: false },
      { ...bill("eur", "5"), originalCurrency: "EUR" },
      bill("none", null),
    ];
    expect(gstCredit(rows)).toBeNull();
  });

  it("never loses a rupee: claimable plus not claimable is all the GST", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 1, max: 99_999 }), fc.boolean()), { minLength: 1 }),
        (bills) => {
          const rows = bills.map(([paise, valid], index) =>
            bill(`b${index}`, (paise / 100).toFixed(2), valid ? { value: GOOD, valid } : undefined),
          );
          const credit = gstCredit(rows);
          const all = bills.reduce((total, [paise]) => total + paise, 0);
          const split =
            Math.round(Number(credit?.claimable) * 100) +
            Math.round(Number(credit?.notClaimable) * 100);
          expect(split).toBe(all);
        },
      ),
    );
  });
});

describe("GST input credit in the PDF", () => {
  it("names each claim and each blocked bill, then both totals", () => {
    const report = buildReport([readRecord("x")], new Map(), "EUR");
    const summary = buildSummary({
      report: {
        ...report,
        rows: [bill("cab", "40.25", { value: GOOD, valid: true }), bill("dhaba", "63")],
      },
      titles: new Map([["dhaba", "dhaba.jpg"]]),
      sharing: new Map(),
      generatedOn: "2026-12-13",
      policyFlags: new Map(),
      auditNotes: new Map(),
      details: EMPTY_DETAILS,
    });
    const table = pdfTables(summary).find(
      (entry) => entry.title === "GST input credit (Indian bills)",
    );
    expect(table?.body).toEqual([
      [GOOD, "40.25", "Yes (1 receipt)"],
      ["dhaba.jpg", "63.00", "No: No GSTIN found on the photo"],
      ["Total you can claim", "40.25", ""],
      ["Total you cannot claim", "63.00", ""],
    ]);
  });
});
