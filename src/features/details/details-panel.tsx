"use client";
/** Who the report is from and for, why, when, and the budget it is filed against. */
import { useId, useState } from "react";
import { validAmount } from "@/lib/extract/normalise";
import type { ReportDetails } from "@/lib/report/details";
import { saveDetails } from "./details-store";

interface DetailsPanelProps {
  readonly details: ReportDetails;
  readonly currency: string;
  /** False until the saved details are read from this browser. */
  readonly ready: boolean;
}

type TextKey = keyof ReportDetails;

const INPUT_CLASS =
  "mt-1 w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-sm text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

export function DetailsPanel({ details, currency, ready }: DetailsPanelProps) {
  const id = useId();
  const [draft, setDraft] = useState<ReportDetails>(details);
  const budgetInvalid = draft.budget.trim() !== "" && validAmount(draft.budget) === null;

  function update(key: TextKey, value: string) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    void saveDetails(next);
  }

  const field = (key: TextKey, label: string, type = "text", placeholder = "") => (
    <label className="block text-sm font-medium" htmlFor={`${id}-${key}`}>
      {label}
      <input
        id={`${id}-${key}`}
        type={type}
        value={draft[key]}
        placeholder={placeholder}
        onChange={(event) => update(key, event.currentTarget.value)}
        className={INPUT_CLASS}
      />
    </label>
  );

  return (
    <section
      data-tour="details"
      aria-busy={!ready}
      aria-labelledby={`${id}-heading`}
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        Report details
      </h2>
      <p className="text-muted text-sm">Printed at the top of the PDF. Saved in this browser.</p>
      <div className="mt-2 grid gap-2">
        {field("preparedBy", "Your name")}
        {field("reportFor", "Report for", "text", "Client, club or team")}
        {field("purpose", "Purpose", "text", "Sales visit to Berlin and Tokyo")}
        <div className="grid grid-cols-2 gap-2">
          {field("tripStart", "From", "date")}
          {field("tripEnd", "To", "date")}
        </div>
        {field("budget", `Budget (${currency}, optional)`, "text", "50000")}
        {budgetInvalid ? (
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            Enter the budget as an amount, such as 50000 or 1,250.00
          </p>
        ) : null}
      </div>
    </section>
  );
}
