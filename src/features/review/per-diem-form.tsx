"use client";
/**
 * "Paid a daily allowance?": a per diem entry. The person types the city or trip, the first and
 * last day and the company's rate per day; the days and the total are worked out in code.
 */
import { useId, useState, type FormEvent } from "react";
import type { PerDiemInput } from "@/lib/pipeline/per-diem";
import { useT } from "@/features/i18n/language";
import { addPerDiem } from "./actions";

const INPUT_CLASS =
  "mt-1 w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-sm text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

const FIELDS = [
  ["place", "perDiem.place", "text"],
  ["first", "perDiem.first", "date"],
  ["last", "perDiem.last", "date"],
  ["rate", "perDiem.rate", "text"],
] as const;

function text(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
}

function formValues(form: HTMLFormElement, currency: string): PerDiemInput {
  const data = new FormData(form);
  const first = text(data, "first");
  return {
    place: text(data, "place"),
    first,
    last: text(data, "last") || first,
    rate: text(data, "rate"),
    currency,
  };
}

export function PerDiemForm({ reportCurrency }: { readonly reportCurrency: string }) {
  const t = useT();
  const id = useId();
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await addPerDiem(formValues(form, reportCurrency));
    if (result.ok) {
      form.reset();
      setMessage(t("perDiem.added"));
    } else {
      setMessage(t("form.notAdded", { error: result.error }));
    }
  }

  return (
    <details className="surface-card p-4">
      <summary className="cursor-pointer font-semibold">{t("perDiem.summary")}</summary>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 sm:grid-cols-2">
        {FIELDS.map(([name, label, type]) => (
          <div key={name} className="text-sm font-medium">
            <label htmlFor={`${id}-${name}`}>
              {name === "rate" ? `${t(label)} (${reportCurrency})` : t(label)}
            </label>
            <input
              id={`${id}-${name}`}
              name={name}
              type={type}
              inputMode={name === "rate" ? "decimal" : undefined}
              autoComplete="off"
              className={INPUT_CLASS}
            />
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" className="rounded-md border border-current px-3 py-1 font-medium">
            {t("perDiem.submit")}
          </button>
          <p role="status" className="text-sm">
            {message}
          </p>
        </div>
      </form>
    </details>
  );
}
