/**
 * The report as an Excel workbook: every receipt, totals by category and a sheet of what still
 * needs a look. Totals are real formulas over the receipt rows (SUMIFS on the "Counted" column),
 * stored with the value our code computed, so the file adds up in Excel itself and a reader can
 * see that it does.
 */
import { strToU8, zipSync } from "fflate";
import { CATEGORY_LABELS, CATEGORIES } from "@/lib/receipt/types";
import { CSV_COLUMNS, taxIdText, type Attendees, type PolicyFlags } from "./csv";
import type { Readiness } from "./readiness";
import type { ReportRow, ReportTotals } from "./totals";
import { amount, columnName, text, workbookFiles, type Cell, type Sheet } from "./xlsx-sheet";

export interface WorkbookInput {
  readonly rows: readonly ReportRow[];
  readonly totals: ReportTotals;
  readonly policyFlags: PolicyFlags;
  readonly attendees: Attendees;
  readonly readiness: Readiness | null;
  readonly titles: ReadonlyMap<string, string>;
}

const AMOUNT_COLUMN = CSV_COLUMNS.indexOf("Amount");
const COUNTED_COLUMN = CSV_COLUMNS.indexOf("Counted");
const CATEGORY_COLUMN = CSV_COLUMNS.indexOf("Category");
const RECEIPTS = "Receipts";

function receiptCells(row: ReportRow, input: WorkbookInput, title: string): (Cell | null)[] {
  return [
    text(title),
    text(row.merchant ?? ""),
    text(row.date ?? ""),
    text(row.category ?? ""),
    amount(row.originalTotal),
    text(row.originalCurrency ?? ""),
    amount(row.rate),
    text(row.rateDate ?? ""),
    amount(row.convertedTotal),
    text(row.counted ? "yes" : "no (needs review)"),
    text(row.flags.join("; ")),
    text((input.policyFlags.get(row.id) ?? []).join("; ")),
    amount(row.originalTax),
    text((input.attendees.get(row.id) ?? []).join("; ")),
    text(taxIdText(row)),
    text(row.billableTo ?? ""),
  ];
}

/** "Receipts!$I$2:$I$12" for a column over the receipt rows. */
function receiptRange(column: number, lastRow: number): string {
  const name = columnName(column);
  return `${RECEIPTS}!$${name}$2:$${name}$${lastRow}`;
}

function receiptsSheet(input: WorkbookInput, lastRow: number): Sheet {
  const { totals } = input;
  const header = CSV_COLUMNS.map((column) =>
    text(column === "Amount" ? `Amount (${totals.currency})` : column, true),
  );
  const total: (Cell | null)[] = CSV_COLUMNS.map(() => null);
  total[0] = text(`Total of ${totals.countedRows} counted receipts`, true);
  total[AMOUNT_COLUMN] = {
    kind: "formula",
    formula: `SUMIFS(${receiptRange(AMOUNT_COLUMN, lastRow)},${receiptRange(COUNTED_COLUMN, lastRow)},"yes")`,
    value: totals.grandTotal,
  };
  return {
    name: RECEIPTS,
    widths: [28, 26, 12, 16, 14, 10, 12, 12, 16, 18, 40, 30, 14, 24, 30],
    rows: [
      header,
      ...input.rows.map((row) => receiptCells(row, input, input.titles.get(row.id) ?? row.id)),
      [],
      total,
      [text(`Receipts left out until reviewed: ${totals.excludedRows.length}`)],
    ],
  };
}

function categorySheet(input: WorkbookInput, lastRow: number): Sheet {
  const { totals } = input;
  const used = CATEGORIES.filter((category) => totals.byCategory[category] !== undefined);
  const lines = used.map((category): (Cell | null)[] => [
    text(CATEGORY_LABELS[category]),
    {
      kind: "formula",
      formula: `SUMIFS(${receiptRange(AMOUNT_COLUMN, lastRow)},${receiptRange(CATEGORY_COLUMN, lastRow)},"${category}",${receiptRange(COUNTED_COLUMN, lastRow)},"yes")`,
      value: totals.byCategory[category] ?? "0",
    },
  ]);
  const last = used.length + 1;
  return {
    name: "By category",
    widths: [28, 18],
    rows: [
      [text("Category", true), text(`Amount (${totals.currency})`, true)],
      ...lines,
      [
        text("Total", true),
        { kind: "formula", formula: `SUM(B2:B${Math.max(2, last)})`, value: totals.grandTotal },
      ],
    ],
  };
}

function problemsSheet(input: WorkbookInput): Sheet {
  const lines: (Cell | null)[][] =
    input.readiness === null
      ? input.rows.flatMap((row) =>
          row.flags.map((flag) => [text(input.titles.get(row.id) ?? row.id), text(flag)]),
        )
      : [
          ...input.readiness.receipts.flatMap((item) =>
            item.problems.map((problem) => [text(item.title), text(problem)]),
          ),
          ...input.readiness.general.map((line) => [text("Report"), text(line)]),
        ];
  return {
    name: "To check",
    widths: [30, 90],
    rows: [
      [text("Receipt", true), text("What still needs a look", true)],
      ...(lines.length === 0 ? [[text(""), text("Nothing: the report is ready to file.")]] : lines),
    ],
  };
}

export function buildWorkbook(input: WorkbookInput): Record<string, string> {
  // Header on row 1, receipts on rows 2..n+1; an empty range still points at row 2.
  const lastRow = Math.max(2, input.rows.length + 1);
  return workbookFiles([
    receiptsSheet(input, lastRow),
    categorySheet(input, lastRow),
    problemsSheet(input),
  ]);
}

export function workbookBlob(input: WorkbookInput): Blob {
  const files = buildWorkbook(input);
  const zipped = zipSync(
    Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(xml)])),
  );
  return new Blob([zipped], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
