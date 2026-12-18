/** Writes rows as CSV text that Excel and Google Sheets open as the rows they are. */
const BOM = "\uFEFF";
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

/** A text cell that starts like a formula gets a leading quote mark, so a spreadsheet never runs it. */
function guarded(text) {
  return FORMULA_START.test(text) ? `'${text}` : text;
}

function csvCell(value) {
  if (typeof value === "number") return String(value);
  const text = guarded(value);
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function csvLine(row) {
  return row.map(csvCell).join(",");
}

/** The rows as CSV: a byte order mark first, CRLF after each line. */
export function toCsv(rows) {
  return BOM + rows.map(csvLine).join("\r\n") + "\r\n";
}
