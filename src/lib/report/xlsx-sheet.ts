/**
 * The few parts of the Office Open XML spreadsheet format the report needs: text, numbers and
 * formulas with their already-computed value, written as plain XML. Text is always stored as
 * text, so a merchant name starting with "=" can never run as a formula.
 */

export type Cell =
  | { readonly kind: "text"; readonly value: string; readonly bold?: boolean }
  | { readonly kind: "number"; readonly value: string }
  | { readonly kind: "formula"; readonly formula: string; readonly value: string };

export interface Sheet {
  readonly name: string;
  readonly rows: readonly (readonly (Cell | null)[])[];
  /** Column widths in characters, first column first. */
  readonly widths: readonly number[];
}

export const text = (value: string, bold = false): Cell =>
  bold ? { kind: "text", value, bold } : { kind: "text", value };

const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

/** A number cell when the value is a plain decimal, otherwise text; empty values stay empty. */
export function amount(value: string | null): Cell | null {
  if (value === null || value === "") {
    return null;
  }
  return PLAIN_NUMBER.test(value) ? { kind: "number", value } : text(value);
}

/** "A" for 0, "Z" for 25, "AA" for 26. */
export function columnName(index: number): string {
  let name = "";
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  }
  return name;
}

// Characters XML 1.0 does not allow, even escaped.
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

export function escapeXml(value: string): string {
  return value
    .replace(INVALID_XML, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Style ids from the stylesheet below: 0 plain, 1 bold, 2 two-decimal number. */
const BOLD = 1;
const NUMBER = 2;

function cellXml(cell: Cell, ref: string): string {
  switch (cell.kind) {
    case "text": {
      const style = cell.bold === true ? ` s="${BOLD}"` : "";
      return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`;
    }
    case "number":
      return `<c r="${ref}" s="${NUMBER}"><v>${cell.value}</v></c>`;
    case "formula":
      return `<c r="${ref}" s="${NUMBER}"><f>${escapeXml(cell.formula)}</f><v>${cell.value}</v></c>`;
  }
}

export function sheetXml(sheet: Sheet): string {
  const cols = sheet.widths
    .map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
    )
    .join("");
  const rows = sheet.rows
    .map((cells, rowIndex) => {
      const ref = (column: number) => `${columnName(column)}${rowIndex + 1}`;
      const body = cells
        .map((cell, column) => (cell === null ? "" : cellXml(cell, ref(column))))
        .join("");
      return `<row r="${rowIndex + 1}">${body}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rows}</sheetData></worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`;

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const OOXML = "http://schemas.openxmlformats.org";
const REL = `${OOXML}/officeDocument/2006/relationships`;
const SHEET_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml";

function sheetOverride(n: number): string {
  return `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${SHEET_TYPE}"/>`;
}

function sheetEntry(name: string, n: number): string {
  return `<sheet name="${escapeXml(name)}" sheetId="${n}" r:id="rId${n}"/>`;
}

function sheetRelation(n: number): string {
  return `<Relationship Id="rId${n}" Type="${REL}/worksheet" Target="worksheets/sheet${n}.xml"/>`;
}

/** Every file of the workbook, by its path inside the zip. */
export function workbookFiles(sheets: readonly Sheet[]): Record<string, string> {
  const numbers = sheets.map((_, index) => index + 1);
  const overrides = numbers.map(sheetOverride).join("");
  const entries = sheets.map((sheet, index) => sheetEntry(sheet.name, index + 1)).join("");
  const relations = numbers.map(sheetRelation).join("");
  const stylesId = sheets.length + 1;
  const files: Record<string, string> = {
    "[Content_Types].xml": `${XML_HEAD}<Types xmlns="${OOXML}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${overrides}</Types>`,
    "_rels/.rels": `${XML_HEAD}<Relationships xmlns="${OOXML}/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${XML_HEAD}<workbook xmlns="${OOXML}/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets>${entries}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML_HEAD}<Relationships xmlns="${OOXML}/package/2006/relationships">${relations}<Relationship Id="rId${stylesId}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": STYLES,
  };
  sheets.forEach((sheet, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = sheetXml(sheet);
  });
  return files;
}
