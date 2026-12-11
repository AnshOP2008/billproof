/** Colours and words for confidence levels. The word is always shown, never colour alone. */
import type { ConfidenceLevel } from "@/lib/receipt/types";
import type { StepStatus } from "@/lib/pipeline/record";

export const LEVEL_STYLE: Record<ConfidenceLevel, { label: string; className: string }> = {
  high: {
    label: "Sure",
    className: "border-green-700 bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100",
  },
  medium: {
    label: "Check",
    className: "border-amber-600 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  },
  low: {
    label: "Unsure",
    className: "border-red-700 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100",
  },
};

export const STEP_STYLE: Record<StepStatus, { icon: string; label: string }> = {
  pending: { icon: "○", label: "Waiting" },
  running: { icon: "◌", label: "Running" },
  done: { icon: "✓", label: "Done" },
  warning: { icon: "!", label: "Needs a look" },
  failed: { icon: "✕", label: "Failed" },
  skipped: { icon: "–", label: "Skipped" },
};
