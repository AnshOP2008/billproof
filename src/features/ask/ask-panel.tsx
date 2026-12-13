"use client";
/**
 * Ask the report a question. The answer links to the receipts it is based on, shows which
 * tools the agent used, and warns about any number the tools did not return.
 */
import { useId, useState, type FormEvent } from "react";
import { MAX_QUESTION_LENGTH, type AskResponse } from "@/lib/ask/api";
import { describeAnswerSource, readReply } from "@/lib/ask/reply-view";
import { canAddToReport } from "@/lib/report/ai-summary";
import { toAskRows } from "@/lib/ask/rows";
import type { ReportRow } from "@/lib/report/totals";
import { localIsoDate } from "@/lib/shared/dates";
import { askQuestion } from "./ask-client";
import { saveAiSummary } from "./summary-store";
import { VoiceButton } from "./voice-button";

const SUGGESTIONS = [
  "How much did we spend on local transport in March?",
  "How much did I spend on meals?",
  "What was my biggest expense?",
  "How much did I spend each week?",
  "Which receipts are not counted yet?",
  "Summarise this report for my manager",
] as const;

interface AskPanelProps {
  readonly rows: readonly ReportRow[];
  readonly currency: string;
  readonly paidBy: ReadonlyMap<string, string | null>;
  readonly titles: ReadonlyMap<string, string>;
  /** Identifies the report as it is now; a summary is saved with the report it was written for. */
  readonly fingerprint: string;
}

export function AskPanel({ rows, currency, paidBy, titles, fingerprint }: AskPanelProps) {
  const inputId = useId();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<unknown>(null);
  const [askedFor, setAskedFor] = useState("");

  async function ask(text: string) {
    setQuestion(text);
    setBusy(true);
    setReply(null);
    setAskedFor(fingerprint);
    setReply(
      await askQuestion({
        question: text,
        currency,
        today: localIsoDate(new Date()),
        rows: toAskRows(rows, paidBy),
      }),
    );
    setBusy(false);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (question.trim() !== "" && !busy) {
      void ask(question.trim());
    }
  }

  return (
    <section
      data-tour="ask"
      aria-labelledby={`${inputId}-heading`}
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id={`${inputId}-heading`} className="text-lg font-semibold">
        Ask about your expenses
      </h2>
      <form onSubmit={onSubmit} className="mt-2 flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          Your question
        </label>
        <input
          id={inputId}
          value={question}
          maxLength={MAX_QUESTION_LENGTH}
          onChange={(event) => {
            setQuestion(event.currentTarget.value);
          }}
          placeholder="e.g. How much on taxis in March?"
          className="min-w-0 flex-1 rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-blue-700 px-3 font-semibold text-white disabled:opacity-60"
        >
          Ask
        </button>
      </form>
      <VoiceButton disabled={busy} onQuestion={(heard) => void ask(heard)} />
      <div className="mt-2 flex flex-wrap gap-2">
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            disabled={busy}
            onClick={() => void ask(suggestion)}
            className="rounded-full border border-neutral-400 px-3 py-1 text-xs"
          >
            {suggestion}
          </button>
        ))}
      </div>
      <div role="status" aria-live="polite" className="mt-3 text-sm">
        {busy ? "Working it out with the report's numbers…" : null}
        {reply === null ? null : (
          <Reply reply={readReply(reply)} titles={titles} askedFor={askedFor} />
        )}
      </div>
      <p className="text-muted mt-2 text-xs">
        Your question and the report rows (merchant, date, category, amounts) are sent to an AI
        model. The maths is done in code, not by the model.
      </p>
    </section>
  );
}

interface ReplyProps {
  readonly reply: AskResponse;
  readonly titles: ReadonlyMap<string, string>;
  readonly askedFor: string;
}

function Reply({ reply, titles, askedFor }: ReplyProps) {
  const [added, setAdded] = useState(false);
  if (!reply.ok) {
    return <p className="font-medium text-red-800 dark:text-red-300">{reply.error}</p>;
  }
  const { answer } = reply;
  return (
    <div className="space-y-2">
      <p className="text-base">{answer.text}</p>
      {answer.unverifiedNumbers.length > 0 ? (
        <p className="font-medium text-amber-800 dark:text-amber-300">
          Not from the report&apos;s numbers, check before using:{" "}
          {answer.unverifiedNumbers.join(", ")}
        </p>
      ) : null}
      {answer.receiptIds.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Receipts this answer is based on">
          {answer.receiptIds.map((id) => (
            <li key={id}>
              <a
                href={`#receipt-${id}`}
                className="inline-block rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-900 dark:bg-blue-900 dark:text-blue-50"
              >
                {titles.get(id) ?? "Receipt"}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-muted text-xs">{describeAnswerSource(reply)}</p>
      {canAddToReport(answer) ? (
        <button
          type="button"
          disabled={added}
          onClick={() =>
            void saveAiSummary({ text: answer.text, fingerprint: askedFor }).then(() => {
              setAdded(true);
            })
          }
          className="rounded-md border border-current px-3 py-1 text-xs font-medium disabled:opacity-60"
        >
          {added ? "Added to the PDF" : "Add this answer to the PDF as its summary"}
        </button>
      ) : null}
    </div>
  );
}
