/**
 * Colours and icons for confidence levels and agent steps. The word (from lib/i18n, keys
 * level.* and status.*) is always shown too, never colour alone.
 */
import type { ConfidenceLevel } from "@/lib/receipt/types";
import type { StepStatus } from "@/lib/pipeline/record";

export const LEVEL_STYLE: Record<ConfidenceLevel, { className: string }> = {
  high: {
    className: "border-green-700 bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100",
  },
  medium: {
    className: "border-amber-600 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  },
  low: {
    className: "border-red-700 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100",
  },
};

export const STEP_ICONS: Record<StepStatus, string> = {
  pending: "○",
  running: "◌",
  done: "✓",
  warning: "!",
  failed: "✕",
  skipped: "–",
};
