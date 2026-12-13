import fc from "fast-check";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { sumAmounts } from "../money/money";
import { buildTotals, type ReportRow } from "./totals";
import { buildWorkbook, workbookBlob, type WorkbookInput } from "./xlsx";
import { columnName, escapeXml } from "./xlsx-sheet";

function row(id: string, overrides: Partial<ReportRow> = {}): ReportRow {
  return {
    id,
    merchant: "Gasthaus Zum Löwen",
    date: "2026-03-05",
    category: "meals",
    originalTotal: "59.10",
    originalCurrency: "EUR",
    originalTax: "9.44",
    rate: "106.61",
    rateDate: "2026-03-05",
    convertedTotal: "6300.65",
    counted: true,
    flags: [],
    ...overrides,
  };
}

function input(rows: readonly ReportRow[], extra: Partial<WorkbookInput> = {}): WorkbookInput {
  return {
    rows,
    totals: buildTotals(rows, "INR"),
    policyFlags: new Map(),
    attendees: new Map(),
    readiness: null,
    titles: new Map(rows.map((item) => [item.id, `${item.id}.jpg`])),
    ...extra,
  };
}

/** Each cell of a sheet as "A1" → its text or value, read back from the XML. */
function cells(xml: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const match of xml.matchAll(/<c r="([A-Z]+\d+)"[^>]*>(.*?)<\/c>/g)) {
    const [, ref = "", body = ""] = match;
    const value = /<t[^>]*>(.*?)<\/t>/.exec(body)?.[1] ?? /<v>(.*?)<\/v>/.exec(body)?.[1] ?? "";
    found.set(ref, value);
  }
  return found;
}

describe("Excel workbook", () => {
  it("lists every receipt with numbers as numbers and the total as a SUMIFS formula", () => {
    const rows = [row("a"), row("b", { counted: false, convertedTotal: "100.00" })];
    const sheet = buildWorkbook(input(rows))["xl/worksheets/sheet1.xml"] ?? "";
    expect(sheet).toContain('<c r="I2" s="2"><v>6300.65</v></c>');
    expect(sheet).toContain(
      "<f>SUMIFS(Receipts!$I$2:$I$3,Receipts!$J$2:$J$3,&quot;yes&quot;)</f><v>6300.65</v>",
    );
    const read = cells(sheet);
    expect(read.get("A2")).toBe("a.jpg");
    expect(read.get("J3")).toBe("no (needs review)");
    expect(read.get("A5")).toBe("Total of 1 counted receipts");
  });

  it("stores its total as exactly what Excel's SUMIFS gives over its own rows", () => {
    const cents = fc.integer({ min: 0, max: 10_000_000 });
    const rowsArb = fc.array(fc.tuple(cents, fc.boolean()), { minLength: 1, maxLength: 25 });
    fc.assert(
      fc.property(rowsArb, (spec) => {
        const rows = spec.map(([value, counted], index) =>
          row(`r${index}`, { convertedTotal: (value / 100).toFixed(2), counted }),
        );
        const read = cells(buildWorkbook(input(rows))["xl/worksheets/sheet1.xml"] ?? "");
        const counted = rows
          .map((_, index) => index + 2)
          .filter((line) => read.get(`J${line}`) === "yes")
          .map((line) => read.get(`I${line}`) ?? "0");
        const stored = read.get(`I${rows.length + 3}`);
        expect(stored).toBe(buildTotals(rows, "INR").grandTotal);
        expect(sumAmounts(counted).toFixed(2)).toBe(stored);
      }),
    );
  });

  it("sums each category with a formula and lists what still needs a look", () => {
    const rows = [row("a"), row("cab", { category: "local_transport", convertedTotal: "845.25" })];
    const files = buildWorkbook(
      input(rows, {
        readiness: {
          ready: false,
          receipts: [{ receiptId: "cab", title: "cab.jpg", problems: ["Date missing"] }],
          general: ["Add who the report is from"],
          count: 2,
        },
      }),
    );
    const byCategory = cells(files["xl/worksheets/sheet2.xml"] ?? "");
    expect(byCategory.get("A2")).toBe("Local transport");
    expect(byCategory.get("B2")).toBe("845.25");
    expect(byCategory.get("A3")).toBe("Meals");
    expect(byCategory.get("B4")).toBe("7145.90");
    expect(files["xl/worksheets/sheet2.xml"]).toContain("&quot;local_transport&quot;");
    const toCheck = cells(files["xl/worksheets/sheet3.xml"] ?? "");
    expect(toCheck.get("B2")).toBe("Date missing");
    expect(toCheck.get("A3")).toBe("Report");
  });

  it("never lets a merchant name run as a formula or break the XML", () => {
    const rows = [row("a", { merchant: '=HYPERLINK("x")<&>' })];
    const sheet = buildWorkbook(input(rows))["xl/worksheets/sheet1.xml"] ?? "";
    expect(sheet).toContain(
      't="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;x&quot;)&lt;&amp;&gt;',
    );
    expect(sheet).not.toContain("<f>=HYPERLINK");
    expect(escapeXml("a\u0001b")).toBe("ab");
  });

  it("names columns like Excel and zips every part of the workbook", async () => {
    expect([0, 8, 25, 26, 27, 701].map(columnName)).toEqual(["A", "I", "Z", "AA", "AB", "ZZ"]);
    const blob = workbookBlob(input([row("a")]));
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(files).sort()).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/workbook.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
      "xl/worksheets/sheet3.xml",
    ]);
    expect(strFromU8(files["xl/workbook.xml"] ?? new Uint8Array())).toContain('name="To check"');
  });
});
