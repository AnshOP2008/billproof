"use client";
/** CSV and PDF downloads of the current report, built in the browser. */
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { clearAiSummary, readAiSummary } from "@/features/ask/summary-store";
import type { Report } from "@/lib/pipeline/build-report";
import { buildCsv, type Attendees } from "@/lib/report/csv";
import { AI_SUMMARY_HEADING, summaryFor } from "@/lib/report/ai-summary";
import { EMPTY_DETAILS } from "@/lib/report/details";
import { buildSummary, type Sharing } from "@/lib/report/summary";
import { localIsoDate } from "@/lib/shared/dates";
import { errorMessage } from "@/lib/shared/guards";
import { AccountingExport } from "./accounting-export";
import { downloadBlob } from "./download";
import type { Checks } from "@/features/review/use-checks";
import { renderReportPdf } from "./pdf";

interface ExportButtonsProps {
  readonly report: Report;
  readonly titles: ReadonlyMap<string, string>;
  readonly sharing: ReadonlyMap<string, Sharing>;
  readonly checks: Checks;
  readonly fingerprint: string;
  /** Who attended each meal or event, by receipt id. */
  readonly attendees: Attendees;
}

const BUTTON_CLASS =
  "rounded-md border border-neutral-500 px-3 py-1.5 text-sm font-semibold disabled:opacity-60";

export function ExportButtons({
  report,
  titles,
  sharing,
  checks,
  fingerprint,
  attendees,
}: ExportButtonsProps) {
  const [status, setStatus] = useState("");
  const aiSummary = summaryFor(useLiveQuery(readAiSummary) ?? null, fingerprint);
  const today = localIsoDate(new Date());

  function exportCsv() {
    const csv = buildCsv(report.rows, report.totals, checks.policyFlags, attendees);
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `expense-report-${today}.csv`,
    );
    setStatus("CSV saved.");
  }

  async function exportExcel() {
    setStatus("Building the Excel file…");
    try {
      // Loaded on first use, like the PDF code, so the page itself stays small.
      const { workbookBlob } = await import("@/lib/report/xlsx");
      const blob = workbookBlob({
        rows: report.rows,
        totals: report.totals,
        policyFlags: checks.policyFlags,
        attendees,
        readiness: checks.readiness,
        titles,
      });
      downloadBlob(blob, `expense-report-${today}.xlsx`);
      setStatus("Excel file saved: receipts, totals by category as formulas, and what to check.");
    } catch (error) {
      setStatus(`Could not build the Excel file: ${errorMessage(error)}`);
    }
  }

  async function exportPdf() {
    setStatus("Building the PDF…");
    try {
      const summary = buildSummary({
        report,
        titles,
        sharing,
        generatedOn: today,
        policyFlags: checks.policyFlags,
        auditNotes: checks.audit,
        details: checks.details ?? EMPTY_DETAILS,
        aiSummary,
        attendees,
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
    <div data-tour="export" className="mt-4 space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={exportCsv} disabled={empty} className={BUTTON_CLASS}>
          Download CSV
        </button>
        <button
          type="button"
          onClick={() => void exportExcel()}
          disabled={empty}
          className={BUTTON_CLASS}
        >
          Download Excel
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
      {empty ? null : (
        <AccountingExport rows={report.rows} currency={report.totals.currency} titles={titles} />
      )}
      {aiSummary === null ? null : (
        <div className="rounded-lg border border-neutral-300 p-2 text-xs dark:border-neutral-700">
          <p className="font-semibold">{AI_SUMMARY_HEADING}</p>
          <p>{aiSummary}</p>
          <button
            type="button"
            onClick={() => void clearAiSummary()}
            className="mt-1 underline underline-offset-2"
          >
            Leave it out of the PDF
          </button>
        </div>
      )}
      <p role="status" className="text-muted text-xs">
        {status}
      </p>
    </div>
  );
}
