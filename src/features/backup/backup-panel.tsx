"use client";
/** Save the whole report to a file, or bring one back: for a new browser, phone or month. */
import { useId, useState } from "react";
import { useT } from "@/features/i18n/language";
import { downloadBlob } from "@/features/export/download";
import { localIsoDate } from "@/lib/shared/dates";
import { errorMessage } from "@/lib/shared/guards";
import { createBackup, restoreBackup } from "./backup-file";

export function BackupPanel() {
  const t = useT();
  const id = useId();
  const [status, setStatus] = useState("");

  async function save() {
    setStatus(t("backup.saving"));
    try {
      const now = new Date();
      downloadBlob(await createBackup(now), `billproof-backup-${localIsoDate(now)}.json`);
      setStatus(t("backup.saved"));
    } catch (error) {
      setStatus(t("backup.saveFailed", { error: errorMessage(error) }));
    }
  }

  async function restore(file: File) {
    setStatus(t("backup.restoring"));
    const result = await restoreBackup(file);
    if (!result.ok) {
      setStatus(t("backup.notRestored", { error: result.error }));
      return;
    }
    setStatus(t("backup.restored", { count: result.added, skipped: result.skipped }));
  }

  return (
    <section data-tour="backup" aria-labelledby={`${id}-heading`} className="surface-card p-4">
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {t("backup.heading")}
      </h2>
      <p className="text-muted text-sm">{t("backup.help")}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void save()}
          className="rounded-md border border-neutral-500 px-3 py-2 text-sm font-semibold"
        >
          {t("backup.save")}
        </button>
        <label
          htmlFor={`${id}-file`}
          className="cursor-pointer rounded-md border border-neutral-500 px-3 py-2 text-sm font-semibold"
        >
          {t("backup.restore")}
        </label>
        <input
          id={`${id}-file`}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file !== undefined) {
              void restore(file);
            }
          }}
        />
      </div>
      <p role="status" className="mt-2 text-sm font-medium">
        {status}
      </p>
    </section>
  );
}
