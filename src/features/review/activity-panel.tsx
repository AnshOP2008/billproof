"use client";
/**
 * "Agent activity": what the agent is doing right now and a timeline of every step it has
 * finished, newest first, each linked to its receipt card. The timeline is not announced to
 * screen readers line by line; the progress line above the drop zone already reports progress.
 */
import { useT } from "@/features/i18n/language";
import type { ActivityEvent, RunningStep } from "@/lib/pipeline/activity";
import type { Progress } from "@/lib/pipeline/progress";
import type { StepStatus } from "@/lib/pipeline/record";
import { STEP_ICONS } from "./confidence-style";

interface ActivityPanelProps {
  readonly running: readonly RunningStep[];
  readonly progress: Progress;
  readonly timeline: readonly ActivityEvent[];
}

const DOT_CLASS: Record<StepStatus, string> = {
  pending: "bg-gray-400",
  running: "bg-blue-600",
  done: "bg-green-700",
  warning: "bg-amber-600",
  failed: "bg-red-700",
  skipped: "bg-gray-500",
};

/** How many running steps the "Now" line names before it stops. */
const NOW_LIMIT = 3;

export function ActivityPanel({ running, progress, timeline }: ActivityPanelProps) {
  const t = useT();
  if (running.length === 0 && timeline.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="activity-heading" className="surface-card p-4">
      <h2 id="activity-heading" className="text-lg font-semibold">
        {t("activity.heading")}
      </h2>
      <p className="text-muted text-sm">{t("activity.help")}</p>
      <div className="mt-2 flex items-start gap-2 text-sm">
        <span
          aria-hidden="true"
          className={`mt-1.5 inline-block size-2.5 shrink-0 rounded-full ${
            progress.busy ? "bg-blue-600 motion-safe:animate-pulse" : "bg-green-700"
          }`}
        />
        {running.length > 0 ? (
          <ul>
            {running.slice(0, NOW_LIMIT).map((step) => (
              <li key={`${step.receiptId}:${step.step}`}>
                <span className="font-semibold">{t("activity.now")}: </span>
                {t(`step.${step.step}`)} · {step.receipt}
                {step.detail === "" ? null : <span className="text-muted"> ({step.detail})</span>}
              </li>
            ))}
            {running.length > NOW_LIMIT ? (
              <li className="text-muted">
                {t("activity.more", { count: running.length - NOW_LIMIT })}
              </li>
            ) : null}
          </ul>
        ) : (
          <p>
            {progress.busy
              ? t("activity.queued", { done: progress.done, total: progress.total })
              : t("activity.idle")}
          </p>
        )}
      </div>
      <ol aria-label={t("activity.list")} aria-live="off" className="mt-3 max-h-72 overflow-y-auto">
        {timeline.map((event) => (
          <li
            key={event.key}
            className="relative pb-2 pl-5 text-sm before:absolute before:top-4 before:bottom-0 before:left-[4px] before:w-0.5 before:bg-gray-300 last:before:hidden dark:before:bg-gray-600"
          >
            <span
              aria-hidden="true"
              className={`absolute top-1.5 left-0 size-2.5 rounded-full ${DOT_CLASS[event.status]}`}
            />
            <span className="text-muted font-mono tabular-nums">{event.at}</span>{" "}
            <span aria-hidden="true">{STEP_ICONS[event.status]}</span>{" "}
            <span className="font-semibold">{t(`step.${event.step}`)}</span>
            <span className="sr-only"> ({t(`status.${event.status}`)})</span> ·{" "}
            <a className="underline" href={`#receipt-${event.receiptId}`}>
              {event.receipt}
            </a>
            {event.detail === "" ? null : <span className="text-muted">: {event.detail}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
