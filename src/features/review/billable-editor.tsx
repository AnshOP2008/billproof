"use client";
/** "Bill this to a client?": marks a cost to invoice on, for freelancers and agencies. */
import { useId, useState, type FormEvent } from "react";
import { useT } from "@/features/i18n/language";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { setBillable } from "./actions";

const INPUT_CLASS =
  "w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

export function BillableEditor({ record }: { readonly record: ReceiptRecord }) {
  const t = useT();
  const id = useId();
  const [message, setMessage] = useState("");
  const client = record.billableTo ?? "";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = new FormData(event.currentTarget).get("client");
    const result = await setBillable(record.id, typeof typed === "string" ? typed : "");
    setMessage(result.ok ? t("billable.saved") : result.error);
  }

  return (
    <details className="rounded-lg border border-neutral-300 p-3 text-sm dark:border-neutral-700">
      <summary className="cursor-pointer font-semibold">
        {client === "" ? t("billable.summary") : t("billable.summaryTo", { client })}
      </summary>
      <form onSubmit={(event) => void save(event)} className="mt-2 space-y-2">
        <label htmlFor={`${id}-client`} className="block font-medium">
          {t("billable.label")}
        </label>
        <input
          id={`${id}-client`}
          key={client}
          name="client"
          defaultValue={client}
          placeholder="Acme GmbH"
          autoComplete="off"
          className={INPUT_CLASS}
        />
        <p className="text-muted text-xs">{t("billable.help")}</p>
        <div className="flex items-center gap-3">
          <button type="submit" className="rounded-md border border-current px-3 py-1 font-medium">
            {t("billable.save")}
          </button>
          {message === "" ? null : <span role="status">{message}</span>}
        </div>
      </form>
    </details>
  );
}
