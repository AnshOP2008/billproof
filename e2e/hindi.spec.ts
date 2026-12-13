/**
 * The Hindi screen: switching language changes the words and <html lang>, keeps the amounts as
 * they are, survives a reload, and stays accessible. The AI reply is mocked; OCR runs for real.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

test("the screen can be read in Hindi, with the same numbers, after a reload too", async ({
  page,
}) => {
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
  const html = page.locator("html");
  await expect(html).toHaveAttribute("lang", "en");

  await page.getByLabel("Language").selectOption("hi");
  await expect(html).toHaveAttribute("lang", "hi");
  await expect(page.getByText("रसीदों का ढेर दीजिए, जाँची हुई खर्च रिपोर्ट पाइए।")).toBeVisible();

  await page.getByLabel("रिपोर्ट की मुद्रा").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  // Amounts and currency codes stay exactly as in English; only the words around them change.
  await expect(page.locator("article")).toContainText("गिना गया: 23.80 EUR", { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "रिपोर्ट का कुल" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "जमा करने को तैयार?" })).toBeVisible();
  await expect(page.getByText(/एजेंट काम कर रहा है/)).toBeHidden({ timeout: 60_000 });

  await page.reload();
  await expect(html).toHaveAttribute("lang", "hi");
  await expect(page.getByLabel("Language")).toHaveValue("hi");
  await expect(page.locator("article")).toContainText("गिना गया: 23.80 EUR");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`),
  ).toEqual([]);

  await page.getByLabel("Language").selectOption("en");
  await expect(html).toHaveAttribute("lang", "en");
  await expect(page.locator("article")).toContainText("Counted: 23.80 EUR");
  await expect(page.getByRole("heading", { name: "Report total" })).toBeVisible();
});
