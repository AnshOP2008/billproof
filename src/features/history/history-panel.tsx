"use client";
/** "Start a new report" and the list of past reports, newest first. */
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { useT } from "@/features/i18n/language";
import { db } from "@/features/intake/db";
import { newestFirst, type ArchivedReport } from "@/lib/history/archive";
import { deleteArchive, reopenReport, startNewReport, type CurrentReport } from "./history-store";

interface HistoryPanelProps {
  readonly current: CurrentReport;
  readonly receiptCount: number;
  readonly busy: boolean;
}

const BUTTON = "rounded-md border border-current px-3 py-1 font-medium disabled:opacity-50";

export function HistoryPanel({ current, receiptCount, busy }: HistoryPanelProps) {
  const t = useT();
  const EMPTY_NOW = t("history.emptyNow");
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
        ? t("history.reopenedKept", { name: archive.name })
        : t("history.reopened", { name: archive.name }),
    );
  }

  async function remove(archive: ArchivedReport) {
    if (window.confirm(t("history.confirmDelete", { name: archive.name }))) {
      await deleteArchive(archive);
      setMessage(t("history.deleted", { name: archive.name }));
    }
  }

  return (
    <details data-tour="history" className="surface-card p-4 text-sm">
      <summary className="cursor-pointer font-semibold">
        {archives.length > 0
          ? t("history.summaryCount", { count: archives.length })
          : t("history.summary")}
      </summary>
      <div className="mt-3 space-y-3">
        <p>{t("history.help")}</p>
        <button
          type="button"
          onClick={() => void startNew()}
          disabled={receiptCount === 0 || busy}
          className={BUTTON}
        >
          {t("history.start")}
        </button>
        {busy ? <p>{t("history.busy")}</p> : null}
        {archives.length > 0 ? (
          <ul className="space-y-2" aria-label={t("history.list")}>
            {archives.map((archive) => (
              <li
                key={archive.id}
                className="rounded-lg border border-neutral-300 p-2 dark:border-neutral-700"
              >
                <p className="font-medium">{archive.name}</p>
                <p>
                  {t("history.line", {
                    count: archive.receipts.length,
                    total: archive.total,
                    currency: archive.currency,
                    date: archive.archivedAt.slice(0, 10),
                  })}
                </p>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void reopen(archive)}
                    className={BUTTON}
                    disabled={busy}
                  >
                    {t("history.reopen")}
                  </button>
                  <button type="button" onClick={() => void remove(archive)} className={BUTTON}>
                    {t("history.delete")}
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
