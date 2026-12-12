/**
 * The guided tour: one stop per part of the screen, in the order a new user meets them. Each stop
 * names the `data-tour` anchor it highlights; stops whose part is not on screen are skipped, so
 * the tour works before and after receipts are added.
 */

export interface TourStep {
  readonly anchor: string;
  readonly title: string;
  readonly body: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    anchor: "intake",
    title: "Add your receipts",
    body: "Drop photos, PDFs or screenshots here, several at once, or paste with Ctrl+V. No receipts to hand? Press Load sample trip: 11 receipts in Hindi, German, Japanese and English.",
  },
  {
    anchor: "declare",
    title: "Lost a receipt?",
    body: "Add the expense by hand. It is checked like a correction, counted, and always marked as having no receipt, so an approver can see it.",
  },
  {
    anchor: "currency",
    title: "Pick one report currency",
    body: "Every receipt is converted into this currency at the European Central Bank rate for the receipt's own date. The rate comes from an exchange-rate API and the maths runs in code, never in the AI.",
  },
  {
    anchor: "details",
    title: "Say who the report is for",
    body: "Your name, the client or club, the purpose and an optional budget. They go on the PDF, and the budget shows how much is left.",
  },
  {
    anchor: "receipt",
    title: "See what the AI read",
    body: "Each field shows how sure the app is: Sure, Check or Unsure, with the reason. Sure needs evidence: the arithmetic adds up, the in-browser OCR found the same number, or a second AI model agreed.",
  },
  {
    anchor: "fields",
    title: "Correct anything",
    body: "Type over any field, or confirm it if it is right. Your change wins, the field is marked Corrected by you, and the totals, charts and exports update at once.",
  },
  {
    anchor: "issues",
    title: "Problems are flagged, never guessed",
    body: "Blurry photos are stopped before any AI sees them. Missing fields stay empty, totals that do not match their items are shown, and duplicates are held out until you decide.",
  },
  {
    anchor: "agent",
    title: "Every step the agent took",
    body: "Quality check, AI read, code verification, currency conversion and checks, each with what happened. If one AI provider fails, the next one takes over.",
  },
  {
    anchor: "readiness",
    title: "Ready to file?",
    body: "A checklist of everything still to chase: receipts to retake, fields to confirm, duplicates and policy flags. Each item jumps to its receipt.",
  },
  {
    anchor: "totals",
    title: "The total you can trust",
    body: "Only checked amounts are counted. Anything left out is listed with the reason, so nothing disappears silently.",
  },
  {
    anchor: "export",
    title: "Download the report",
    body: "CSV for spreadsheets, PDF to send. Both list every receipt, category subtotals and the grand total, and the PDF ends with a line proving it all reconciles.",
  },
  {
    anchor: "ask",
    title: "Ask about your spending",
    body: "Try: What did I spend on meals? The AI answers by calling code tools over your rows, links every receipt it used, and warns about any number the tools did not produce.",
  },
  {
    anchor: "charts",
    title: "Spending at a glance",
    body: "Totals by category and by week, as charts with the numbers written out.",
  },
  {
    anchor: "settle",
    title: "Split costs",
    body: "Set who paid and who shares each receipt, and see who owes whom with the fewest payments.",
  },
  {
    anchor: "policy",
    title: "Your spending rules",
    body: "Write a policy in plain words, such as meals up to 2000 INR or no alcohol. The AI turns it into rules, code checks every receipt against them, and breaks are flagged.",
  },
  {
    anchor: "telegram",
    title: "Send receipts from your phone",
    body: "Pair a Telegram chat once with a code, then send photos to the bot. They appear here as receipts.",
  },
  {
    anchor: "backup",
    title: "Keep it safe",
    body: "Everything stays in this browser. Save a backup file to move the report to another browser or phone, or to keep it; restoring never overwrites anything.",
  },
];

/** The index of the next stop after `from` (or before it, going back) that is on screen. */
export function nextVisibleStep(
  steps: readonly TourStep[],
  from: number,
  direction: 1 | -1,
  isVisible: (anchor: string) => boolean,
): number | null {
  for (let index = from + direction; index >= 0 && index < steps.length; index += direction) {
    const step = steps[index];
    if (step !== undefined && isVisible(step.anchor)) {
      return index;
    }
  }
  return null;
}

/** How many of the stops are on screen, for "3 of 9". */
export function visiblePosition(
  steps: readonly TourStep[],
  current: number,
  isVisible: (anchor: string) => boolean,
): { readonly position: number; readonly count: number } {
  let position = 0;
  let count = 0;
  steps.forEach((step, index) => {
    if (isVisible(step.anchor)) {
      count += 1;
      if (index <= current) {
        position = count;
      }
    }
  });
  return { position, count };
}
