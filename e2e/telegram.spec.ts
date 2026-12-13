/**
 * Telegram bonus on a production build: a paired browser collects a photo sent to the bot,
 * reads and checks it, and the bot is asked to tell the phone what was counted. The bot's
 * routes and the AI reading are mocked; the browser's intake, checks and reply are real.
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { germanReceipt } from "../src/lib/extract/fixtures";

test("a photo sent to the bot is read, counted and answered on the phone", async ({ page }) => {
  test.setTimeout(90_000);
  const photo = (await readFile("public/samples/03-gasthaus-berlin-eur.jpg")).toString("base64");
  let delivered = false;
  const replies: unknown[] = [];
  await page.route("**/api/telegram/pair", (route) =>
    route.fulfill({ json: { ok: true, code: "ABC234", bot: "billproof_test_bot" } }),
  );
  await page.route("**/api/telegram/inbox", (route) => {
    const file = delivered
      ? null
      : { name: "telegram-900003.jpg", mimeType: "image/jpeg", base64: photo };
    delivered = true;
    return route.fulfill({ json: { ok: true, paired: true, file, waiting: 0 } });
  });
  await page.route("**/api/telegram/result", (route) => {
    replies.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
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
  await page.getByRole("button", { name: "Connect Telegram" }).click();

  const card = page.locator("article", { hasText: "telegram-900003.jpg" });
  await expect(card).toContainText("Counted: 23.80 EUR", { timeout: 60_000 });
  await expect.poll(() => replies.length, { timeout: 15_000 }).toBe(1);
  expect(replies[0]).toMatchObject({
    code: "ABC234",
    amount: "23.80",
    currency: "EUR",
    counted: true,
  });
  await page.reload();
  await expect(card).toContainText("Counted: 23.80 EUR", { timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  expect(replies).toHaveLength(1);
});

test("the panel gives an email address, and an emailed receipt is read and counted", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const photo = (await readFile("public/samples/03-gasthaus-berlin-eur.jpg")).toString("base64");
  let delivered = false;
  const replies: unknown[] = [];
  await page.route("**/api/telegram/pair", (route) =>
    route.fulfill({
      json: { ok: true, code: "ABC234", bot: null, email: "box+ABC234@cloudmailin.net" },
    }),
  );
  await page.route("**/api/telegram/inbox", (route) => {
    const file = delivered ? null : { name: "gasthaus.jpg", mimeType: "image/jpeg", base64: photo };
    delivered = true;
    return route.fulfill({ json: { ok: true, paired: true, file, waiting: 0 } });
  });
  await page.route("**/api/telegram/result", (route) => {
    replies.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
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
  await page.getByRole("button", { name: "Connect Telegram" }).click();

  const address = page.getByRole("link", { name: "box+ABC234@cloudmailin.net" });
  await expect(address).toHaveAttribute("href", "mailto:box+ABC234@cloudmailin.net");
  await expect(page.getByText("Up to 512 KB per email")).toBeVisible();
  const card = page.locator("article", { hasText: "gasthaus.jpg" });
  await expect(card).toContainText("Counted: 23.80 EUR", { timeout: 60_000 });
  // Only Telegram photos get a chat reply; an emailed one has no chat to answer.
  expect(replies).toEqual([]);
});
