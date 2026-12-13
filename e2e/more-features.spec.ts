/**
 * Features beyond the six judge tests, on a production build with the AI mocked: an expense
 * whose receipt was lost, mileage, a bank statement amount, the category memory, backup and
 * restore, past reports, the 404 page, and Back and Forward keeping the report.
 */
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

const CAFE = germanReceipt();

async function mockReading(page: Page) {
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      json: { ok: true, extraction: CAFE, provider: "gemini", cached: false, failures: [] },
    }),
  );
}

const totals = (page: Page) => page.getByRole("region", { name: /Report total/ });

async function addLostTaxi(page: Page) {
  await page.getByText("Lost a receipt? Add the expense by hand").click();
  await page.getByLabel("Where").fill("Taxi from Tegel");
  await page.getByLabel("Date", { exact: true }).fill("2026-03-05");
  await page.getByLabel("Amount").fill("32,50");
  await page.getByLabel("Currency", { exact: true }).fill("EUR");
  await page.getByLabel("Category", { exact: true }).selectOption("local_transport");
  await page.getByRole("button", { name: "Add expense without a receipt" }).click();
}

test("a lost receipt can be added by hand, is counted and is marked everywhere", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addLostTaxi(page);
  await expect(totals(page)).toContainText("32.50 EUR");
  const card = page.locator("article", { hasText: "No receipt: Taxi from Tegel" });
  await expect(
    card.getByText("Audit: No receipt: entered by hand", { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Ready to file?" })).toContainText("No receipt");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("No receipt: entered by hand");
  expect(csv).toContain("32.50");
});

test("a category set by hand is remembered for the merchant's next receipt", async ({ page }) => {
  test.setTimeout(120_000);
  await mockReading(page);
  await page.goto("/");
  const input = page.locator("input[type=file][multiple]");
  await input.setInputFiles("public/samples/03-gasthaus-berlin-eur.jpg");
  const first = page.locator("article").first();
  await expect(first.getByText("Counted", { exact: false })).toBeVisible({ timeout: 60_000 });
  const categoryForm = first
    .locator("form")
    .filter({ has: page.getByLabel("Category", { exact: true }) });
  await categoryForm.getByLabel("Category", { exact: true }).selectOption("entertainment");
  await categoryForm.getByRole("button", { name: "Save" }).click();
  await expect(first.getByText("Corrected by you").first()).toBeVisible();

  await input.setInputFiles("public/samples/04-hotel-berlin-eur.jpg");
  const second = page.locator("article", { hasText: "04-hotel-berlin-eur.jpg" });
  await expect(
    second.getByText("Remembered from your earlier correction for this merchant"),
  ).toBeVisible({
    timeout: 60_000,
  });
  await expect(second.getByLabel("Category", { exact: true })).toHaveValue("entertainment");
});

test("a backup restores the report in a fresh browser", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addLostTaxi(page);
  await expect(page.locator("article")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save backup" }).click();
  const file = await (await download).path();

  const fresh = await browser.newPage();
  await fresh.goto("/");
  await expect(fresh.getByRole("region", { name: "Report details" })).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await fresh.getByLabel("Restore from file").setInputFiles(file);
  await expect(fresh.getByRole("status").filter({ hasText: "Restor" })).toContainText(
    "Restored 1 receipt;",
    { timeout: 15_000 },
  );
  await expect(fresh.locator("article", { hasText: "No receipt: Taxi from Tegel" })).toBeVisible();
  await fresh.getByLabel("Restore from file").setInputFiles(file);
  await expect(fresh.getByText("Restored 0 receipts; 1 already here")).toBeVisible();
  await fresh.close();
});

test("an unknown address shows a friendly page that leads back", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Back to your report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "BillProof" })).toBeVisible();
});

test("Back and Forward keep the report and its total", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addLostTaxi(page);
  await expect(totals(page)).toContainText("32.50");
  for (let round = 0; round < 3; round += 1) {
    await page.goto("/no-such-page");
    await page.goBack();
    await expect(totals(page)).toContainText("32.50");
    await page.goForward();
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await page.goBack();
  }
  await expect(page.locator("article")).toHaveCount(1);
});

test("the amount on a bank statement replaces the converted amount, and can be undone", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("INR");
  await addLostTaxi(page);
  const card = page.locator("article", { hasText: "No receipt: Taxi from Tegel" });
  await card.getByText("Bank charged a different amount?").click();
  await card.getByLabel("Amount charged (INR)").fill("3,290.75");
  await card.getByRole("button", { name: "Use this amount" }).click();
  await expect(totals(page)).toContainText("3290.75 INR");
  await expect(card.getByText("Charged on your statement: 3290.75 INR")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("Converted amount from your statement: 3290.75 INR");
  await card.getByRole("button", { name: "Use the ECB rate" }).click();
  await expect(totals(page)).not.toContainText("3290.75");
});

test("a mileage entry is worked out in code, counted and marked in the CSV", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page.getByText("Drove for work? Add mileage").click();
  const form = page.locator("form").filter({ has: page.getByLabel("Distance") });
  await form.getByLabel("Drove from").fill("Office");
  await form.getByLabel("Drove to").fill("Client site");
  await form.getByLabel("Distance").fill("42");
  await form.getByLabel("Rate per km or mile (EUR)").fill("0.30");
  await form.getByRole("button", { name: "Add mileage" }).click();
  const card = page.locator("article", { hasText: "Mileage: Office → Client site" });
  await expect(card.getByText("Counted: 12.60 EUR")).toBeVisible();
  await expect(card).toContainText("Not sent to the AI: there is no photo to read");
  await expect(card).not.toContainText("Waiting");
  await expect(totals(page)).toContainText("12.60");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("Mileage: 42 km at 0.3 EUR/km, worked out in code");
});

test("a report can be set aside, reopened, and a past report deleted", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addLostTaxi(page);
  await expect(totals(page)).toContainText("32.50");
  await page.getByText("Past reports").click();
  await page.getByRole("button", { name: "Start a new report" }).click();
  await expect(page.locator("article")).toHaveCount(0);
  const past = page.getByRole("list", { name: "Past reports" });
  await expect(past).toContainText("Receipts of 2026-03-05");
  await expect(past).toContainText("1 receipt, 32.50 EUR");
  const emptyNow = page.getByText("This report is empty now.");
  await expect(emptyNow).toBeVisible();
  // The form is still open: add the taxi again, and the stale message goes.
  await page.getByLabel("Where").fill("Taxi from Tegel");
  await page.getByLabel("Date", { exact: true }).fill("2026-03-05");
  await page.getByLabel("Amount").fill("32,50");
  await page.getByLabel("Currency", { exact: true }).fill("EUR");
  await page.getByRole("button", { name: "Add expense without a receipt" }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(emptyNow).toBeHidden();
  await page.getByRole("button", { name: "Remove receipt" }).click();
  await expect(page.locator("article")).toHaveCount(0);

  await past.getByRole("button", { name: "Reopen" }).click();
  await expect(page.locator("article", { hasText: "No receipt: Taxi from Tegel" })).toBeVisible();
  await expect(totals(page)).toContainText("32.50");
  await expect(past).toHaveCount(0);

  await page.getByRole("button", { name: "Start a new report" }).click();
  page.once("dialog", (dialog) => void dialog.accept());
  await page
    .getByRole("list", { name: "Past reports" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByRole("list", { name: "Past reports" })).toHaveCount(0);
  await expect(page.getByText("Deleted “Receipts of 2026-03-05”.")).toBeVisible();
});

test("a new report shows each category against the last past report", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addLostTaxi(page);
  await page.getByText("Past reports").click();
  await page.getByRole("button", { name: "Start a new report" }).click();
  await expect(page.locator("article")).toHaveCount(0);

  await page.getByLabel("Where").fill("Taxi to the airport");
  await page.getByLabel("Date", { exact: true }).fill("2026-04-02");
  await page.getByLabel("Amount").fill("39,00");
  await page.getByLabel("Currency", { exact: true }).fill("EUR");
  await page.getByLabel("Category", { exact: true }).selectOption("local_transport");
  await page.getByRole("button", { name: "Add expense without a receipt" }).click();

  const compared = page.getByRole("region", { name: "Compared with Receipts of 2026-03-05" });
  await expect(compared).toContainText("Local transport up 20%");
  await expect(compared).toContainText("32.50 → 39.00");
});

test("a card statement shows which charges have no receipt, and one click adds them", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addLostTaxi(page);
  await expect(totals(page)).toContainText("32.50 EUR");

  const panel = page.locator('[data-tour="statement"]');
  await panel.getByText("Check against your card statement").click();
  const upload = panel.getByLabel("Card statement (CSV)");
  await upload.setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("When,What\n2026-03-05,taxi\n"),
  });
  await expect(panel.getByRole("status")).toContainText("Could not find a date and an amount");

  const csv =
    "Datum;Verwendungszweck;Betrag\n06.03.2026;TAXI TEGEL;-32,50\n07.03.2026;HOTEL MITTE;-120,00\n08.03.2026;ERSTATTUNG;15,00\n";
  await upload.setInputFiles({ name: "march.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(panel).toContainText("march.csv: 1 of 2 charges have a receipt.");
  await expect(panel).toContainText("Not matched: 1 refund or payment.");
  const missing = panel.getByRole("list", { name: "Charges with no receipt" });
  await expect(missing).toContainText("2026-03-07 · HOTEL MITTE · 120.00 EUR");
  await expect(panel.getByRole("list", { name: "Matched charges" })).toContainText("32.50 EUR");

  await missing.getByRole("button", { name: "Add without a receipt" }).click();
  await expect(panel).toContainText("march.csv: 2 of 2 charges have a receipt.");
  await expect(totals(page)).toContainText("152.50 EUR");
  await expect(page.locator("article", { hasText: "No receipt: HOTEL MITTE" })).toBeVisible();

  await panel.getByRole("button", { name: "Forget this statement" }).click();
  await expect(panel).not.toContainText("march.csv");
});

test("the report downloads as a Xero import file, money out negative", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await addLostTaxi(page);
  await expect(totals(page)).toContainText("32.50 EUR");

  const panel = page.locator("details", { hasText: "For accounting software" });
  await panel.getByText("For accounting software").click();
  await panel.getByLabel("Format").selectOption("xero");
  await panel.getByLabel("Date order").selectOption("month-first");
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download for Xero" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv.split("\r\n")[0]).toBe("Date,Amount,Payee,Description,Reference");
  expect(csv).toContain(
    "03/05/2026,-32.50,Taxi from Tegel,Local transport: Taxi from Tegel (32.50 EUR),",
  );
  await expect(panel.getByRole("status")).toContainText("Xero file saved: 1 expenses in EUR");
});

test("a business dinner records who was there and shows the cost per person", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Report currency").selectOption("EUR");
  await page.getByText("Lost a receipt? Add the expense by hand").click();
  await page.getByLabel("Where").fill("Client dinner");
  await page.getByLabel("Date", { exact: true }).fill("2026-03-05");
  await page.getByLabel("Amount").fill("100");
  await page.getByLabel("Currency", { exact: true }).fill("EUR");
  await page.getByLabel("Category", { exact: true }).selectOption("meals");
  await page.getByRole("button", { name: "Add expense without a receipt" }).click();

  const card = page.locator("article", { hasText: "Client dinner" });
  await card.getByText("Who was there?").click();
  await card.getByLabel(/Attendees/).fill("Me, Priya (Acme), Ken (Acme), priya (acme)");
  await card.getByRole("button", { name: "Save attendees" }).click();
  await expect(card.getByText("3 people: 33.33 EUR each")).toBeVisible();
  await expect(card.getByLabel(/Attendees/)).toHaveValue("Me, Priya (Acme), Ken (Acme)");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain(",Attendees,Tax ID,Billable to\r\n");
  expect(csv).toContain(",Me; Priya (Acme); Ken (Acme),,\r\n");
});
