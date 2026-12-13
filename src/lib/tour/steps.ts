/**
 * The guided tour: one stop per part of the screen, in the order a new user meets them. Each stop
 * names the `data-tour` anchor it highlights; stops whose part is not on screen are skipped, so
 * the tour works before and after receipts are added.
 */

export interface TourStep {
  readonly anchor: string;
  readonly title: string;
  readonly body: string;
  /** What each button in this part of the screen does: [label, what it does]. */
  readonly buttons?: readonly (readonly [string, string])[];
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    anchor: "start",
    title: "Welcome to BillProof",
    body: "BillProof turns a pile of receipts into an expense report that adds up, in four moves: add receipts, let the agent read and check them, fix what it flags, download. This tour stops at every part of the screen and says what each button does. Use the arrow keys or Next and Back; Esc ends the tour.",
    buttons: [
      ["Report currency", "The one currency every receipt is converted into."],
      ["Take the tour", "Starts this walk-through again at any time."],
    ],
  },
  {
    anchor: "intake",
    title: "Add your receipts",
    body: "Photos, PDFs and screenshots in any language and currency, several at once. Each one is checked for blur first, then read by AI and verified by code. No receipts to hand? Load the sample trip: 11 receipts in Hindi, German, Japanese and English.",
    buttons: [
      ["Add receipts", "Opens the file picker for photos, screenshots and PDFs."],
      ["Take a photo", "On a phone: opens the camera to photograph a paper receipt."],
      ["Drop files here", "Drag files from your computer onto this box, or paste one with Ctrl+V."],
      [
        "Load sample trip",
        "Adds a ready-made trip so you can try everything without your own receipts.",
      ],
    ],
  },
  {
    anchor: "declare",
    title: "Lost a receipt?",
    body: "Add the expense by hand. It is checked like a correction, counted, and always marked as having no receipt, so an approver can see it.",
    buttons: [
      [
        "Add expense without a receipt",
        "Saves the typed expense; any problem is named field by field.",
      ],
    ],
  },
  {
    anchor: "mileage",
    title: "Drove for work?",
    body: "Type the route, distance and rate per km or mile. The total is distance times rate, worked out in code, and the row says how it was worked out.",
    buttons: [["Add mileage", "Adds the trip as an expense in Local transport."]],
  },
  {
    anchor: "currency",
    title: "Pick one report currency",
    body: "Every receipt is converted into this currency at the European Central Bank rate for the receipt's own date. The rate comes from an exchange-rate API and the maths runs in code, never in the AI.",
  },
  {
    anchor: "details",
    title: "Say who the report is for",
    body: "Your name, the client or club, the purpose, the trip dates and an optional budget, saved as you type. They go on the PDF; the budget shows how much is left, and receipts outside the trip dates are noted.",
  },
  {
    anchor: "receipt",
    title: "See what the AI read",
    body: "Each receipt has its own card: the image, the agent's steps, and every field with how sure the app is: Sure, Check or Unsure, with the reason. Sure needs evidence: the arithmetic adds up, the in-browser OCR found the same number, or a second AI model agreed. The badge at the top says whether it is counted.",
  },
  {
    anchor: "fields",
    title: "Correct anything",
    body: "Type over any field, or confirm it if it is right. Your change wins, the field is marked Corrected by you, and the totals, charts and exports update at once. A category you set is remembered for that merchant's next receipt.",
    buttons: [
      [
        "Save",
        "Keeps your value for that field; it is checked first (a date cannot be in the future).",
      ],
      ["This is right: confirm", "Says the AI's value is right, so a Check field can be counted."],
    ],
  },
  {
    anchor: "issues",
    title: "Problems are flagged, never guessed",
    body: "Blurry photos are stopped before any AI sees them. Missing fields stay empty, totals that do not match their items are shown, and duplicates are held out until you decide.",
    buttons: [
      ["See the other receipt", "Jumps to the receipt this one may duplicate."],
      ["Not a duplicate: keep both", "Counts both when they really are two purchases."],
    ],
  },
  {
    anchor: "charged",
    title: "Your bank charged a different amount?",
    body: "Banks add a margin to the exchange rate. Type what your statement shows and the report uses it for this receipt, next to what the ECB rate would have given.",
    buttons: [
      ["Use this amount", "Replaces the converted amount for this receipt."],
      ["Use the ECB rate", "Goes back to the official rate."],
    ],
  },
  {
    anchor: "split",
    title: "Who paid, who shares",
    body: "For a group trip, say who paid this receipt and who shares it. The Split costs panel then works out who owes whom. Meal and entertainment receipts also ask who was there.",
    buttons: [
      ["Save split", "Saves the names; one payer, any number of people sharing."],
      [
        "Save attendees",
        "On meals and events: saves who attended and shows the cost per person, which per-person policy limits use.",
      ],
    ],
  },
  {
    anchor: "receipt-actions",
    title: "Read again or remove",
    body: "If a provider was busy or a reading looks wrong, the agent can read the receipt again from scratch. Removing deletes the receipt and its image from this browser.",
    buttons: [
      ["Read again", "Runs the AI read and every check again."],
      ["Remove receipt", "Takes it out of the report for good."],
    ],
  },
  {
    anchor: "agent",
    title: "Every step the agent took",
    body: "Quality check, AI read, code verification, currency conversion and checks, each with what happened. If one AI provider fails, the next one takes over.",
  },
  {
    anchor: "readiness",
    title: "Ready to file?",
    body: "A checklist of everything still to chase: receipts to retake, fields to confirm, duplicates, policy flags and audit notes. Each item links to its receipt.",
  },
  {
    anchor: "statement",
    title: "Check against your card statement",
    body: "Load the CSV your bank lets you download. Each charge is matched to a receipt with the same amount (a bank's exchange margin is allowed on converted ones), dated up to a week earlier. The file stays in this tab.",
    buttons: [
      ["Card statement (CSV)", "Picks the statement file; the result appears at once."],
      ["Try the sample statement", "Loads a card statement made for the sample trip."],
      [
        "Add without a receipt",
        "Adds a charge that has no receipt to the report, marked as declared.",
      ],
      ["Forget this statement", "Clears the result; nothing was saved."],
    ],
  },
  {
    anchor: "totals",
    title: "The total you can trust",
    body: "An amount the app is unsure of is left out until you confirm or correct it. Anything left out is listed with the reason, so nothing disappears silently. Tax is totalled per currency for VAT or GST reclaims.",
  },
  {
    anchor: "export",
    title: "Download the report",
    body: "Both files list every receipt, category subtotals and the grand total, and the PDF ends with a line proving it all reconciles.",
    buttons: [
      [
        "Download CSV",
        "For Excel or Google Sheets, with exact amounts, every flag and who attended each meal.",
      ],
      ["Download PDF", "To send to an approver, with an image of every receipt."],
      [
        "Download Excel",
        "A workbook with every receipt, totals by category as live SUMIFS formulas, and a sheet of what still needs a look.",
      ],
      [
        "For accounting software",
        "Opens a QuickBooks or Xero import file of the counted expenses, in the date order you pick.",
      ],
    ],
  },
  {
    anchor: "ask",
    title: "Ask about your spending",
    body: "The AI answers by calling code tools over your rows, links every receipt it used, and warns about any number the tools did not produce.",
    buttons: [
      ["Ask", "Sends your question; the suggestion chips below ask common ones in one click."],
      [
        "Ask by voice",
        "Your browser turns speech into text, in English or Hindi; a Hindi question gets a Hindi answer.",
      ],
      [
        "Add this answer to the PDF",
        "Shown only when every number was checked: it becomes the PDF's summary.",
      ],
    ],
  },
  {
    anchor: "charts",
    title: "Spending at a glance",
    body: "Totals by category and by week, as charts with the numbers written out.",
  },
  {
    anchor: "compare",
    title: "Compared with last month",
    body: "Once a report has been set aside under Past reports, the next one shows how each category moved against it, with the amounts before and now.",
  },
  {
    anchor: "settle",
    title: "Split costs",
    body: "From who paid and who shares each receipt, it shows each person's balance and who should pay whom, with the fewest payments.",
  },
  {
    anchor: "policy",
    title: "Your spending rules",
    body: "Write a policy in plain words, such as meals up to 2000 INR a head, hotels up to 12000 a night, meals up to 3000 a day, or no alcohol. The AI turns it into rules, code checks every receipt against them (counting the nights on a hotel bill and adding up each day), and breaks are flagged.",
    buttons: [
      ["Turn into rules", "The AI turns your words into rules, shown so you can check them."],
    ],
  },
  {
    anchor: "history",
    title: "One trip at a time",
    body: "When this report is done, start a new one: the current report is kept under Past reports.",
    buttons: [
      ["Start a new report", "Sets this report aside and leaves an empty one."],
      ["Reopen", "Brings a past report back; the open one is set aside first."],
      ["Delete", "Removes a past report and its images, after asking."],
    ],
  },
  {
    anchor: "telegram",
    title: "Send receipts from your phone",
    body: "Pair a Telegram chat once with a code, then send photos to the bot. They appear here as receipts, and the bot replies with what was counted or what needs a look.",
    buttons: [["Connect Telegram", "Shows a one-time code and a link to the bot."]],
  },
  {
    anchor: "backup",
    title: "Keep it safe",
    body: "Everything stays in this browser. Save a backup file to move the report to another browser or phone, or to keep it; restoring never overwrites anything. That is the end of the tour.",
    buttons: [
      ["Save backup", "Downloads one file with every receipt, image and setting."],
      ["Restore from file", "Adds the receipts from a backup that are not here yet."],
    ],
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
