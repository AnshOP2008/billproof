/**
 * Asking by voice, with the browser's speech engine replaced by a stand-in that "hears" a
 * Hindi question. The ask route is mocked; the test checks the words heard are what is asked.
 */
import { expect, test, type Page } from "@playwright/test";
import { askRequestSchema } from "../src/lib/ask/api";
import { germanReceipt } from "../src/lib/extract/fixtures";

/** Adds the Berlin receipt with its reading mocked, so the ask box appears. */
async function addGermanReceipt(page: Page) {
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: {
        ok: true,
        extraction: germanReceipt(),
        provider: "gemini",
        cached: false,
        failures: [],
      },
    }),
  );
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  await expect(page.locator("article")).toContainText("Counted: 23.80 EUR", { timeout: 60_000 });
}

const HEARD = "खाने पर कितना खर्च हुआ?";

test("a spoken Hindi question is asked as heard and answered in Hindi", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript((heard) => {
    class StandInRecognition {
      lang = "";
      onresult: ((event: unknown) => void) | null = null;
      onerror: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        Reflect.set(window, "heardLanguage", this.lang);
        setTimeout(() => {
          this.onresult?.({ results: [[{ transcript: heard }]] });
          this.onend?.();
        }, 50);
      }
      stop() {
        this.onend?.();
      }
    }
    Reflect.set(window, "SpeechRecognition", StandInRecognition);
  }, HEARD);
  const asked: string[] = [];
  await page.route("**/api/ask", (route) => {
    const request = askRequestSchema.parse(route.request().postDataJSON());
    asked.push(request.question);
    return route.fulfill({
      json: {
        ok: true,
        answer: {
          text: "आपने खाने पर 23.80 EUR खर्च किए।",
          receiptIds: request.rows.map((row) => row.id),
          answerable: true,
          unverifiedNumbers: [],
        },
        provider: "groq",
        tools: [{ name: "sum", summary: "meals: 23.80" }],
        failures: [],
      },
    });
  });
  await addGermanReceipt(page);

  await page.getByLabel("Speak in").selectOption("hi-IN");
  await page.getByRole("button", { name: "Ask by voice" }).click();
  await expect(page.getByText("आपने खाने पर 23.80 EUR खर्च किए।")).toBeVisible();
  expect(asked).toEqual([HEARD]);
  expect(await page.evaluate(() => Reflect.get(window, "heardLanguage"))).toBe("hi-IN");
  await expect(page.getByText(`Heard: "${HEARD}"`)).toBeVisible();
  await expect(page.getByText(/Chrome uses Google's speech service/)).toBeVisible();
});

test("the voice button is hidden where the browser cannot recognise speech", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "SpeechRecognition");
    Reflect.deleteProperty(window, "webkitSpeechRecognition");
  });
  await addGermanReceipt(page);
  await expect(page.getByRole("heading", { name: "Ask about your expenses" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask by voice" })).toHaveCount(0);
});
