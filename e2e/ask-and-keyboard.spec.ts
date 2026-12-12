/**
 * Judge test 5 (a question answered with links to the receipts behind it) and the whole
 * add → correct → export flow done with the keyboard alone. Both AI routes are mocked.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { askRequestSchema } from "../src/lib/ask/api";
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

async function addGermanReceipt(page: Page) {
  await page.getByLabel("Report currency").selectOption("EUR");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  await expect(page.locator("article")).toContainText("Counted: 23.80 EUR", { timeout: 60_000 });
}

test("judge test 5: an answer links to the receipt it is based on", async ({ page }) => {
  test.setTimeout(90_000);
  await mockReading(page);
  await page.route("**/api/ask", (route) => {
    const request = askRequestSchema.parse(route.request().postDataJSON());
    const ids = request.rows.map((row) => row.id);
    return route.fulfill({
      json: {
        ok: true,
        answer: {
          text: "You spent 23.80 EUR on meals.",
          receiptIds: ids,
          answerable: true,
          unverifiedNumbers: [],
        },
        provider: "groq",
        tools: [{ name: "sum", summary: "meals: 23.80" }],
        failures: [],
      },
    });
  });
  await page.goto("/");
  await addGermanReceipt(page);

  await page.getByRole("button", { name: "How much did I spend on meals?" }).click();
  await expect(page.getByText("You spent 23.80 EUR on meals.")).toBeVisible();
  await expect(page.getByText(/used sum/)).toBeVisible();

  const links = page.getByRole("list", { name: "Receipts this answer is based on" });
  const link = links.getByRole("link", { name: "03-gasthaus-berlin-eur.jpg" });
  await link.click();
  const target = await link.getAttribute("href");
  expect(target).toMatch(/^#receipt-/);
  await expect(page).toHaveURL(new RegExp(`${target ?? "missing"}$`));
  await expect(page.locator(target ?? "missing")).toBeInViewport();
});

/** Presses Tab until the focused element matches, proving it can be reached by keyboard. */
async function tabTo(page: Page, isTarget: () => Promise<boolean>, limit = 150) {
  for (let presses = 0; presses < limit; presses += 1) {
    await page.keyboard.press("Tab");
    if (await isTarget()) {
      return;
    }
  }
  throw new Error(`Not reached after ${String(limit)} Tab presses`);
}

test("keyboard only: add a receipt, correct its total and download the CSV", async ({ page }) => {
  test.setTimeout(120_000);
  await mockReading(page);
  await page.goto("/");

  await tabTo(page, () =>
    page.locator("input[type=file][multiple]").evaluate((el) => el === document.activeElement),
  );
  // The operating system's file dialog is outside the page; choosing the file stands in for it.
  await addGermanReceipt(page);

  const total = page.locator("article").getByLabel("Total", { exact: true });
  await tabTo(page, () => total.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Control+A");
  await page.keyboard.type("25,00");
  await page.keyboard.press("Enter");
  await expect(page.locator("article").getByText("Counted: 25.00 EUR")).toBeVisible();

  const csvButton = page.getByRole("button", { name: "Download CSV" });
  await tabTo(page, () => csvButton.evaluate((el) => el === document.activeElement));
  const download = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("25.00");
});

test("a checked answer can go into the PDF as its summary, and be left out again", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await mockReading(page);
  await page.route("**/api/ask", (route) =>
    route.fulfill({
      json: {
        ok: true,
        answer: {
          text: "One meal in Berlin, 23.80 EUR, all counted.",
          receiptIds: [],
          answerable: true,
          unverifiedNumbers: [],
        },
        provider: "groq",
        tools: [{ name: "sum", summary: "all: 23.80" }],
        failures: [],
      },
    }),
  );
  await page.goto("/");
  await addGermanReceipt(page);
  await page.getByRole("button", { name: "Summarise this report for my manager" }).click();
  await page.getByRole("button", { name: "Add this answer to the PDF as its summary" }).click();
  await expect(page.getByRole("button", { name: "Added to the PDF" })).toBeDisabled();
  await expect(page.getByText("Summary (written by AI; every number checked")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const pdf = await readFile(await (await download).path(), "latin1");
  expect(pdf).toContain("One meal in Berlin, 23.80 EUR, all counted.");

  await page.getByRole("button", { name: "Leave it out of the PDF" }).click();
  await expect(page.getByText("Summary (written by AI; every number checked")).toHaveCount(0);
});
