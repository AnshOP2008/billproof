"use client";
/**
 * "Check with a second model": reads this receipt again with a different model, with an
 * optional note from the person, and shows both readings side by side. Fields the models read
 * differently can be switched to the second value, saved as the person's own correction; nothing
 * changes on its own.
 */
import { useId, useState, type FormEvent } from "react";
import { useT } from "@/features/i18n/language";
import { db } from "@/features/intake/db";
import { requestExtraction } from "@/features/intake/extract-client";
import { PROVIDER_LABELS } from "@/lib/extract/api";
import { normaliseExtraction } from "@/lib/extract/normalise";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { agreementCount, compareReads, type FieldComparison } from "@/lib/pipeline/second-opinion";
import { CATEGORIES } from "@/lib/receipt/types";
import { localIsoDate } from "@/lib/shared/dates";
import { correctField } from "./actions";

const INPUT_CLASS =
  "w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";
const BUTTON_CLASS = "rounded-md border border-neutral-500 px-3 py-1.5 font-medium";

interface Opinion {
  readonly model: string;
  readonly comparisons: readonly FieldComparison[];
}

export function SecondOpinion({ record }: { readonly record: ReceiptRecord }) {
  const t = useT();
  const id = useId();
  const [opinion, setOpinion] = useState<Opinion | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = new FormData(event.currentTarget).get("note");
    const image = await db.images.get(record.id);
    if (image === undefined) {
      setStatus(t("opinion.noImage"));
      return;
    }
    setBusy(true);
    setStatus(t("opinion.asking"));
    const response = await requestExtraction({
      image: image.blob,
      sha256: record.sha256,
      pass: "second",
      ...(record.provider === null ? {} : { avoidProvider: record.provider }),
      ...(typeof note === "string" ? { hint: note } : {}),
    });
    setBusy(false);
    if (!response.ok) {
      setStatus(response.error);
      return;
    }
    const read = normaliseExtraction(response.extraction, localIsoDate(new Date()));
    const comparisons = compareReads(record, read);
    setOpinion({ model: PROVIDER_LABELS[response.provider], comparisons });
    setStatus(t("opinion.result", agreementCount(comparisons)));
  }

  const shown = (comparison: FieldComparison, value: string | null) => {
    if (value === null) {
      return "—";
    }
    const category = CATEGORIES.find((entry) => entry === value);
    return comparison.field === "category" && category !== undefined
      ? t(`category.${category}`)
      : value;
  };

  return (
    <details className="rounded-lg border border-neutral-300 p-3 text-sm dark:border-neutral-700">
      <summary className="cursor-pointer font-semibold">{t("opinion.summary")}</summary>
      <form onSubmit={(event) => void ask(event)} className="mt-2 space-y-2">
        <label htmlFor={`${id}-note`} className="block font-medium">
          {t("opinion.noteLabel")}
        </label>
        <input
          id={`${id}-note`}
          name="note"
          maxLength={200}
          placeholder={t("opinion.notePlaceholder")}
          className={INPUT_CLASS}
        />
        <p className="text-muted text-xs">{t("opinion.help")}</p>
        <button type="submit" disabled={busy} className={BUTTON_CLASS}>
          {t("opinion.ask")}
        </button>
      </form>
      <p role="status" className="mt-2 text-xs">
        {status}
      </p>
      {opinion === null ? null : (
        <table className="mt-2 w-full text-left text-xs">
          <caption className="sr-only">{t("opinion.caption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("opinion.field")}</th>
              <th scope="col">{t("opinion.now")}</th>
              <th scope="col">{opinion.model}</th>
              <th scope="col">
                <span className="sr-only">{t("opinion.action")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {opinion.comparisons.map((comparison) => (
              <tr
                key={comparison.field}
                className="border-t border-neutral-300 dark:border-neutral-700"
              >
                <th scope="row" className="py-1 font-medium">
                  {t(`field.${comparison.field}`)}
                </th>
                <td>{shown(comparison, comparison.current)}</td>
                <td>{shown(comparison, comparison.second)}</td>
                <td>
                  {comparison.agreement === "agree" ? t("opinion.agree") : null}
                  {comparison.agreement === "differ" && comparison.second !== null ? (
                    <button
                      type="button"
                      className="underline underline-offset-2"
                      onClick={() => {
                        void correctField(record.id, comparison.field, comparison.second ?? "");
                      }}
                    >
                      {t("opinion.use", { value: shown(comparison, comparison.second) })}
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}
