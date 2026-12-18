/** Tests for the Excel writer: the workbook parts, text and number cells, escaping and the bold, frozen header. */
import assert from "node:assert/strict";
import test from "node:test";
import { toXlsx } from "../src/lib/xlsx.js";
import { readZip } from "./helpers/zip-reader.mjs";

const ROWS = [["CIT #", "CAS", "Molecular weight"], ["A001", "56-05-3", 182.17], ["A&B <x>", "", 0]];

function parts(rows = ROWS) {
  return Object.fromEntries(readZip(toXlsx(rows)).entries.map((entry) => [entry.name, entry.text]));
}

test("the workbook holds the parts Excel needs", () => {
  assert.deepEqual(Object.keys(parts()).sort(), ["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"]);
});

test("the content types name the workbook, the sheet and the styles", () => {
  const types = parts()["[Content_Types].xml"];
  assert.match(types, /PartName="\/xl\/workbook.xml" ContentType="application\/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main\+xml"/);
  assert.match(types, /PartName="\/xl\/worksheets\/sheet1.xml"/);
  assert.match(types, /PartName="\/xl\/styles.xml"/);
});

test("a text cell is an inline string, so a CAS number stays text", () => {
  assert.match(parts()["xl/worksheets/sheet1.xml"], /<c r="B2" t="inlineStr"><is><t xml:space="preserve">56-05-3<\/t><\/is><\/c>/);
});

test("a number cell is a number", () => {
  assert.match(parts()["xl/worksheets/sheet1.xml"], /<c r="C2"><v>182.17<\/v><\/c>/);
});

test("the header row is bold and frozen, and a default cell style exists", () => {
  const sheet = parts()["xl/worksheets/sheet1.xml"];
  assert.match(sheet, /<c r="A1" t="inlineStr" s="1">/);
  assert.match(sheet, /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/);
  assert.match(parts()["xl/styles.xml"], /<cellXfs count="2">.*fontId="1".*<\/cellXfs>/s);
  assert.match(parts()["xl/styles.xml"], /<cellStyle name="Normal" xfId="0" builtinId="0"\/>/);
});

test("XML special characters are escaped and control characters dropped", () => {
  const sheet = parts([["A&B <x> \"q\"\u0001"]])["xl/worksheets/sheet1.xml"];
  assert.match(sheet, /<t xml:space="preserve">A&amp;B &lt;x&gt; &quot;q&quot;<\/t>/);
});

test("an empty cell is left out", () => {
  assert.doesNotMatch(parts()["xl/worksheets/sheet1.xml"], /r="B3"/);
});

test("each row carries its number and each column gets a width", () => {
  const sheet = parts()["xl/worksheets/sheet1.xml"];
  assert.match(sheet, /<row r="3">/);
  assert.match(sheet, /<cols><col min="1" max="1" width="\d+" customWidth="1"\/>/);
});
