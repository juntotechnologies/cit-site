/** Tests for the redirects of product pages that moved, and for the moved-paths data file. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { movedRedirects } from "../src/lib/moved-paths.js";
import { getProductPath } from "../src/lib/product-url.js";

const products = JSON.parse(readFileSync(new URL("../data/products.json", import.meta.url), "utf8"));
const moved = JSON.parse(readFileSync(new URL("../data/moved-paths.json", import.meta.url), "utf8"));
const sample = [{ catalog_number: "A001", cas: "50-00-0" }, { catalog_number: "B002", cas: "64-17-5" }];

function samplePath(product) {
  return `/products/${product.cas}/`;
}

function sitePath(product) {
  return getProductPath(product, products);
}

test("an old address redirects to the page of the product that now owns it", () => {
  assert.deepEqual(movedRedirects({ "/products/9-99-9/": "B002" }, sample, samplePath), [["/products/9-99-9/", "/products/64-17-5/"]]);
});

test("an old address that names no product fails", () => {
  assert.throws(() => movedRedirects({ "/products/9-99-9/": "Z999" }, sample, samplePath), /no product Z999/);
});

test("an old address that is a live product page fails, so a redirect never hides a page", () => {
  assert.throws(() => movedRedirects({ "/products/50-00-0/": "B002" }, sample, samplePath), /live product page/);
});

test("every moved address in the data file is valid", () => {
  assert.ok(Object.keys(moved).length > 0);
  assert.equal(movedRedirects(moved, products, sitePath).length, Object.keys(moved).length);
});
