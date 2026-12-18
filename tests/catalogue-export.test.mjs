/** Tests for the catalogue download formats: paths, file names and the label above the buttons. */
import assert from "node:assert/strict";
import test from "node:test";
import { FORMAT_KEYS, FORMATS, downloadLabel, downloadName, downloadPath } from "../src/lib/catalogue-export.js";

test("there are two formats, CSV and Excel, in that order", () => {
  assert.deepEqual(FORMAT_KEYS, ["csv", "xlsx"]);
  assert.equal(FORMATS.csv.label, "CSV");
  assert.equal(FORMATS.xlsx.label, "Excel");
});

test("each format names its media type", () => {
  assert.equal(FORMATS.csv.mime, "text/csv;charset=utf-8");
  assert.equal(FORMATS.xlsx.mime, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
});

test("the full catalogue lives at one address per format", () => {
  assert.equal(downloadPath("csv"), "/downloads/chem-is-try-catalogue.csv");
  assert.equal(downloadPath("xlsx"), "/downloads/chem-is-try-catalogue.xlsx");
});

test("a filtered download has its own file name", () => {
  assert.equal(downloadName("csv", false), "chem-is-try-catalogue.csv");
  assert.equal(downloadName("xlsx", true), "chem-is-try-catalogue-filtered.xlsx");
});

test("the label states all products, or the count of the results", () => {
  assert.equal(downloadLabel(1066, false), "Download all 1,066 products:");
  assert.equal(downloadLabel(42, true), "Download these 42 results:");
  assert.equal(downloadLabel(1, true), "Download this 1 result:");
});

test("the CSV file holds the header and one line per product", async () => {
  const { catalogueFile } = await import("../src/lib/catalogue-export.js");
  const { site } = await import("./helpers/site.mjs");
  const text = catalogueFile("csv", site, [{ product: { name: "A, B", cas: "56-05-3" }, path: "/p/" }]);
  assert.equal(text, '\uFEFFCIT #,Name,CAS,Molecular formula,Molecular weight,Category,Product page,SMILES,InChIKey\r\n,"A, B",56-05-3,,,,https://chem-is-try.com/p/,,\r\n');
});

test("the Excel file is a workbook whose sheet holds the rows", async () => {
  const { catalogueFile } = await import("../src/lib/catalogue-export.js");
  const { site } = await import("./helpers/site.mjs");
  const { readZip } = await import("./helpers/zip-reader.mjs");
  const bytes = catalogueFile("xlsx", site, [{ product: { name: "X", cas: "56-05-3" }, path: "/p/" }]);
  const sheet = readZip(bytes).entries.find((entry) => entry.name === "xl/worksheets/sheet1.xml").text;
  assert.match(sheet, /<t xml:space="preserve">Product page<\/t>/);
  assert.match(sheet, /<c r="C2" t="inlineStr"><is><t xml:space="preserve">56-05-3<\/t>/);
});
