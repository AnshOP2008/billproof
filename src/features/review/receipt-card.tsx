"use client";
/**
 * One receipt under review: the image, every field with its confidence, the problems found and
 * what the agent did. Anything not trusted is said plainly, with the action that fixes it.
 */
import { receiptTitle } from "@/lib/pipeline/continuation";
import type { Issue } from "@/lib/pipeline/issues";
import { effectiveField, type ReceiptRecord } from "@/lib/pipeline/record";
import { REVIEWED_FIELDS } from "@/lib/receipt/types";
import type { ReportRow } from "@/lib/report/totals";
import { keepDespiteDuplicate, removeReceipt, retryReceipt } from "./actions";
import { FieldRow } from "./field-row";
import { ReceiptImage } from "./receipt-image";
import { ChargedEditor } from "./charged-editor";
import { SplitEditor } from "./split-editor";
import { AttendeesEditor } from "./attendees-editor";
import { ATTENDEE_CATEGORIES } from "@/lib/receipt/attendees";
import { StepList } from "./step-list";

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
  const title = receiptTitle(record);
  const headingId = `receipt-${record.id}`;
  return (
    <article
      id={headingId}
      data-tour="receipt"
      aria-labelledby={`${headingId}-title`}
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={`${headingId}-title`} className="font-semibold break-all">
          {title}
        </h3>
        <CountedBadge row={row} reportCurrency={reportCurrency} />
      </header>
      <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-3">
          <ReceiptImage id={record.id} label={title} />
          <div data-tour="agent">
            <StepList steps={record.steps} />
          </div>
        </div>
        <div className="space-y-3">
          <IssueList issues={issues} recordId={record.id} />
          {policyFlags.length > 0 ? (
            <ul
              className="space-y-1 text-sm font-medium text-amber-800 dark:text-amber-300"
              aria-label="Policy flags"
            >
              {policyFlags.map((flag) => (
                <li key={flag}>
                  <span aria-hidden="true">⚑ </span>Policy: {flag}
                </li>
              ))}
            </ul>
          ) : null}
          {auditNotes.length > 0 ? (
            <ul
              className="space-y-1 text-sm font-medium text-amber-800 dark:text-amber-300"
              aria-label="Audit notes"
            >
              {auditNotes.map((note) => (
                <li key={note}>
                  <span aria-hidden="true">◆ </span>Audit: {note}
                </li>
              ))}
            </ul>
          ) : null}
          <div data-tour="fields" className="grid gap-2 2xl:grid-cols-2">
            {REVIEWED_FIELDS.map((field) => (
              <FieldRow
                key={field}
                receiptId={record.id}
                field={field}
                effective={effectiveField(record, field)}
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
          <div data-tour="receipt-actions" className="flex flex-wrap gap-3 text-sm">
            {canRetry ? (
              <button
                type="button"
                onClick={() => void retryReceipt(record.id, reportCurrency)}
                className="rounded-md border border-neutral-500 px-3 py-1.5 font-medium"
              >
                Read again
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void removeReceipt(record.id)}
              className="rounded-md border border-neutral-500 px-3 py-1.5 font-medium"
            >
              Remove receipt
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
  if (row?.counted === true && row.convertedTotal !== null) {
    return (
      <p className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-900 dark:bg-green-900 dark:text-green-50">
        Counted: {row.convertedTotal} {reportCurrency}
      </p>
    );
  }
  return (
    <p className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-900 dark:text-amber-50">
      Not in the total yet
    </p>
  );
}

interface IssueListProps {
  readonly issues: readonly Issue[];
  readonly recordId: string;
}

function IssueList({ issues, recordId }: IssueListProps) {
  if (issues.length === 0) {
    return (
      <p className="text-sm font-medium text-green-800 dark:text-green-300">No problems found.</p>
    );
  }
  return (
    <ul data-tour="issues" className="space-y-1 text-sm" aria-label="Problems found">
      {issues.map((issue) => (
        <li
          key={`${issue.kind}-${issue.field ?? issue.relatedId ?? ""}`}
          className="flex flex-wrap gap-2"
        >
          <span>
            <span aria-hidden="true">⚠ </span>
            {issue.message}
          </span>
          {issue.kind === "duplicate" && issue.relatedId !== undefined ? (
            <a href={`#receipt-${issue.relatedId}`} className="underline underline-offset-2">
              See the other receipt
            </a>
          ) : null}
          {issue.heldOut === true ? (
            <button
              type="button"
              onClick={() => void keepDespiteDuplicate(recordId)}
              className="font-medium underline underline-offset-2"
            >
              Not a duplicate: keep both
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
