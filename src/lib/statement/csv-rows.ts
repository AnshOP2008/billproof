/**
 * Splits CSV text into rows of cells (RFC 4180: quoted cells may hold separators, doubled
 * quotes and line breaks). The separator is a comma, or a semicolon when the first line has
 * more semicolons than commas, as in statements from banks that use a decimal comma.
 */
function separatorOf(body: string): string {
  // Separators inside quoted cells do not count.
  const firstLine = (body.split(/\r?\n/, 1)[0] ?? "").replace(/"(?:[^"]|"")*"/g, "");
  const count = (char: string) => firstLine.split(char).length - 1;
  return count(";") > count(",") ? ";" : ",";
}

/** Reads one cell starting at `start`; returns it and the index just after it. */
function readCell(body: string, start: number, separator: string): [string, number] {
  if (body.charAt(start) !== '"') {
    let end = start;
    while (end < body.length && !`${separator}\r\n`.includes(body.charAt(end))) {
      end += 1;
    }
    return [body.slice(start, end), end];
  }
  let cell = "";
  let index = start + 1;
  while (index < body.length) {
    const quote = body.indexOf('"', index);
    if (quote === -1) {
      return [cell + body.slice(index), body.length];
    }
    cell += body.slice(index, quote);
    if (body.charAt(quote + 1) !== '"') {
      return [cell, quote + 1];
    }
    cell += '"';
    index = quote + 2;
  }
  return [cell, index];
}

export function splitCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, "");
  const separator = separatorOf(body);
  const rows: string[][] = [];
  let row: string[] = [];
  let index = 0;
  while (index < body.length) {
    const [cell, end] = readCell(body, index, separator);
    row.push(cell);
    const next = body.charAt(end);
    index = end + 1;
    if (next === separator) {
      continue;
    }
    if (next === "\r" && body.charAt(index) === "\n") {
      index += 1;
    }
    rows.push(row);
    row = [];
  }
  if (row.length > 0 || body.endsWith(separator)) {
    row.push("");
    rows.push(row);
  }
  return rows;
}
