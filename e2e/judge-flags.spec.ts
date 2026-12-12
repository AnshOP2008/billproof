/**
 * Judge test 2 on a production build: a blurry photo is stopped in the browser and never sent
 * to the AI, and a total that its own lines do not add up to is flagged and left out of the
 * report until a person fixes or confirms it. The AI reading is mocked; the checks are real.
 */
import { expect, test, type Page } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

// The taxi sample as a model reads it: the lines add up to 47.94, the printed total is 52.94.
const TAXI = germanReceipt({
  merchant: { text: "Metro Yellow Cab", legibility: "clear" },
  date: { text: "2026-03-13", legibility: "clear" },
  printedDate: "MAR 13 2026",
  currency: { text: "USD", legibility: "clear" },
  total: { text: "52.94", legibility: "clear" },
  tax: { text: null, legibility: "clear" },
  subtotal: null,
  category: { text: "local_transport", legibility: "clear" },
  language: "English",
  lineItems: [
    { description: "Fare", quantity: "1", unitPrice: "38.50", amount: "38.50" },
    { description: "Tolls", quantity: "1", unitPrice: "6.94", amount: "6.94" },
    { description: "Congestion surcharge", quantity: "1", unitPrice: "2.50", amount: "2.50" },
  ],
});

async function addReceipt(page: Page, file: string) {
  await page.locator("input[type=file][multiple]").setInputFiles(`public/samples/${file}`);
}

test("judge test 2: a blurry photo is flagged for a retake and never sent to the AI", async ({
  page,
}) => {
  test.setTimeout(90_000);
  let extractCalls = 0;
  await page.route("**/api/extract", (route) => {
    extractCalls += 1;
    return route.abort();
  });
  await page.goto("/");

  await addReceipt(page, "09-pharmacy-blurry.jpg");
  const card = page.locator("article", { hasText: "09-pharmacy-blurry.jpg" });
  await expect(card.getByText(/retake the photo/).first()).toBeVisible({ timeout: 60_000 });
  await expect(card.getByText("Not in the total yet")).toBeVisible();
  expect(extractCalls).toBe(0);
});

test("judge test 2: a total that does not add up is flagged and not counted", async ({ page }) => {
  test.setTimeout(90_000);
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: { ok: true, extraction: TAXI, provider: "gemini", cached: false, failures: [] },
    }),
  );
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("USD");

  await addReceipt(page, "08-taxi-nyc-total-mismatch.jpg");
  const card = page.locator("article", { hasText: "08-taxi-nyc-total-mismatch.jpg" });
  await expect(card.getByText(/Items add up to 47\.94 .*off by 5\.00/).first()).toBeVisible({
    timeout: 60_000,
  });
  await expect(card.getByText("Not in the total yet")).toBeVisible();

  await card.getByRole("button", { name: "This is right: confirm total" }).click();
  await expect(card.getByText("Counted: 52.94 USD")).toBeVisible();
});
