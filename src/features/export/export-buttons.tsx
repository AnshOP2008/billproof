"use client";
/** CSV and PDF downloads of the current report, built in the browser. */
import { useState } from "react";
import type { Report } from "@/lib/pipeline/build-report";
import { buildCsv, type PolicyFlags } from "@/lib/report/csv";
import { buildSummary, type Sharing } from "@/lib/report/summary";
import { localIsoDate } from "@/lib/shared/dates";
import { errorMessage } from "@/lib/shared/guards";
import { downloadBlob } from "./download";
import { renderReportPdf } from "./pdf";

interface ExportButtonsProps {
  readonly report: Report;
  readonly titles: ReadonlyMap<string, string>;
  readonly sharing: ReadonlyMap<string, Sharing>;
  readonly policyFlags: PolicyFlags;
}

const BUTTON_CLASS =
  "rounded-md border border-neutral-500 px-3 py-1.5 text-sm font-semibold disabled:opacity-60";

export function ExportButtons({ report, titles, sharing, policyFlags }: ExportButtonsProps) {
  const [status, setStatus] = useState("");
  const today = localIsoDate(new Date());

  function exportCsv() {
    const csv = buildCsv(report.rows, report.totals, policyFlags);
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `expense-report-${today}.csv`,
    );
    setStatus("CSV saved.");
  }

  async function exportPdf() {
    setStatus("Building the PDF…");
    try {
      const summary = buildSummary({
        report,
        titles,
        sharing,
        generatedOn: today,
        policyFlags,
      });
      downloadBlob(await renderReportPdf(summary), `expense-report-${today}.pdf`);
      setStatus(
        summary.balanced
          ? "PDF saved. Totals reconcile."
          : "PDF saved, but totals do not reconcile.",
      );
    } catch (error) {
      setStatus(`Could not build the PDF: ${errorMessage(error)}`);
    }
  }

  const empty = report.rows.length === 0;
  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={exportCsv} disabled={empty} className={BUTTON_CLASS}>
          Download CSV
        </button>
        <button
          type="button"
          onClick={() => void exportPdf()}
          disabled={empty}
          className={BUTTON_CLASS}
        >
          Download PDF
        </button>
      </div>
      <p role="status" className="text-muted text-xs">
        {status}
      </p>
    </div>
  );
}
