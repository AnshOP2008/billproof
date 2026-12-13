/**
 * The agent's live timeline: while a receipt is read it names the step running now, and once
 * done it lists every step with its time and finding, each linked to the receipt card. The
 * AI read is mocked; the image check, OCR cross-check and report checks run for real.
 */
import { expect, test } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

test("the agent activity timeline shows each step as it happens", async ({ page }) => {
  test.setTimeout(90_000);
  await page.route("**/api/extract", async (route) => {
    // A short pause, so the "Now" line can be seen while the read is running.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({
      json: {
        ok: true,
        extraction: germanReceipt(),
        provider: "gemini",
        cached: false,
        failures: [],
      },
    });
  });
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");

  const panel = page.getByRole("region", { name: "Agent activity" });
  await expect(panel).toContainText("Now: AI read · 03-gasthaus-berlin-eur.jpg", {
    timeout: 30_000,
  });
  await expect(panel).toContainText("Idle: every receipt has finished its steps.", {
    timeout: 60_000,
  });

  const timeline = panel.getByRole("list", { name: "Timeline of the agent's steps" });
  await expect(timeline.getByRole("listitem").first()).toContainText("Report checks");
  await expect(timeline).toContainText(/\d\d:\d\d:\d\d ✓ AI read \(Done\) · 03-gasthaus/);
  await expect(timeline).toContainText("Read by Gemini");
  await expect(timeline).toContainText("Cross-checking with OCR and arithmetic");

  const link = timeline.getByRole("link", { name: "03-gasthaus-berlin-eur.jpg" }).first();
  await link.click();
  await expect(page.locator("article").first()).toBeInViewport();
});
