"use client";
/** Save the whole report to a file, or bring one back: for a new browser, phone or month. */
import { useId, useState } from "react";
import { downloadBlob } from "@/features/export/download";
import { localIsoDate } from "@/lib/shared/dates";
import { errorMessage } from "@/lib/shared/guards";
import { createBackup, restoreBackup } from "./backup-file";

export function BackupPanel() {
  const id = useId();
  const [status, setStatus] = useState("");

  async function save() {
    setStatus("Saving…");
    try {
      const now = new Date();
      downloadBlob(await createBackup(now), `billproof-backup-${localIsoDate(now)}.json`);
      setStatus("Backup saved. Restore it here or in any browser.");
    } catch (error) {
      setStatus(`Could not save the backup: ${errorMessage(error)}`);
    }
  }

  async function restore(file: File) {
    setStatus("Restoring…");
    const result = await restoreBackup(file);
    if (!result.ok) {
      setStatus(`Not restored: ${result.error}.`);
      return;
    }
    const plural = result.added === 1 ? "" : "s";
    setStatus(
      `Restored ${result.added} receipt${plural}; ${result.skipped} already here were kept as they are.`,
    );
  }

  return (
    <section
      data-tour="backup"
      aria-labelledby={`${id}-heading`}
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        Backup
      </h2>
      <p className="text-muted text-sm">
        Your report lives in this browser. Save it to a file to move it or keep it safe.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void save()}
          className="rounded-md border border-neutral-500 px-3 py-2 text-sm font-semibold"
        >
          Save backup
        </button>
        <label
          htmlFor={`${id}-file`}
          className="cursor-pointer rounded-md border border-neutral-500 px-3 py-2 text-sm font-semibold"
        >
          Restore from file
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
