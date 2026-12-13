/**
 * Works offline once opened: after one visit, the service worker serves the app with no
 * network, the saved receipt and its total are still there, and a notice says new receipts
 * wait for the connection. The AI read is mocked.
 */
import { expect, test } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

test.use({ serviceWorkers: "allow" });

test("the app reopens with no network and keeps the saved receipts", async ({ page, context }) => {
  test.setTimeout(90_000);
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
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // A second load runs under the worker, which saves every file the app needs.
  await page.reload();
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  const card = page.locator("article").first();
  await expect(card.getByText("Read by Gemini")).toBeVisible({ timeout: 60_000 });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("You are offline.")).toBeVisible();
  await expect(page.locator("article").first().getByText("Read by Gemini")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("03-gasthaus-berlin-eur.jpg").first()).toBeVisible();
  await context.setOffline(false);
});
