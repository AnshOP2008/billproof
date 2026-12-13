/**
 * Money that is not a receipt, on a production build with the AI mocked: a per diem worked out
 * in code and the meal receipt it already covers.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

async function mockReading(page: Page) {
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
}

const totals = (page: Page) => page.getByRole("region", { name: /Report total/ });

async function addPerDiem(page: Page) {
  await page.getByText("Paid a daily allowance? Add per diem").click();
  const form = page.locator("form").filter({ has: page.getByLabel("City or trip") });
  await form.getByLabel("City or trip").fill("Berlin");
  await form.getByLabel("First day").fill("2026-03-06");
  await form.getByLabel("Last day").fill("2026-03-08");
  await form.getByLabel("Rate per day (EUR)").fill("30");
  await form.getByRole("button", { name: "Add per diem" }).click();
}

test("a per diem is days × rate, counted, in the CSV, and flags a meal on its days", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await mockReading(page);
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addPerDiem(page);
  const perDiem = page.locator("article", { hasText: "Per diem: Berlin" });
  await expect(perDiem.getByText("Counted: 90.00 EUR")).toBeVisible();

  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  const meal = page.locator("article", { hasText: "03-gasthaus-berlin-eur.jpg" });
  await expect(meal.getByText("Counted: 23.80 EUR")).toBeVisible({ timeout: 60_000 });
  await expect(meal).toContainText("A per diem already pays for meals on this day");
  await expect(totals(page)).toContainText("113.80");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("Per diem: 3 days at 30 EUR/day, worked out in code");
});
