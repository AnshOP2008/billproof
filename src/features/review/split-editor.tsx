"use client";
/** Who paid for this receipt and who shares it, for settling up a group trip. */
import { useId, useState, type FormEvent } from "react";
import { useT } from "@/features/i18n/language";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { setSplit } from "./actions";

const INPUT_CLASS =
  "w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

export function SplitEditor({ record }: { readonly record: ReceiptRecord }) {
  const t = useT();
  const id = useId();
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const paidBy = form.get("paidBy");
    const sharedBy = form.get("sharedBy");
    const result = await setSplit(
      record.id,
      typeof paidBy === "string" ? paidBy : "",
      typeof sharedBy === "string" ? sharedBy : "",
    );
    setMessage(result.ok ? t("split.saved") : result.error);
  }

  return (
    <details
      data-tour="split"
      className="rounded-lg border border-neutral-300 p-3 text-sm dark:border-neutral-700"
    >
      <summary className="cursor-pointer font-semibold">
        {record.paidBy === null
          ? t("split.summary")
          : t("split.summaryPaid", { name: record.paidBy })}
      </summary>
      <form onSubmit={(event) => void save(event)} className="mt-2 grid gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-paid`} className="font-medium">
            {t("split.paidBy")}
          </label>
          <input
            id={`${id}-paid`}
            name="paidBy"
            defaultValue={record.paidBy ?? ""}
            autoComplete="off"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={`${id}-shared`} className="font-medium">
            {t("split.sharedBy")}
          </label>
          <input
            id={`${id}-shared`}
            name="sharedBy"
            defaultValue={record.sharedBy.join(", ")}
            autoComplete="off"
            className={INPUT_CLASS}
          />
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="submit" className="rounded-md border border-current px-3 py-1 font-medium">
            {t("split.saveButton")}
          </button>
          <p role="status">{message}</p>
        </div>
      </form>
    </details>
  );
}
