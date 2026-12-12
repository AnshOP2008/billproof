# Demo script (under 3 minutes)

Walks the six judge tests in order on the live app. Start on an empty report (a fresh private
window), report currency INR.

| Time      | Do                                                                                         | Say                                                                                                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00–0:15 | Show the home page                                                                         | "A team trip, four countries, receipts in Hindi, German and Japanese. The AI reads them; code checks every number before it is counted."                                             |
| 0:15–0:45 | **Judge 1.** Press **Load sample trip**; let the cards fill                                | "Each card shows what the agent did: image check, which model read it, the arithmetic and OCR checks, and the rate for that receipt's own date." Open the German and Japanese cards. |
| 0:45–1:10 | **Judge 2.** Scroll to `09-pharmacy-blurry`, `10-dinner-cropped`, `08-taxi`                | "The blurry one never went to a model: retake. The cropped one has no total, so it is left out. The taxi's lines add up to 47.94 but it says 52.94, so it is flagged, not trusted."  |
| 1:10–1:25 | **Judge 3.** Show `11-gasthaus-photo-again`                                                | "A second photo of the Berlin receipt: held out as a duplicate. Keep both if it really was two meals."                                                                               |
| 1:25–1:50 | **Judge 4.** Type a total into the cropped receipt; watch the report total and charts move | "Corrections flow everywhere at once and are marked as yours."                                                                                                                       |
| 1:50–2:20 | **Judge 5.** Press "How much did I spend on meals?"; click a receipt chip                  | "The model calls code tools to filter and add; it cannot make up a number. Each chip jumps to the receipt behind the answer."                                                        |
| 2:20–2:45 | **Judge 6.** Download the CSV and the PDF; open the PDF's last lines                       | "Same rows, same totals, to the paisa. The PDF ends by re-adding the counted rows and confirming they match."                                                                        |
| 2:45–3:00 | Show the policy box with "No alcohol" and the Telegram panel                               | "Bonuses: spending rules in plain words, split costs, charts, and receipts straight from Telegram."                                                                                  |

If a model is rate limited during the demo, say so: the card names the fallback that answered,
which is part of the point.
