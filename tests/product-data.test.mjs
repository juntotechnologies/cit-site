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
  assert.equal(products.length, 1127);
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

/** DEA List I chemicals (21 CFR 1310.02(a)). We do not list them on the website. */
const DEA_LIST_I = new Map([
  ["103-79-7", "phenylacetone (P2P)"], ["299-42-3", "ephedrine"], ["90-82-4", "pseudoephedrine"], ["14838-15-4", "phenylpropanolamine"],
  ["4676-39-5", "3,4-methylenedioxyphenyl-2-propanone"], ["120-57-0", "piperonal"], ["94-59-7", "safrole"], ["120-58-1", "isosafrole"],
  ["79-24-3", "nitroethane"], ["103-82-2", "phenylacetic acid"], ["74-89-5", "methylamine"], ["75-04-7", "ethylamine"],
  ["10034-85-2", "hydriodic acid"], ["7553-56-2", "iodine"], ["7723-14-0", "red phosphorus"], ["12185-10-3", "white phosphorus"],
  ["6303-21-5", "hypophosphorous acid"], ["113-15-5", "ergotamine"], ["60-79-7", "ergonovine"], ["82-58-6", "lysergic acid"],
  ["140-29-4", "benzyl cyanide"], ["118-92-3", "anthranilic acid"], ["89-52-1", "N-acetylanthranilic acid"], ["110-89-4", "piperidine"],
  ["41661-47-6", "4-piperidone"], ["79099-07-3", "1-boc-4-piperidone"], ["39742-60-4", "N-phenethyl-4-piperidone"],
  ["23056-29-3", "4-anilinopiperidine"], ["125541-22-2", "1-boc-4-anilinopiperidine"], ["96-48-0", "gamma-butyrolactone"],
  ["4468-48-8", "alpha-phenylacetoacetonitrile"], ["16648-44-5", "methyl alpha-phenylacetoacetate"], ["552-79-4", "N-methylephedrine"],
]);

test("no product is a DEA List I chemical", () => {
  const listed = products.filter((product) => DEA_LIST_I.has(product.cas)).map((product) => `${product.catalog_number} ${product.name}`);
  assert.deepEqual(listed, []);
});
