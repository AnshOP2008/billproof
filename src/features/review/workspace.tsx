"use client";
/** The whole review screen: add receipts, watch the agent work, fix what it flags, see totals. */
import "@/lib/shared/zod-config";
import { AskPanel } from "@/features/ask/ask-panel";
import { ExportButtons } from "@/features/export/export-buttons";
import { PolicyPanel } from "@/features/policy/policy-panel";
import { TelegramPanel } from "@/features/telegram/telegram-panel";
import { readPolicy } from "@/features/policy/policy-store";
import { evaluatePolicies, messagesByReceipt } from "@/lib/policy/evaluate";
import { policyReceiptsFrom } from "@/lib/policy/inputs";
import { useLiveQuery } from "dexie-react-hooks";
import { receiptStage } from "@/lib/pipeline/progress";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { CurrencyPicker } from "./currency-picker";
import { DropZone } from "./drop-zone";
import { ReceiptCard } from "./receipt-card";
import { SettlePanel } from "./settle-panel";
import { SpendCharts } from "./spend-charts";
import { TotalsPanel } from "./totals-panel";
import { useLiveReport } from "./use-report";

function titleOf(record: ReceiptRecord): string {
  return record.page === null ? record.fileName : `${record.fileName}, page ${record.page}`;
}

const NO_POLICY = { text: "", rules: [] };

export function Workspace() {
  const { loaded, records, currency, report, progress } = useLiveReport();
  const rows = new Map(report.rows.map((row) => [row.id, row]));
  const policy = useLiveQuery(readPolicy) ?? NO_POLICY;
  const violations = evaluatePolicies(
    policy.rules,
    policyReceiptsFrom(records, report.rows),
    currency,
  );
  const policyFlags = messagesByReceipt(violations);
  const titles = new Map(records.map((record) => [record.id, titleOf(record)]));
  const paidBy = new Map(records.map((record) => [record.id, record.paidBy]));
  const sharing = new Map(
    records.map((record) => [record.id, { paidBy: record.paidBy, sharedBy: record.sharedBy }]),
  );

  const setup = (
    <>
      <PolicyPanel policy={policy} currency={currency} violationCount={violations.length} />
      <TelegramPanel reportCurrency={currency} />
    </>
  );

  return (
    <div className="mt-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CurrencyPicker value={currency} />
        <p role="status" className="text-sm font-medium">
          {progress.busy ? `Agent working: ${progress.done} of ${progress.total} done` : ""}
        </p>
      </div>
      <DropZone reportCurrency={currency} />
      {loaded && records.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-labelledby="receipts-heading" className="space-y-4">
            <h2 id="receipts-heading" className="text-lg font-semibold">
              Receipts ({records.length})
            </h2>
            {records.map((record) => (
              <ReceiptCard
                key={record.id}
                record={record}
                row={rows.get(record.id)}
                issues={report.issues.get(record.id) ?? []}
                reportCurrency={currency}
                canRetry={receiptStage(record) === "stopped"}
                policyFlags={policyFlags.get(record.id) ?? []}
              />
            ))}
          </section>
          <div className="space-y-4">
            <div>
              <TotalsPanel totals={report.totals} rows={report.rows} titles={titles} />
              <ExportButtons
                report={report}
                titles={titles}
                sharing={sharing}
                policyFlags={policyFlags}
              />
            </div>
            <AskPanel rows={report.rows} currency={currency} paidBy={paidBy} titles={titles} />
            <SpendCharts totals={report.totals} />
            <SettlePanel report={report} sharing={sharing} />
            {setup}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">{setup}</div>
      )}
    </div>
  );
}
