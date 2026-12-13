# Accessibility

Target: WCAG 2.2 AA. What is enforced, and how:

| What                                                                                                                                                                       | How it is checked                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| No axe violations (WCAG 2.0–2.2 A and AA tags) on the home page and a populated review screen, light and dark, at 390 px and 1280 px                                       | [`e2e/review-a11y.spec.ts`](../e2e/review-a11y.spec.ts), [`e2e/home.spec.ts`](../e2e/home.spec.ts) |
| Add a receipt, correct its total and download the CSV with the keyboard alone                                                                                              | [`e2e/ask-and-keyboard.spec.ts`](../e2e/ask-and-keyboard.spec.ts)                                  |
| A skip link to the main content                                                                                                                                            | [`e2e/home.spec.ts`](../e2e/home.spec.ts)                                                          |
| The full `jsx-a11y` strict rule set at zero warnings                                                                                                                       | [`eslint.config.mjs`](../eslint.config.mjs)                                                        |
| Voice questions are an extra, never the only way: the button is a real button with `aria-pressed`, what was heard is announced in a status region, and typing always works | [`e2e/voice.spec.ts`](../e2e/voice.spec.ts)                                                        |

Design choices that axe cannot check:

- **Confidence is never colour alone.** Every field shows a word (Sure, Check, Unsure) and the
  reasons in text, linked to the input with `aria-describedby`.
- **The file input is real**, behind a visible label, so it works with a keyboard and screen
  readers; drag-and-drop and paste are extras on top.
- **Progress and answers are announced** through `role="status"` live regions (agent progress,
  question answers, export results); errors on a field use `role="alert"`.
- **Every receipt card is an `article` named by its file**, and an answer's receipt links jump to
  that card by its id.
- **Images have text alternatives** naming the receipt they show.
- **Charts are lists of labelled amounts.** Each bar's category and amount are text; the bar
  itself is decorative and hidden from assistive technology.
- Light and dark: a Theme switch (System, Light, Dark) is saved in the browser and applied
  before the first paint, so the screen never flashes; System follows the computer and changes
  with it. axe runs in both themes, and an e2e test checks the switch overrides the system
  setting and survives a reload.
- English or Hindi: the language switch is labelled in both languages (भाषा / Language), so a
  person who reads only one can still find it. Choosing हिन्दी sets `<html lang="hi">` before
  the first paint, so screen readers switch voice, and loads a Devanagari font. axe runs on the
  Hindi screen too ([`e2e/hindi.spec.ts`](../e2e/hindi.spec.ts)).
  Text that stays in English on the Hindi screen (check messages, audit notes, the
  ready-to-file list, rule descriptions, the guided tour) is marked `lang="en"`, so a screen
  reader switches back to an English voice for it (WCAG 3.1.2, language of parts).

Known gap: not yet tested with a physical screen reader.
