/** Tests for the product data file and the company metadata. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { DOCUMENT_TYPES, isDocumentHref, isLocalDocument } from "../src/lib/product-documents.js";

const products = JSON.parse(readFileSync(new URL("../data/products.json", import.meta.url), "utf8"));
const metadata = JSON.parse(readFileSync(new URL("../data/metadata.json", import.meta.url), "utf8"));

function assertLegacyUrl(product) {
  assert.match(product.url, /^https:\/\/chem-is-try\.com\/product\/[^/]+\/$/, `${product.catalog_number} should retain its legacy product URL`);
}

function assertRequiredFields(product) {
  assert.match(product.catalog_number, /^[A-Z]+[0-9]+$/, `${product.name} should have a catalog number`);
  assert.equal(typeof product.name, "string", `${product.catalog_number} should have a name`);
  assert.ok(product.name.trim(), `${product.catalog_number} should not have a blank name`);
  assert.match(product.category, /^(organic|inorganic|reagent-usp|representative|bulk)$/, `${product.catalog_number} should have a known category`);
}

test("catalog data contains the expected required fields for every product", () => {
  assert.equal(products.length, 1066);
  products.forEach(assertRequiredFields);
  // Products added directly (not migrated from the old WordPress site)
  // have no legacy `url` - that's expected, not missing data.
  products.filter((product) => product.url).forEach(assertLegacyUrl);
});

test("catalog numbers and legacy URLs are unique", () => {
  const catalogNumbers = products.map((product) => product.catalog_number);
  const legacyUrls = products.map((product) => product.url).filter(Boolean);

  assert.equal(new Set(catalogNumbers).size, products.length);
  assert.equal(new Set(legacyUrls).size, legacyUrls.length);
});

function assertImageExists(product) {
  const imagePath = new URL(`../public/images/${product.image_file}`, import.meta.url);
  assert.equal(existsSync(imagePath), true, `${product.catalog_number} image is missing: ${product.image_file}`);
}

test("referenced product structure images exist in public assets", () => {
  products.filter((product) => product.image_file).forEach(assertImageExists);
});

test("company metadata keeps production SEO/contact anchors valid", () => {
  assert.equal(metadata.company.siteUrl, "https://chem-is-try.com");
  assert.match(metadata.company.email, /^[^@\s]+@chem-is-try\.com$/);
  assert.ok(metadata.team.length >= 1);
});

test("the logo and the default social image exist in public assets", () => {
  for (const path of [metadata.company.logo, metadata.company.defaultOgImage]) {
    assert.equal(existsSync(new URL(`../public${path}`, import.meta.url)), true, `${path} is missing`);
  }
});

function bracketBalance(formula) {
  const opens = formula.match(/[([]/g)?.length ?? 0;
  const closes = formula.match(/[)\]]/g)?.length ?? 0;
  return opens - closes;
}

function productByNumber(catalogNumber) {
  return products.find((product) => product.catalog_number === catalogNumber);
}

test("no molecular formula is cut off inside a bracket", () => {
  const cut = products.filter((product) => bracketBalance(product.molecular_formula ?? "") !== 0);

  assert.deepEqual(cut.map((product) => product.catalog_number), []);
});

test("product names are complete where a supplier name once ended mid-word", () => {
  assert.equal(productByNumber("M107").name, "2-METHYL-N-ETHYL-N-(2-CYANOETHYL)-4-AMINOBENZALDEHYDE");
  assert.equal(productByNumber("T079").name, "TETRAMETHYLAMMONIUM HYDROXIDE, 25 WT.% SOLUTION IN METHANOL");
});

const STRUCTURE_FIELDS = ["smiles", "inchikey", "pubchem_cid"];

function structureFieldCount(product) {
  return STRUCTURE_FIELDS.filter((field) => product[field] !== undefined).length;
}

test("a product has all three structure fields or none: scripts/smiles.py writes them together", () => {
  const partial = products.filter((product) => ![0, STRUCTURE_FIELDS.length].includes(structureFieldCount(product)));
  assert.deepEqual(partial.map((product) => product.catalog_number), []);
});

function documentHrefs(product) {
  return DOCUMENT_TYPES.map((type) => product[type.field]).filter(Boolean);
}

function assertDocumentHref(href) {
  assert.ok(isDocumentHref(href), `${href} should be a /documents/ path or an https:// address`);
  if (isLocalDocument(href)) assert.ok(existsSync(new URL(`../public${href}`, import.meta.url)), `${href} should exist in public/`);
}

test("each SDS and CoA address is allowed, and each site path has its file in public/", () => {
  products.flatMap(documentHrefs).forEach(assertDocumentHref);
});
