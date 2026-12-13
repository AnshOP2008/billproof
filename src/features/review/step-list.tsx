/**
 * The agent's steps for one receipt, as it ran them: what it did and what it found. Once the
 * agent has stopped on a receipt (a photo too blurry to read, a failed read), the steps it will
 * never reach show as skipped rather than waiting, so the card never looks stuck.
 */
import { STEP_IDS, type StepLog } from "@/lib/pipeline/record";
import { useT } from "@/features/i18n/language";
import { STEP_ICONS } from "./confidence-style";

export function StepList({
  steps,
  stopped,
}: {
  readonly steps: readonly StepLog[];
  readonly stopped: boolean;
}) {
  const t = useT();
  const byId = new Map(steps.map((step) => [step.id, step]));
  return (
    <ol className="space-y-1 text-sm" aria-label={t("step.list")}>
      {STEP_IDS.map((id) => {
        const step = byId.get(id);
        const status = step?.status ?? (stopped ? "skipped" : "pending");
        return (
          <li key={id} className="flex gap-2">
            <span aria-hidden="true" className="w-4 shrink-0 text-center font-bold">
              {STEP_ICONS[status]}
            </span>
            <span>
              <span className="font-semibold">{t(`step.${id}`)}</span>
              <span className="sr-only"> ({t(`status.${status}`)})</span>
              {step === undefined || step.detail === "" ? null : (
                <span className="text-muted">: {step.detail}</span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
