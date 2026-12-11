// Renders the sample trip (scripts/samples/trip.mjs) into receipt photos in public/samples/,
// plus manifest.json with what each one should read as. Run: node scripts/render-samples.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { TRIP } from "./samples/trip.mjs";

const OUT = new URL("../public/samples/", import.meta.url);

const FONTS = {
  en: '"Consolas", "Courier New", monospace',
  de: '"Consolas", "Courier New", monospace',
  ja: '"Yu Gothic", "Meiryo", "MS Gothic", sans-serif',
  hi: '"Nirmala UI", "Mangal", sans-serif',
};

const escape = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char],
  );

const TOTAL_LABEL = /^(TOTAL|SUMME|Gesamt|合計|कुल)/i;

const row = ({ label, amount }) =>
  `<div class="row${TOTAL_LABEL.test(label) ? " strong" : ""}"><span>${escape(label)}</span><span>${escape(amount)}</span></div>`;

function receiptHtml(receipt, look) {
  const tilt = look.tilt ?? 0.6;
  return `<!doctype html><html lang="${receipt.lang}"><head><meta charset="utf-8"><style>
    body { margin: 0; background: ${look.table}; }
    .photo { padding: 48px 56px; display: inline-block; }
    .paper { width: 340px; padding: 22px 20px 30px; background: #fbfaf5; color: #1d1d1d;
      font: 15px/1.45 ${FONTS[receipt.lang]}; transform: rotate(${tilt}deg);
      box-shadow: 0 10px 24px rgba(0,0,0,.35); filter: ${look.filter ?? "none"}; overflow: hidden; }
    .center { text-align: center; }
    .shop { font-size: 20px; font-weight: 700; letter-spacing: .5px; }
    .rule { border-top: 1px dashed #777; margin: 10px 0; }
    .row { display: flex; justify-content: space-between; gap: 12px; }
    .strong { font-weight: 700; }
  </style></head><body><div class="photo"><div class="paper">
    <div class="center"><div class="shop">${escape(receipt.header[0])}</div>
      ${receipt.header
        .slice(1)
        .map((text) => `<div>${escape(text)}</div>`)
        .join("")}</div>
    <div class="rule"></div>
    ${receipt.meta.map((text) => `<div>${escape(text)}</div>`).join("")}
    <div class="rule"></div>
    ${receipt.lines.map(row).join("")}
    <div class="rule totals-start"></div>
    <div class="totals">${receipt.totals.map(row).join("")}</div>
    <div class="rule"></div>
    <div class="center">${receipt.footer.map((text) => `<div>${escape(text)}</div>`).join("")}</div>
  </div></div></body></html>`;
}

const LOOKS = {
  plain: { table: "linear-gradient(135deg, #6b5a48, #4e4034)" },
  blur: { table: "linear-gradient(135deg, #5d6770, #3f474e)", filter: "blur(4.5px)" },
  crop: { table: "linear-gradient(135deg, #6f6a63, #4b4741)" },
  rephoto: {
    table: "linear-gradient(160deg, #3d3a35, #24221f)",
    filter: "brightness(.86) sepia(.18) contrast(.94)",
    tilt: -2.5,
  },
};

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2 });
await mkdir(OUT, { recursive: true });
const byFile = new Map(TRIP.map((receipt) => [receipt.file, receipt]));

for (const receipt of TRIP) {
  const source =
    receipt.sameAs === undefined ? receipt : { ...byFile.get(receipt.sameAs), ...receipt };
  await page.setContent(receiptHtml(source, LOOKS[receipt.effect ?? "plain"]));
  await page.evaluate(() => document.fonts.ready);
  const path = fileURLToPath(new URL(receipt.file, OUT));
  const quality = receipt.effect === "rephoto" ? 72 : 85;
  if (receipt.effect === "crop") {
    const photo = await page.locator(".photo").boundingBox();
    const cut = await page.locator(".totals-start").boundingBox();
    const clip = { ...photo, height: cut.y - photo.y - 6 };
    await page.screenshot({ path, type: "jpeg", quality, clip });
  } else {
    await page.locator(".photo").screenshot({ path, type: "jpeg", quality });
  }
  console.log(`rendered ${receipt.file}`);
}
await browser.close();

const manifest = TRIP.map(({ file, judgeTest, note, expect }) => ({
  file,
  judgeTest,
  note,
  expect,
}));
await writeFile(new URL("manifest.json", OUT), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote manifest for ${manifest.length} receipts`);
