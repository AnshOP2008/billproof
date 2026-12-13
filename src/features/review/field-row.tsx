"use client";
/**
 * One reviewed field: its value (editable), how sure the agent is and why, and a button to
 * confirm it as read. Saving a correction re-runs the checks through the live report.
 */
import { useId, useState, type FormEvent } from "react";
import type { EffectiveField } from "@/lib/pipeline/record";
import { CATEGORIES, type ReviewedField } from "@/lib/receipt/types";
import { useT } from "@/features/i18n/language";
import { confirmField, correctField } from "./actions";
import { LEVEL_STYLE } from "./confidence-style";

interface FieldRowProps {
  readonly receiptId: string;
  readonly field: ReviewedField;
  readonly effective: EffectiveField;
  /** Called when the person points at or tabs into the field, to outline it on the photo. */
  readonly onShow?: () => void;
}

export function FieldRow({ receiptId, field, effective, onShow }: FieldRowProps) {
  const t = useT();
  const id = useId();
  const [error, setError] = useState("");
  const style = LEVEL_STYLE[effective.level];
  const whyId = `${id}-why`;
  const errorId = `${id}-error`;
  const canConfirm = effective.source === "read" && effective.level !== "high";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("value");
    if (typeof text !== "string" || text.trim() === (effective.value ?? "")) {
      setError("");
      return;
    }
    const result = await correctField(receiptId, field, text);
    setError(result.ok ? "" : result.error);
  }

  return (
    <form
      onSubmit={(event) => void save(event)}
      className={`rounded-lg border-l-4 p-3 ${style.className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {t(`field.${field}`)}
        </label>
        <span className="text-xs font-semibold tracking-wide uppercase">
          {t(`level.${effective.level}`)}
        </span>
      </div>
      <div className="mt-1 flex gap-2">
        <FieldInput
          id={id}
          field={field}
          value={effective.value}
          describedBy={error === "" ? whyId : `${whyId} ${errorId}`}
          invalid={error !== ""}
          onShow={onShow}
        />
        <button
          type="submit"
          className="rounded-md border border-current px-3 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10"
        >
          {t("field.save")}
        </button>
      </div>
      <p id={whyId} className="mt-1 text-xs">
        {effective.reasons.join(". ")}
      </p>
      {error === "" ? null : (
        <p id={errorId} role="alert" className="mt-1 text-sm font-semibold">
          {error}
        </p>
      )}
      {canConfirm && effective.value !== null ? (
        <button
          type="button"
          onClick={() => void confirmField(receiptId, field)}
          className="mt-2 text-sm font-medium underline underline-offset-2"
        >
          {t("field.confirm", { field: t(`field.${field}`).toLowerCase() })}
        </button>
      ) : null}
    </form>
  );
}

interface FieldInputProps {
  readonly id: string;
  readonly field: ReviewedField;
  readonly value: string | null;
  readonly describedBy: string;
  readonly invalid: boolean;
  readonly onShow: (() => void) | undefined;
}

const INPUT_CLASS =
  "min-w-0 flex-1 rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

function FieldInput({ id, field, value, describedBy, invalid, onShow }: FieldInputProps) {
  const t = useT();
  const shared = {
    id,
    name: "value",
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
    onFocus: onShow,
    onMouseEnter: onShow,
    className: INPUT_CLASS,
  };
  if (field === "category") {
    return (
      <select key={value ?? "none"} defaultValue={value ?? ""} {...shared}>
        <option value="" disabled>
          {t("field.chooseCategory")}
        </option>
        {CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {t(`category.${category}`)}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      key={value ?? "none"}
      defaultValue={value ?? ""}
      placeholder={value === null ? t("field.notOnReceipt") : undefined}
      inputMode={field === "total" || field === "tax" ? "decimal" : undefined}
      autoComplete="off"
      {...shared}
    />
  );
}
