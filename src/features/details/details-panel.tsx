"use client";
/** Who the report is from and for, why, when, the budget and any cash advance received. */
import { useId, useState } from "react";
import { useT } from "@/features/i18n/language";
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
  const t = useT();
  const id = useId();
  const [draft, setDraft] = useState<ReportDetails>(details);
  const budgetInvalid = draft.budget.trim() !== "" && validAmount(draft.budget) === null;
  const advanceInvalid = draft.advance.trim() !== "" && validAmount(draft.advance) === null;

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
      className="surface-card p-4"
    >
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {t("details.heading")}
      </h2>
      <p className="text-muted text-sm">{t("details.help")}</p>
      <div className="mt-2 grid gap-2">
        {field("preparedBy", t("details.name"))}
        {field("reportFor", t("details.reportFor"), "text", t("details.reportForHint"))}
        {field("purpose", t("details.purpose"), "text", t("details.purposeHint"))}
        <div className="grid grid-cols-2 gap-2">
          {field("tripStart", t("details.from"), "date")}
          {field("tripEnd", t("details.to"), "date")}
        </div>
        {field("budget", t("details.budget", { currency }), "text", "50000")}
        {budgetInvalid ? (
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {t("details.budgetInvalid")}
          </p>
        ) : null}
        {field("advance", t("details.advance", { currency }), "text", "20000")}
        {advanceInvalid ? (
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {t("details.advanceInvalid")}
          </p>
        ) : null}
      </div>
    </section>
  );
}
