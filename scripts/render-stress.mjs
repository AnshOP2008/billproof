// Renders the stress receipts (scripts/samples/stress.mjs) into eval/stress/, plus manifest.json
// for eval-samples.mts and a real two-page PDF invoice for the upload test.
// Run: node scripts/render-stress.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { STRESS } from "./samples/stress.mjs";

const OUT = new URL("../eval/stress/", import.meta.url);
const HAND = "__HAND__";

const FONTS = {
  en: '"Consolas", "Courier New", monospace',
  de: '"Consolas", "Courier New", monospace',
  ja: '"Yu Gothic", "Meiryo", sans-serif',
  zh: '"Microsoft YaHei", "SimSun", sans-serif',
  ar: '"Segoe UI", "Arial", sans-serif',
};

const LOOKS = {
  plain: { tilt: 0.5, filter: "none" },
  faded: { tilt: -7, filter: "contrast(.45) brightness(1.18) sepia(.35)" },
  handwritten: { tilt: 1.2, filter: "none" },
};

const escape = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char],
  );

/** Text after the hand marker is drawn in a handwriting font, as if filled in with a pen. */
const ink = (text) => {
  const [printed, written] = String(text).split(HAND);
  return written === undefined
    ? escape(printed)
    : `${escape(printed)}<span class="hand">${escape(written)}</span>`;
};

const row = ({ label, amount }) =>
  `<div class="row"><span>${ink(label)}</span><span>${ink(amount)}</span></div>`;

const block = (items) => items.map((text) => `<div>${ink(text)}</div>`).join("");

function paperHtml(receipt) {
  const look = LOOKS[receipt.effect ?? "plain"];
  return `<div class="photo"><div class="paper" style="transform: rotate(${look.tilt}deg); filter: ${look.filter}">
    <div class="center"><div class="shop">${escape(receipt.header[0])}</div>${block(receipt.header.slice(1))}</div>
    <div class="rule"></div>${block(receipt.meta)}<div class="rule"></div>
    ${receipt.lines.map(row).join("")}<div class="rule"></div>
    <div class="totals">${receipt.totals.map(row).join("")}</div><div class="rule"></div>
    <div class="center">${block(receipt.footer)}</div></div></div>`;
}

function webHtml(receipt) {
  return `<div class="photo web"><div class="bar"><b>${escape(receipt.header[0])}</b><span>Search</span><span>Account</span><span>Basket</span></div>
    <div class="crumbs">${escape(receipt.header[1])}</div><h1>Order details</h1>${block(receipt.meta)}
    <div class="card">${receipt.lines.map(row).join("")}</div>
    <div class="card totals">${receipt.totals.map(row).join("")}</div>${block(receipt.footer)}</div>`;
}

function invoiceHtml(receipt) {
  return `<div class="photo invoice"><div class="shop">${escape(receipt.header[0])}</div>${block(receipt.header.slice(1))}
    <div class="rule"></div>${block(receipt.meta)}<div class="rule"></div>
    ${receipt.lines.map(row).join("")}<div class="totals">${receipt.totals.map(row).join("")}</div>
    <div class="foot">${block(receipt.footer)}</div></div>`;
}

const LAYOUTS = { paper: paperHtml, web: webHtml, invoice: invoiceHtml };

function pageHtml(receipt, body = LAYOUTS[receipt.layout ?? "paper"](receipt)) {
  return `<!doctype html><html lang="${receipt.lang}" dir="${receipt.dir ?? "ltr"}"><head><meta charset="utf-8"><style>
    body { margin: 0; background: linear-gradient(135deg, #6b5a48, #4e4034); }
    .photo { padding: 48px 56px; display: inline-block; }
    .paper { width: 340px; padding: 22px 20px 30px; background: #fbfaf5; color: #1d1d1d;
      font: 15px/1.45 ${FONTS[receipt.lang]}; box-shadow: 0 10px 24px rgba(0,0,0,.35); }
    .center { text-align: center; } .shop { font-size: 20px; font-weight: 700; }
    .rule { border-top: 1px dashed #777; margin: 10px 0; }
    .row { display: flex; justify-content: space-between; gap: 12px; }
    .totals .row:last-child { font-weight: 700; }
    .hand { font: 24px "Ink Free", "Segoe Print", cursive; color: #1b3a8a; margin-inline-start: 6px; }
    .web { background: #fff; width: 760px; padding: 0 0 24px; font: 15px/1.6 "Segoe UI", Arial, sans-serif; color: #111; }
    .web > div, .web h1 { margin: 0 24px; } .web .bar { margin: 0; display: flex; gap: 28px; padding: 14px 24px; background: #17202a; color: #fff; }
    .web .bar b { font-size: 22px; } .web .crumbs { color: #555; padding-top: 12px; font-size: 13px; }
    .web .card { border: 1px solid #ddd; border-radius: 8px; padding: 12px 16px; margin: 12px 24px; }
    .invoice { background: #fff; width: 620px; min-height: 820px; padding: 56px; font: 15px/1.6 Georgia, serif; color: #222; position: relative; }
    .invoice .totals { margin-top: 24px; } .invoice .foot { position: absolute; bottom: 40px; color: #666; }
  </style></head><body>${body}</body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2 });
await mkdir(OUT, { recursive: true });

for (const receipt of STRESS) {
  await page.setContent(pageHtml(receipt));
  await page.evaluate(() => document.fonts.ready);
  const path = fileURLToPath(new URL(receipt.file, OUT));
  const png = receipt.file.endsWith(".png");
  await page.locator(".photo").screenshot(png ? { path } : { path, type: "jpeg", quality: 80 });
  console.log(`rendered ${receipt.file}`);
}

const invoicePages = STRESS.filter((receipt) => receipt.layout === "invoice");
const pdfName = STRESS.find((receipt) => receipt.pdf !== undefined)?.pdf;
const pdfBody = invoicePages
  .map((receipt) => `<div style="break-after: page">${invoiceHtml(receipt)}</div>`)
  .join("");
await page.setContent(
  pageHtml(invoicePages[0], pdfBody).replace("<body>", '<body style="background: #fff">'),
);
await page.pdf({ path: fileURLToPath(new URL(pdfName, OUT)), format: "A4" });
console.log(`rendered ${pdfName}`);
await browser.close();

const manifest = STRESS.map(({ file, note, expect }) => ({ file, note, expect }));
await writeFile(new URL("manifest.json", OUT), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote manifest for ${manifest.length} receipts`);
