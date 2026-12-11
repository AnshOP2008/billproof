/** The agent's steps for one receipt, as it ran them: what it did and what it found. */
import { STEP_IDS, type StepId, type StepLog } from "@/lib/pipeline/record";
import { STEP_STYLE } from "./confidence-style";

const STEP_NAMES: Record<StepId, string> = {
  quality: "Image quality",
  read: "AI read",
  verify: "Verify",
  convert: "Currency",
  checks: "Report checks",
};

export function StepList({ steps }: { readonly steps: readonly StepLog[] }) {
  const byId = new Map(steps.map((step) => [step.id, step]));
  return (
    <ol className="space-y-1 text-sm" aria-label="What the agent did">
      {STEP_IDS.map((id) => {
        const step = byId.get(id);
        const style = STEP_STYLE[step?.status ?? "pending"];
        return (
          <li key={id} className="flex gap-2">
            <span aria-hidden="true" className="w-4 shrink-0 text-center font-bold">
              {style.icon}
            </span>
            <span>
              <span className="font-semibold">{STEP_NAMES[id]}</span>
              <span className="sr-only"> ({style.label})</span>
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
