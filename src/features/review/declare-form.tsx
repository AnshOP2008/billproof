"use client";
/**
 * "Lost a receipt?": add the expense by hand. It is checked like a correction, counted, and
 * always marked as having no receipt on the card, in the checklist and in both exports.
 */
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useT } from "@/features/i18n/language";
import { CATEGORIES, REVIEWED_FIELDS } from "@/lib/receipt/types";
import type { DeclaredInput } from "@/lib/pipeline/declared";
import { addDeclaredExpense } from "./actions";

const INPUT_CLASS =
  "mt-1 w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-sm text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

function formValues(form: HTMLFormElement): DeclaredInput {
  const data = new FormData(form);
  const values: Record<string, string> = {};
  for (const field of REVIEWED_FIELDS) {
    const value = data.get(field);
    values[field] = typeof value === "string" ? value : "";
  }
  return values;
}

export function DeclareForm({ reportCurrency }: { readonly reportCurrency: string }) {
  const t = useT();
  const id = useId();
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await addDeclaredExpense(formValues(form));
    if (result.ok) {
      form.reset();
      setMessage(t("declare.added"));
    } else {
      setMessage(t("form.notAdded", { error: result.error }));
    }
  }

  const label = (field: string, text: string, input: ReactNode) => (
    <div className="text-sm font-medium">
      <label htmlFor={`${id}-${field}`}>{text}</label>
      {input}
    </div>
  );

  return (
    <details data-tour="declare" className="surface-card p-4">
      <summary className="cursor-pointer font-semibold">{t("declare.summary")}</summary>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 sm:grid-cols-2">
        {label(
          "merchant",
          t("declare.where"),
          <input id={`${id}-merchant`} name="merchant" className={INPUT_CLASS} />,
        )}
        {label(
          "date",
          t("field.date"),
          <input id={`${id}-date`} name="date" type="date" className={INPUT_CLASS} />,
        )}
        {label(
          "total",
          t("declare.amount"),
          <input id={`${id}-total`} name="total" inputMode="decimal" className={INPUT_CLASS} />,
        )}
        {label(
          "currency",
          t("field.currency"),
          <input
            id={`${id}-currency`}
            name="currency"
            defaultValue={reportCurrency}
            className={INPUT_CLASS}
          />,
        )}
        {label(
          "category",
          t("field.category"),
          <select
            id={`${id}-category`}
            name="category"
            defaultValue="other"
            className={INPUT_CLASS}
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t(`category.${category}`)}
              </option>
            ))}
          </select>,
        )}
        {label(
          "tax",
          t("declare.taxOptional"),
          <input id={`${id}-tax`} name="tax" inputMode="decimal" className={INPUT_CLASS} />,
        )}
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="rounded-md border border-neutral-500 px-3 py-2 text-sm font-semibold"
          >
            {t("declare.submit")}
          </button>
          <p role="status" className="mt-2 text-sm font-medium">
            {message}
          </p>
        </div>
      </form>
    </details>
  );
}
