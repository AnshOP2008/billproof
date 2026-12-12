"use client";
/** "Start a new report" and the list of past reports, newest first. */
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db } from "@/features/intake/db";
import { newestFirst, type ArchivedReport } from "@/lib/history/archive";
import { deleteArchive, reopenReport, startNewReport, type CurrentReport } from "./history-store";

interface HistoryPanelProps {
  readonly current: CurrentReport;
  readonly receiptCount: number;
  readonly busy: boolean;
}

const EMPTY_NOW = "Saved to past reports. This report is empty now.";

const BUTTON = "rounded-md border border-current px-3 py-1 font-medium disabled:opacity-50";

export function HistoryPanel({ current, receiptCount, busy }: HistoryPanelProps) {
  const archives = newestFirst(useLiveQuery(() => db.archives.toArray()) ?? []);
  const [message, setMessage] = useState("");

  async function startNew() {
    await startNewReport(current);
    setMessage(EMPTY_NOW);
  }

  async function reopen(archive: ArchivedReport) {
    await reopenReport(archive.id, current);
    setMessage(
      receiptCount > 0
        ? `Reopened “${archive.name}”; the report you had open is in past reports.`
        : `Reopened “${archive.name}”.`,
    );
  }

  async function remove(archive: ArchivedReport) {
    if (window.confirm(`Delete “${archive.name}” and its receipt images for good?`)) {
      await deleteArchive(archive);
      setMessage(`Deleted “${archive.name}”.`);
    }
  }

  return (
    <details
      data-tour="history"
      className="rounded-xl border border-neutral-300 p-4 text-sm dark:border-neutral-700"
    >
      <summary className="cursor-pointer font-semibold">
        Past reports{archives.length > 0 ? ` (${String(archives.length)})` : ""}
      </summary>
      <div className="mt-3 space-y-3">
        <p>
          Claim one trip at a time: start a new report and this one is kept below, to reopen,
          download again or delete.
        </p>
        <button
          type="button"
          onClick={() => void startNew()}
          disabled={receiptCount === 0 || busy}
          className={BUTTON}
        >
          Start a new report
        </button>
        {busy ? <p>Wait until the agent has finished reading.</p> : null}
        {archives.length > 0 ? (
          <ul className="space-y-2" aria-label="Past reports">
            {archives.map((archive) => (
              <li
                key={archive.id}
                className="rounded-lg border border-neutral-300 p-2 dark:border-neutral-700"
              >
                <p className="font-medium">{archive.name}</p>
                <p>
                  {archive.receipts.length} {archive.receipts.length === 1 ? "receipt" : "receipts"}
                  , {archive.total} {archive.currency}; saved {archive.archivedAt.slice(0, 10)}
                </p>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void reopen(archive)}
                    className={BUTTON}
                    disabled={busy}
                  >
                    Reopen
                  </button>
                  <button type="button" onClick={() => void remove(archive)} className={BUTTON}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <p role="status">{message === EMPTY_NOW && receiptCount > 0 ? "" : message}</p>
      </div>
    </details>
  );
}
