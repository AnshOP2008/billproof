/**
 * Draws the report PDF from the shared summary: the details, every table, the reconciliation
 * line, the sign-off block and, at the end, an image of every receipt. jsPDF is loaded only when someone exports,
 * so it costs nothing on first load.
 */
import type { jsPDF as JsPdf } from "jspdf";
import { AI_SUMMARY_HEADING } from "@/lib/report/ai-summary";
import { fitInBox } from "@/lib/report/fit";
import { needsSystemFont, pdfTables } from "@/lib/report/pdf-tables";
import type { ReportSummary } from "@/lib/report/summary";
import { loadPicture } from "./pdf-images";
import { canDrawSystemText, drawSystemText, measureSystemText, plainOrNote } from "./pdf-text";

const MARGIN = 40;
const GAP = 18;
const CELL_FONT = 8;
const CELL_PADDING = 3;
/** jspdf-autotable's default body text colour, so drawn text matches the printed text. */
const CELL_TEXT_COLOR = "#505050";

/** Writes one line, drawing it with the system font when the built-in fonts cannot. */
function writeLine(doc: JsPdf, text: string, x: number, y: number, fontSize: number): void {
  doc.setFontSize(fontSize);
  const image = needsSystemFont(text) ? drawSystemText(text, fontSize) : null;
  if (image === null) {
    doc.text(plainOrNote(text), x, y);
    return;
  }
  doc.addImage(image.dataUrl, "PNG", x, y - fontSize * 0.85, image.width, image.height);
}

export async function renderReportPdf(summary: ReportSummary): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const systemText = canDrawSystemText();
  let y = MARGIN;
  writeLine(doc, "Expense report", MARGIN, y, 18);
  for (const line of summary.details) {
    y += GAP * 0.8;
    writeLine(doc, line, MARGIN, y, 10);
  }
  y += GAP;
  writeLine(
    doc,
    `Generated ${summary.generatedOn}. Total ${summary.grandTotal} ${summary.currency}.`,
    MARGIN,
    y,
    10,
  );
  for (const line of [summary.budgetLine, summary.advanceLine, ...summary.billable]) {
    if (line !== null) {
      y += GAP * 0.8;
      writeLine(doc, line, MARGIN, y, 10);
    }
  }
  if (summary.aiSummary !== null) {
    y += GAP;
    writeLine(doc, AI_SUMMARY_HEADING, MARGIN, y, 11);
    const width = doc.internal.pageSize.getWidth() - 2 * MARGIN;
    const wrapped: unknown = doc.splitTextToSize(summary.aiSummary, width);
    const lines = Array.isArray(wrapped)
      ? wrapped.filter((line): line is string => typeof line === "string")
      : [summary.aiSummary];
    for (const line of lines) {
      y += GAP * 0.8;
      writeLine(doc, line, MARGIN, y, 10);
    }
  }
  y += GAP / 2;

  for (const table of pdfTables(summary)) {
    y += GAP;
    writeLine(doc, table.title, MARGIN, y, 12);
    autoTable(doc, {
      head: [[...table.head]],
      body: table.body.map((cells) => cells.map((cell) => (systemText ? cell : plainOrNote(cell)))),
      startY: y + 6,
      margin: { left: MARGIN, right: MARGIN },
      styles: { fontSize: CELL_FONT, cellPadding: CELL_PADDING },
      headStyles: { fillColor: [29, 78, 216] },
      didParseCell: (data) => {
        const text = data.cell.text.join(" ");
        if (systemText && data.section === "body" && needsSystemFont(text)) {
          data.cell.styles.minCellWidth = measureSystemText(text, CELL_FONT) + CELL_PADDING * 2 + 2;
          data.cell.text = [""];
          Reflect.set(data.cell, "systemText", text);
        }
      },
      didDrawCell: (data) => {
        const text: unknown = Reflect.get(data.cell, "systemText");
        const image =
          typeof text === "string" ? drawSystemText(text, CELL_FONT, CELL_TEXT_COLOR) : null;
        if (image !== null) {
          const top = data.cell.y + (data.cell.height - image.height) / 2;
          doc.addImage(
            image.dataUrl,
            "PNG",
            data.cell.x + CELL_PADDING,
            top,
            image.width,
            image.height,
          );
        }
      },
      didDrawPage: (data) => {
        y = data.cursor?.y ?? y;
      },
    });
  }

  y += GAP * 1.5;
  writeLine(doc, "Reconciliation", MARGIN, y, 12);
  for (const line of summary.reconciliation) {
    y += GAP * 0.8;
    writeLine(doc, line, MARGIN, y, 9);
  }
  writeSignOff(doc, summary, y);
  await appendReceiptImages(doc, summary);
  return doc.output("blob");
}

/** The declaration and two lines to sign and date, moved to a new page if they do not fit. */
function writeSignOff(doc: JsPdf, summary: ReportSummary, top: number): void {
  const needed = GAP * (3 + summary.signOff.parties.length * 3);
  let y = top + GAP * 1.5;
  if (y + needed > doc.internal.pageSize.getHeight() - MARGIN) {
    doc.addPage();
    y = MARGIN;
  }
  writeLine(doc, "Sign-off", MARGIN, y, 12);
  y += GAP;
  writeLine(doc, summary.signOff.declaration, MARGIN, y, 9);
  for (const party of summary.signOff.parties) {
    y += GAP * 1.8;
    writeLine(doc, party.who, MARGIN, y, 10);
    y += GAP * 1.4;
    writeLine(doc, party.sign, MARGIN, y, 10);
  }
}

/** Two receipt images per page, each under its title and amount, in report order. */
async function appendReceiptImages(doc: JsPdf, summary: ReportSummary): Promise<void> {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const boxWidth = (pageWidth - MARGIN * 3) / 2;
  const boxHeight = pageHeight - MARGIN * 2 - GAP * 2.5;
  let slot = 0;
  for (const row of summary.rows) {
    const picture = await loadPicture(row.id).catch(() => null);
    if (picture === null) {
      continue;
    }
    if (slot % 2 === 0) {
      doc.addPage();
      writeLine(doc, "Receipt images", MARGIN, MARGIN, 12);
    }
    const x = MARGIN + (slot % 2) * (boxWidth + MARGIN);
    const amount = row.amount === "" ? "not counted" : row.amount + " " + summary.currency;
    const caption = `${row.title}: ${amount}`;
    writeLine(doc, caption, x, MARGIN + GAP * 1.2, 9);
    const size = fitInBox(picture, boxWidth, boxHeight);
    doc.addImage(picture.dataUrl, "JPEG", x, MARGIN + GAP * 2, size.width, size.height);
    slot += 1;
  }
}
