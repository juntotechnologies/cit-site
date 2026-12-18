/** Tests for the catalogue table: the header, one row per product and the type of each cell. */
import assert from "node:assert/strict";
import test from "node:test";
import { CATALOGUE_HEADER, catalogueRows } from "../src/lib/catalogue-table.js";
import { site } from "./helpers/site.mjs";

const product = { catalog_number: "A092", name: "AMMONIUM IODIDE", cas: "12027-06-4", molecular_formula: "NH4I", molecular_weight: "144.94", category: "inorganic", image_file: "A092.png", url: "https://old/", tags: ["bulk"] };
const entry = { product, path: "/products/12027-06-4/" };

test("the header names the nine columns in order", () => {
  assert.deepEqual(CATALOGUE_HEADER, ["CIT #", "Name", "CAS", "Molecular formula", "Molecular weight", "Category", "Product page", "SMILES", "InChIKey"]);
});

test("the first row is the header, then one row per product", () => {
  const rows = catalogueRows(site, [entry, entry]);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], CATALOGUE_HEADER);
});

test("a row holds the facts, the category label and the full page address", () => {
  assert.deepEqual(catalogueRows(site, [entry])[1], ["A092", "AMMONIUM IODIDE", "12027-06-4", "NH4I", 144.94, "Inorganic", "https://chem-is-try.com/products/12027-06-4/", "", ""]);
});

test("a missing fact is an empty cell", () => {
  const row = catalogueRows(site, [{ product: { name: "X" }, path: "/p/" }])[1];
  assert.deepEqual(row, ["", "X", "", "", "", "", "https://chem-is-try.com/p/", "", ""]);
});

test("a molecular weight is a number only when the number keeps the exact text", () => {
  const weightOf = (molecular_weight) => catalogueRows(site, [{ product: { molecular_weight }, path: "/p/" }])[1][4];
  assert.equal(weightOf("242"), 242);
  assert.equal(weightOf("12.10"), "12.10");
  assert.equal(weightOf("~180"), "~180");
});

test("an unknown category keeps its stored value", () => {
  assert.equal(catalogueRows(site, [{ product: { category: "new-kind" }, path: "/p/" }])[1][5], "new-kind");
});

test("a CAS number that looks like a date stays text", () => {
  assert.equal(catalogueRows(site, [{ product: { cas: "56-05-3" }, path: "/p/" }])[1][2], "56-05-3");
});

test("a checked structure adds its SMILES and InChIKey", () => {
  const row = catalogueRows(site, [{ product: { smiles: "Nc1ccccc1", inchikey: "PAYRUJLWNCNPSJ-UHFFFAOYSA-N" }, path: "/p/" }])[1];
  assert.deepEqual(row.slice(7), ["Nc1ccccc1", "PAYRUJLWNCNPSJ-UHFFFAOYSA-N"]);
});
