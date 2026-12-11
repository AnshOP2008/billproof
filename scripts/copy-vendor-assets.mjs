/**
 * Copies the OCR engine, its language data and the PDF worker from node_modules into
 * public/vendor, so the browser loads them from this site only and the CSP stays 'self'.
 * The copies are build output: git ignores them and every dev/build run makes them again.
 */
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const target = path.resolve("public", "vendor");
const packageDir = (name) => path.dirname(require.resolve(`${name}/package.json`));

/** Long-short-term-memory engine builds only: the legacy engine is never used. */
const coreFiles = readdirSync(packageDir("tesseract.js-core")).filter((file) =>
  /^tesseract-core.*-lstm\.(wasm\.js|js|wasm)$|^tesseract-core-lstm\.(wasm\.js|js|wasm)$/.test(
    file,
  ),
);

const copies = [
  [path.join(packageDir("tesseract.js"), "dist", "worker.min.js"), "tesseract/worker.min.js"],
  ...coreFiles.map((file) => [
    path.join(packageDir("tesseract.js-core"), file),
    `tesseract/core/${file}`,
  ]),
  ...["eng", "deu", "jpn"].map((language) => [
    path.join(
      packageDir(`@tesseract.js-data/${language}`),
      "4.0.0_best_int",
      `${language}.traineddata.gz`,
    ),
    `tesseract/lang/${language}.traineddata.gz`,
  ]),
  [path.join(packageDir("pdfjs-dist"), "build", "pdf.worker.min.mjs"), "pdfjs/pdf.worker.min.mjs"],
];

for (const [source, relative] of copies) {
  const destination = path.join(target, relative);
  mkdirSync(path.dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}
process.stdout.write(`Copied ${copies.length} vendor files to public/vendor\n`);
