"use client";
/** The whole review screen: add receipts, watch the agent work, fix what it flags, see totals. */
import "@/lib/shared/zod-config";
import { AskPanel } from "@/features/ask/ask-panel";
import { BackupPanel } from "@/features/backup/backup-panel";
import { DetailsPanel } from "@/features/details/details-panel";
import { HistoryPanel } from "@/features/history/history-panel";
import { StatementPanel } from "@/features/statement/statement-panel";
import { ExportButtons } from "@/features/export/export-buttons";
import { PolicyPanel } from "@/features/policy/policy-panel";
import { TelegramPanel } from "@/features/telegram/telegram-panel";
import { useTelegramReplies } from "@/features/telegram/use-telegram-replies";
import { useT } from "@/features/i18n/language";
import { GuidedTour } from "@/features/tour/guided-tour";
import { receiptTitle } from "@/lib/pipeline/continuation";
import { receiptStage } from "@/lib/pipeline/progress";
import { reportFingerprint } from "@/lib/report/ai-summary";
import { EMPTY_DETAILS } from "@/lib/report/details";
import { CurrencyPicker } from "./currency-picker";
import { DeclareForm } from "./declare-form";
import { MileageForm } from "./mileage-form";
import { PerDiemForm } from "./per-diem-form";
import { DropZone } from "./drop-zone";
import { ReadinessPanel } from "./readiness-panel";
import { ReceiptCard } from "./receipt-card";
import { SettlePanel } from "./settle-panel";
import { SpendCharts } from "./spend-charts";
import { ComparePanel } from "./compare-panel";
import { ActivityPanel } from "./activity-panel";
import { useActivity } from "./use-activity";
import { runningSteps } from "@/lib/pipeline/activity";
import { TotalsPanel } from "./totals-panel";
import { UndoBar } from "./undo-bar";
import { useChecks } from "./use-checks";
import { useLiveReport } from "./use-report";

export function Workspace() {
  const t = useT();
  const { loaded, records, currency, report, progress } = useLiveReport();
  const rows = new Map(report.rows.map((row) => [row.id, row]));
  const titles = new Map(records.map((record) => [record.id, receiptTitle(record)]));
  const attendees = new Map(records.map((record) => [record.id, record.attendees ?? []]));
  const checks = useChecks(records, report, currency, titles);
  const timeline = useActivity(records, loaded);
  useTelegramReplies(records, report.rows, currency);
  const hasReceipts = loaded && records.length > 0;
  const fingerprint = reportFingerprint(currency, report.totals.grandTotal, report.rows);
  const paidBy = new Map(records.map((record) => [record.id, record.paidBy]));
  const sharing = new Map(
    records.map((record) => [record.id, { paidBy: record.paidBy, sharedBy: record.sharedBy }]),
  );

  const setup = (
    <>
      {/* Shown from the first paint (no layout shift); remounted once the saved details load. */}
      <DetailsPanel
        key={checks.details === undefined ? "loading" : "loaded"}
        details={checks.details ?? EMPTY_DETAILS}
        currency={currency}
        ready={checks.details !== undefined}
      />
      <PolicyPanel
        policy={checks.policy}
        currency={currency}
        violationCount={checks.violationCount}
      />
      <TelegramPanel reportCurrency={currency} />
      <HistoryPanel
        current={{
          currency,
          total: report.totals.grandTotal,
          receiptDates: report.rows.map((row) => row.date),
        }}
        receiptCount={records.length}
        busy={progress.busy}
      />
      <BackupPanel />
    </>
  );

  return (
    <div className="mt-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div data-tour="start" className="flex flex-wrap items-center gap-3">
          <CurrencyPicker value={currency} />
          <GuidedTour reportCurrency={currency} hasReceipts={records.length > 0} />
        </div>
        <p role="status" className="text-sm font-medium">
          {progress.busy
            ? t("workspace.working", { done: progress.done, total: progress.total })
            : ""}
        </p>
      </div>
      <UndoBar />
      <DropZone reportCurrency={currency} />
      <DeclareForm reportCurrency={currency} />
      <MileageForm reportCurrency={currency} />
      <PerDiemForm reportCurrency={currency} />
      <ActivityPanel running={runningSteps(records)} progress={progress} timeline={timeline} />
      {/* One tree for both layouts, so the panels keep their state when the first receipt arrives. */}
      <div
        className={
          hasReceipts
            ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
            : "grid gap-4 md:grid-cols-2"
        }
      >
        {hasReceipts ? (
          <section aria-labelledby="receipts-heading" className="space-y-4">
            <h2 id="receipts-heading" className="text-lg font-semibold">
              {t("workspace.receipts", { count: records.length })}
            </h2>
            {records.map((record) => (
              <ReceiptCard
                key={record.id}
                record={record}
                row={rows.get(record.id)}
                issues={report.issues.get(record.id) ?? []}
                reportCurrency={currency}
                canRetry={receiptStage(record) === "stopped"}
                policyFlags={checks.policyFlags.get(record.id) ?? []}
                auditNotes={checks.audit.get(record.id) ?? []}
              />
            ))}
          </section>
        ) : null}
        <div className={hasReceipts ? "space-y-4" : "grid gap-4 md:col-span-2 md:grid-cols-2"}>
          {hasReceipts ? (
            <>
              <div>
                <TotalsPanel
                  totals={report.totals}
                  rows={report.rows}
                  titles={titles}
                  budget={checks.budget}
                  advance={checks.advance}
                />
                <ExportButtons
                  report={report}
                  titles={titles}
                  sharing={sharing}
                  checks={checks}
                  fingerprint={fingerprint}
                  agentSteps={new Map(records.map((record) => [record.id, record.steps]))}
                  attendees={attendees}
                />
              </div>
              {checks.readiness === null ? null : <ReadinessPanel readiness={checks.readiness} />}
              <StatementPanel rows={report.rows} reportCurrency={currency} titles={titles} />
              <AskPanel
                rows={report.rows}
                currency={currency}
                paidBy={paidBy}
                titles={titles}
                fingerprint={fingerprint}
              />
              <SpendCharts totals={report.totals} />
              <ComparePanel totals={report.totals} />
              <SettlePanel report={report} sharing={sharing} />
            </>
          ) : null}
          {setup}
        </div>
      </div>
    </div>
  );
}
