/**
 * Draws the report PDF from the shared summary. jsPDF is loaded only when someone exports, so
 * it costs nothing on first load.
 */
import { pdfSafe, pdfTables } from "@/lib/report/pdf-tables";
import type { ReportSummary } from "@/lib/report/summary";

const MARGIN = 40;
const GAP = 18;

export async function renderReportPdf(summary: ReportSummary): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  let y = MARGIN;
  doc.setFontSize(18);
  doc.text("Expense report", MARGIN, y);
  y += GAP;
  doc.setFontSize(10);
  doc.text(
    `Generated ${summary.generatedOn}. Total ${summary.grandTotal} ${summary.currency}.`,
    MARGIN,
    y,
  );
  y += GAP / 2;

  for (const table of pdfTables(summary)) {
    y += GAP;
    doc.setFontSize(12);
    doc.text(table.title, MARGIN, y);
    autoTable(doc, {
      head: [[...table.head]],
      body: table.body.map((cells) => [...cells]),
      startY: y + 6,
      margin: { left: MARGIN, right: MARGIN },
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [29, 78, 216] },
      didDrawPage: (data) => {
        y = data.cursor?.y ?? y;
      },
    });
  }

  y += GAP * 1.5;
  doc.setFontSize(12);
  doc.text("Reconciliation", MARGIN, y);
  doc.setFontSize(9);
  for (const line of summary.reconciliation) {
    y += GAP * 0.8;
    doc.text(pdfSafe(line), MARGIN, y);
  }
  return doc.output("blob");
}
