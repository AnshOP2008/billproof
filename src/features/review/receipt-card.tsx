"use client";
/**
 * One receipt under review: the image, every field with its confidence, the problems found and
 * what the agent did. Anything not trusted is said plainly, with the action that fixes it.
 */
import { receiptTitle } from "@/lib/pipeline/continuation";
import type { Issue } from "@/lib/pipeline/issues";
import { effectiveField, type ReceiptRecord } from "@/lib/pipeline/record";
import { useState } from "react";
import { useT } from "@/features/i18n/language";
import { locateField } from "@/lib/receipt/locate";
import { REVIEWED_FIELDS, type ReviewedField } from "@/lib/receipt/types";
import type { ReportRow } from "@/lib/report/totals";
import { keepDespiteDuplicate, removeReceipt, retryReceipt } from "./actions";
import { FieldRow } from "./field-row";
import { ReceiptImage } from "./receipt-image";
import { ChargedEditor } from "./charged-editor";
import { SplitEditor } from "./split-editor";
import { AttendeesEditor } from "./attendees-editor";
import { BillableEditor } from "./billable-editor";
import { ATTENDEE_CATEGORIES } from "@/lib/receipt/attendees";
import { StepList } from "./step-list";
import { SecondOpinion } from "./second-opinion";
import { TaxIds } from "./tax-ids";

interface ReceiptCardProps {
  readonly record: ReceiptRecord;
  readonly row: ReportRow | undefined;
  readonly issues: readonly Issue[];
  readonly reportCurrency: string;
  readonly canRetry: boolean;
  readonly policyFlags: readonly string[];
  readonly auditNotes: readonly string[];
}

export function ReceiptCard({
  record,
  row,
  issues,
  reportCurrency,
  canRetry,
  policyFlags,
  auditNotes,
}: ReceiptCardProps) {
  const t = useT();
  const title = receiptTitle(record);
  const headingId = `receipt-${record.id}`;
  const [shown, setShown] = useState<ReviewedField | null>(null);
  const shownValue = shown === null ? null : effectiveField(record, shown).value;
  const boxes = shown === null ? [] : locateField(shown, shownValue, record.ocrWords ?? []);
  return (
    <article
      id={headingId}
      data-tour="receipt"
      aria-labelledby={`${headingId}-title`}
      className="surface-card p-4"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={`${headingId}-title`} className="font-semibold break-all">
          {title}
        </h3>
        <CountedBadge row={row} reportCurrency={reportCurrency} />
      </header>
      <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-3">
          <ReceiptImage id={record.id} label={title} boxes={boxes} />
          <WhereNote
            field={shown}
            value={shownValue}
            found={boxes.length}
            hasOcr={record.ocrWords !== undefined}
          />
          <div data-tour="agent">
            <StepList steps={record.steps} stopped={canRetry} />
          </div>
        </div>
        <div className="space-y-3">
          <IssueList issues={issues} recordId={record.id} />
          {policyFlags.length > 0 ? (
            <ul
              className="space-y-1 text-sm font-medium text-amber-800 dark:text-amber-300"
              aria-label={t("card.policyFlags")}
            >
              {policyFlags.map((flag) => (
                <li key={flag}>
                  <span aria-hidden="true">⚑ </span>
                  {t("card.policy")} <span lang="en">{flag}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {auditNotes.length > 0 ? (
            <ul
              className="space-y-1 text-sm font-medium text-amber-800 dark:text-amber-300"
              aria-label={t("card.auditNotes")}
            >
              {auditNotes.map((note) => (
                <li key={note}>
                  <span aria-hidden="true">◆ </span>
                  {t("card.audit")} <span lang="en">{note}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <TaxIds ids={row?.taxIds} />
          <div data-tour="fields" className="grid gap-2 2xl:grid-cols-2">
            {REVIEWED_FIELDS.map((field) => (
              <FieldRow
                key={field}
                receiptId={record.id}
                field={field}
                effective={effectiveField(record, field)}
                onShow={() => {
                  setShown(field);
                }}
              />
            ))}
          </div>
          {record.read !== null || record.declared === true ? (
            <ChargedEditor record={record} reportCurrency={reportCurrency} />
          ) : null}
          {(row !== undefined &&
            row.category !== null &&
            ATTENDEE_CATEGORIES.includes(row.category)) ||
          (record.attendees ?? []).length > 0 ? (
            <AttendeesEditor record={record} row={row} reportCurrency={reportCurrency} />
          ) : null}
          <SplitEditor record={record} />
          <BillableEditor record={record} />
          {record.read === null || record.declared === true ? null : (
            <SecondOpinion record={record} />
          )}
          <div data-tour="receipt-actions" className="flex flex-wrap gap-3 text-sm">
            {canRetry ? (
              <button
                type="button"
                onClick={() => void retryReceipt(record.id, reportCurrency)}
                className="rounded-md border border-neutral-500 px-3 py-1.5 font-medium"
              >
                {t("card.readAgain")}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void removeReceipt(record.id)}
              className="rounded-md border border-neutral-500 px-3 py-1.5 font-medium"
            >
              {t("card.remove")}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function CountedBadge({
  row,
  reportCurrency,
}: {
  row: ReportRow | undefined;
  reportCurrency: string;
}) {
  const t = useT();
  if (row?.counted === true && row.convertedTotal !== null) {
    return (
      <p className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-900 dark:bg-green-900 dark:text-green-50">
        {t("card.counted", { amount: row.convertedTotal, currency: reportCurrency })}
      </p>
    );
  }
  return (
    <p className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-900 dark:text-amber-50">
      {t("card.notCounted")}
    </p>
  );
}

interface IssueListProps {
  readonly issues: readonly Issue[];
  readonly recordId: string;
}

function IssueList({ issues, recordId }: IssueListProps) {
  const t = useT();
  if (issues.length === 0) {
    return (
      <p className="text-sm font-medium text-green-800 dark:text-green-300">
        {t("card.noProblems")}
      </p>
    );
  }
  return (
    <ul data-tour="issues" className="space-y-1 text-sm" aria-label={t("card.problems")}>
      {issues.map((issue) => (
        <li
          key={`${issue.kind}-${issue.field ?? issue.relatedId ?? ""}`}
          className="flex flex-wrap gap-2"
        >
          <span lang="en">
            <span aria-hidden="true">⚠ </span>
            {issue.message}
          </span>
          {issue.kind === "duplicate" && issue.relatedId !== undefined ? (
            <a href={`#receipt-${issue.relatedId}`} className="underline underline-offset-2">
              {t("card.seeOther")}
            </a>
          ) : null}
          {issue.heldOut === true ? (
            <button
              type="button"
              onClick={() => void keepDespiteDuplicate(recordId)}
              className="font-medium underline underline-offset-2"
            >
              {t("card.keepBoth")}
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

interface WhereNoteProps {
  readonly field: ReviewedField | null;
  readonly value: string | null;
  readonly found: number;
  readonly hasOcr: boolean;
}

/** Says what the outline on the photo shows, or that the OCR check could not find the value. */
function WhereNote({ field, value, found, hasOcr }: WhereNoteProps) {
  const t = useT();
  if (field === null || field === "category" || value === null || !hasOcr) {
    return null;
  }
  const name = t(`field.${field}`).toLowerCase();
  return (
    <p role="status" className="text-muted text-xs">
      {found > 0 ? t("card.outlined", { field: name }) : t("card.notFoundByOcr", { field: name })}
    </p>
  );
}
