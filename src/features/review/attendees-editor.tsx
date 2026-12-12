"use client";
/** "Who was there?" on meal and entertainment receipts: names for the approver, cost per head. */
import { useId, useState, type FormEvent } from "react";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { headcount, perPerson } from "@/lib/receipt/attendees";
import type { ReportRow } from "@/lib/report/totals";
import { setAttendees } from "./actions";

const INPUT_CLASS =
  "w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

function summaryText(named: number, people: number, each: string | null, currency: string) {
  if (named === 0) {
    return "Who was there?";
  }
  const share = each === null ? "" : `: ${each} ${currency} each`;
  return `${String(people)} people${share}`;
}

interface AttendeesEditorProps {
  readonly record: ReceiptRecord;
  readonly row: ReportRow | undefined;
  readonly reportCurrency: string;
}

export function AttendeesEditor({ record, row, reportCurrency }: AttendeesEditorProps) {
  const id = useId();
  const [message, setMessage] = useState("");
  const attendees = record.attendees ?? [];
  const people = headcount(record.sharedBy, attendees);
  const each = row?.counted === true ? perPerson(row.convertedTotal, people, reportCurrency) : null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const names = new FormData(event.currentTarget).get("attendees");
    const result = await setAttendees(record.id, typeof names === "string" ? names : "");
    setMessage(result.ok ? "Attendees saved." : result.error);
  }

  return (
    <details className="rounded-lg border border-neutral-300 p-3 text-sm dark:border-neutral-700">
      <summary className="cursor-pointer font-semibold">
        {summaryText(attendees.length, people, each, reportCurrency)}
      </summary>
      <form onSubmit={(event) => void save(event)} className="mt-2 space-y-2">
        <label htmlFor={`${id}-attendees`} className="block font-medium">
          Attendees, with company for guests (comma-separated)
        </label>
        <input
          id={`${id}-attendees`}
          key={attendees.join("\n")}
          name="attendees"
          defaultValue={attendees.join(", ")}
          placeholder="Me, Priya (Acme), Ken (Acme)"
          autoComplete="off"
          className={INPUT_CLASS}
        />
        <p className="text-muted text-xs">
          Approvers ask who was at a business meal; a per-person policy limit divides the bill by
          this count.
        </p>
        <div className="flex items-center gap-3">
          <button type="submit" className="rounded-md border border-current px-3 py-1 font-medium">
            Save attendees
          </button>
          {message === "" ? null : <span role="status">{message}</span>}
        </div>
      </form>
    </details>
  );
}
