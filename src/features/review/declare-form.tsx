"use client";
/**
 * "Lost a receipt?": add the expense by hand. It is checked like a correction, counted, and
 * always marked as having no receipt on the card, in the checklist and in both exports.
 */
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { CATEGORIES, CATEGORY_LABELS, REVIEWED_FIELDS } from "@/lib/receipt/types";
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
  const id = useId();
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await addDeclaredExpense(formValues(form));
    if (result.ok) {
      form.reset();
      setMessage("Added. It is counted and marked as having no receipt.");
    } else {
      setMessage(`Not added: ${result.error}.`);
    }
  }

  const label = (field: string, text: string, input: ReactNode) => (
    <div className="text-sm font-medium">
      <label htmlFor={`${id}-${field}`}>{text}</label>
      {input}
    </div>
  );

  return (
    <details
      data-tour="declare"
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <summary className="cursor-pointer font-semibold">
        Lost a receipt? Add the expense by hand
      </summary>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 sm:grid-cols-2">
        {label(
          "merchant",
          "Where",
          <input id={`${id}-merchant`} name="merchant" className={INPUT_CLASS} />,
        )}
        {label(
          "date",
          "Date",
          <input id={`${id}-date`} name="date" type="date" className={INPUT_CLASS} />,
        )}
        {label(
          "total",
          "Amount",
          <input id={`${id}-total`} name="total" inputMode="decimal" className={INPUT_CLASS} />,
        )}
        {label(
          "currency",
          "Currency",
          <input
            id={`${id}-currency`}
            name="currency"
            defaultValue={reportCurrency}
            className={INPUT_CLASS}
          />,
        )}
        {label(
          "category",
          "Category",
          <select
            id={`${id}-category`}
            name="category"
            defaultValue="other"
            className={INPUT_CLASS}
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>,
        )}
        {label(
          "tax",
          "Tax (optional)",
          <input id={`${id}-tax`} name="tax" inputMode="decimal" className={INPUT_CLASS} />,
        )}
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="rounded-md border border-neutral-500 px-3 py-2 text-sm font-semibold"
          >
            Add expense without a receipt
          </button>
          <p role="status" className="mt-2 text-sm font-medium">
            {message}
          </p>
        </div>
      </form>
    </details>
  );
}
