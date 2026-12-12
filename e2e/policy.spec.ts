/** Spending policy: plain words become rules, and code checks a hotel bill per night. */
import { expect, test } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

const hotel = germanReceipt({
  merchant: { text: "Hotel Spreeblick", legibility: "clear" },
  total: { text: "296,00", legibility: "clear" },
  tax: { text: null, legibility: "unreadable" },
  subtotal: null,
  category: { text: "lodging", legibility: "clear" },
  lineItems: [
    {
      description: "2 Nächte Doppelzimmer à 132,00",
      quantity: "2",
      unitPrice: "132,00",
      amount: "264,00",
    },
    { description: "2x Frühstück à 16,00", quantity: "2", unitPrice: "16,00", amount: "32,00" },
  ],
});

test("a per-night hotel limit divides the bill by the nights printed on it", async ({ page }) => {
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: { ok: true, extraction: hotel, provider: "gemini", cached: false, failures: [] },
    }),
  );
  let sentPolicy = "";
  await page.route("**/api/policy", (route) => {
    sentPolicy = route.request().postData() ?? "";
    return route.fulfill({
      json: {
        ok: true,
        rules: [
          {
            kind: "category_limit",
            id: "rule-1",
            label: "Hotels up to 120 a night",
            category: "lodging",
            maxAmount: "120",
            per: "night",
          },
        ],
        rejected: [],
        provider: "gemini",
      },
    });
  });

  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/04-hotel-berlin-eur.jpg");
  const card = page.locator("article", { hasText: "04-hotel-berlin-eur.jpg" });
  await expect(card).toContainText("Counted: 296.00 EUR", { timeout: 60_000 });

  await page.getByLabel(/Write the rules in plain words/).fill("Hotels up to 120 a night.");
  await page.getByRole("button", { name: "Turn into rules" }).click();
  expect(sentPolicy).toContain("Hotels up to 120 a night.");
  await expect(page.getByText("Lodging: at most 120 EUR per night")).toBeVisible();
  const flag = "Hotels up to 120 a night: 148.00 EUR per night, 28.00 over the limit";
  await expect(card).toContainText(flag);
  await expect(page.locator('[data-tour="readiness"]')).toContainText(flag);
  await expect(page.getByText("1 policy flag(s) on receipts below.")).toBeVisible();

  await page.getByRole("button", { name: "Remove rule: Hotels up to 120 a night" }).click();
  await expect(card).not.toContainText("over the limit");
});
