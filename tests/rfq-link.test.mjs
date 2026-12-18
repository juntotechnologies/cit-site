/** Tests for the address of the quotation form for a product. */
import assert from "node:assert/strict";
import test from "node:test";
import { productRfqHref } from "../src/lib/rfq-link.js";

const product = { name: "ACETONE & CO", catalog_number: "A001", cas: "67-64-1" };

test("the address names the product, its CIT # and its CAS number, as before", () => {
  assert.equal(productRfqHref(product), "/rfq/?product=ACETONE%20%26%20CO&cat=A001&cas=67-64-1");
});

test("a missing fact gives an empty value", () => {
  assert.equal(productRfqHref({ name: "X" }), "/rfq/?product=X&cat=&cas=");
});

test("a note is added at the end", () => {
  assert.equal(productRfqHref(product, "Please send the SDS."), "/rfq/?product=ACETONE%20%26%20CO&cat=A001&cas=67-64-1&note=Please%20send%20the%20SDS.");
});
