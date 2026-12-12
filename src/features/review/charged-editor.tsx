"use client";
/**
 * "My bank charged a different amount": the amount from the person's statement, in the report
 * currency, replaces the converted amount for this receipt. Code still does every sum.
 */
import { useId, useState, type FormEvent } from "react";
import { chargedIn } from "@/lib/pipeline/charged";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { clearCharged, setCharged } from "./actions";

const INPUT_CLASS =
  "w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

interface ChargedEditorProps {
  readonly record: ReceiptRecord;
  readonly reportCurrency: string;
}

export function ChargedEditor({ record, reportCurrency }: ChargedEditorProps) {
  const id = useId();
  const [message, setMessage] = useState("");
  const charged = chargedIn(record, reportCurrency);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = new FormData(event.currentTarget).get("charged");
    const result = await setCharged(
      record.id,
      typeof amount === "string" ? amount : "",
      reportCurrency,
    );
    setMessage(result.ok ? "Statement amount saved." : result.error);
  }

  async function clear() {
    await clearCharged(record.id);
    setMessage("Back to the ECB rate.");
  }

  return (
    <details
      data-tour="charged"
      className="rounded-lg border border-neutral-300 p-3 text-sm dark:border-neutral-700"
    >
      <summary className="cursor-pointer font-semibold">
        {charged === null
          ? "Bank charged a different amount?"
          : `Charged on your statement: ${charged} ${reportCurrency}`}
      </summary>
      <form onSubmit={(event) => void save(event)} className="mt-2 grid gap-2">
        <p>
          Banks add a margin to the exchange rate. Type what your statement shows and the report
          uses it for this receipt, next to what the ECB rate would give.
        </p>
        <div>
          <label htmlFor={`${id}-charged`} className="font-medium">
            Amount charged ({reportCurrency})
          </label>
          <input
            id={`${id}-charged`}
            name="charged"
            inputMode="decimal"
            defaultValue={charged ?? ""}
            autoComplete="off"
            className={INPUT_CLASS}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="rounded-md border border-current px-3 py-1 font-medium">
            Use this amount
          </button>
          {charged === null ? null : (
            <button
              type="button"
              onClick={() => void clear()}
              className="rounded-md border border-current px-3 py-1 font-medium"
            >
              Use the ECB rate
            </button>
          )}
          <p role="status">{message}</p>
        </div>
      </form>
    </details>
  );
}
