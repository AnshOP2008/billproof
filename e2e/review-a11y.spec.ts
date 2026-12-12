/**
 * The review screen with receipts on it, checked by axe at both widths, light and dark, with the
 * attendees, card statement and accounting panels open.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

for (const colorScheme of ["light", "dark"] as const) {
  test(`review screen with a receipt has no accessibility violations (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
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
    await expect(page.getByText(/Agent working/)).toBeHidden({ timeout: 60_000 });
    // Open the panels that hide their controls, so axe checks them too.
    await page.getByText("Who was there?").click();
    await page.getByText("Check against your card statement").click();
    await page.getByRole("button", { name: "Try the sample statement" }).click();
    await expect(page.getByRole("list", { name: "Charges with no receipt" })).toBeVisible();
    await page.getByText("For accounting software").click();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`),
    ).toEqual([]);
  });
}
