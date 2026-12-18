/** Writes rows as an Excel workbook of one sheet. Text cells are inline strings, so a CAS number never turns into a date. */
import { zipStore } from "./zip.js";

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const DOC_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const SHEET_NAME = "Catalogue";
const MIN_WIDTH = 8;
const MAX_WIDTH = 60;
const HEADER_STYLE = 1;

const CONTENT_TYPES = `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
const ROOT_RELS = `${XML_HEAD}<Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="${DOC_REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
const WORKBOOK = `${XML_HEAD}<workbook xmlns="${MAIN_NS}" xmlns:r="${DOC_REL}"><sheets><sheet name="${SHEET_NAME}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
const WORKBOOK_RELS = `${XML_HEAD}<Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="${DOC_REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${DOC_REL}/styles" Target="styles.xml"/></Relationships>`;
const STYLES = `${XML_HEAD}<styleSheet xmlns="${MAIN_NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
const FROZEN_HEADER = '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const XML_WHITESPACE = new Set([9, 10, 13]);

function escapeChar(char) {
  return ESCAPES[char];
}

/** XML 1.0 forbids the control characters other than tab, line feed and carriage return. */
function isXmlChar(char) {
  const code = char.codePointAt(0);
  return code >= 32 || XML_WHITESPACE.has(code);
}

function escapeXml(text) {
  return [...text].filter(isXmlChar).join("").replace(/[&<>"]/g, escapeChar);
}

/** The column letters of a zero-based index: 0 is A, 26 is AA. */
function columnName(index) {
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : columnName(Math.floor(index / 26) - 1) + letter;
}

function cellXml(rowNumber, style, value, index) {
  if (value === "" || value === undefined) return "";
  const ref = `${columnName(index)}${rowNumber}`;
  if (typeof value === "number") return `<c r="${ref}"><v>${value}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function rowXml(row, index) {
  const style = index === 0 ? ` s="${HEADER_STYLE}"` : "";
  return `<row r="${index + 1}">${row.map(cellXml.bind(null, index + 1, style)).join("")}</row>`;
}

function cellLength(index, row) {
  return String(row[index] ?? "").length;
}

function columnXml(rows, _, index) {
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, ...rows.map(cellLength.bind(null, index))) + 2);
  return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`;
}

function sheetXml(rows) {
  const cols = `<cols>${rows[0].map(columnXml.bind(null, rows)).join("")}</cols>`;
  return `${XML_HEAD}<worksheet xmlns="${MAIN_NS}">${FROZEN_HEADER}${cols}<sheetData>${rows.map(rowXml).join("")}</sheetData></worksheet>`;
}

/** The rows as .xlsx bytes. The first row is the header: bold and frozen. */
export function toXlsx(rows) {
  return zipStore([
    { name: "[Content_Types].xml", data: CONTENT_TYPES },
    { name: "_rels/.rels", data: ROOT_RELS },
    { name: "xl/workbook.xml", data: WORKBOOK },
    { name: "xl/_rels/workbook.xml.rels", data: WORKBOOK_RELS },
    { name: "xl/styles.xml", data: STYLES },
    { name: "xl/worksheets/sheet1.xml", data: sheetXml(rows) },
  ]);
}
