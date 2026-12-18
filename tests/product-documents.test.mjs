/** Tests for the SDS and CoA of a product: the list the page shows and the rule for document addresses. */
import assert from "node:assert/strict";
import test from "node:test";
import { DOCUMENT_TYPES, isDocumentHref, isLocalDocument, productDocuments } from "../src/lib/product-documents.js";

const product = { name: "ACETONE", catalog_number: "A001", cas: "67-64-1" };

test("the documents are the SDS, then the CoA, each with its product field", () => {
  assert.deepEqual(DOCUMENT_TYPES.map((type) => [type.key, type.field]), [["sds", "sds_url"], ["coa", "coa_url"]]);
});

test("a product with no files lists two requests through the RFQ form", () => {
  const [sds, coa] = productDocuments(product);
  assert.equal(sds.available, false);
  assert.equal(sds.action, "Request SDS");
  assert.equal(sds.href, "/rfq/?product=ACETONE&cat=A001&cas=67-64-1&note=Please%20send%20the%20Safety%20Data%20Sheet%20(SDS)%20for%20this%20product.");
  assert.equal(coa.action, "Request CoA");
  assert.match(coa.href, /note=Please%20send%20the%20Certificate%20of%20Analysis%20\(CoA\)/);
});

test("a product with a file lists a download", () => {
  const [sds, coa] = productDocuments({ ...product, sds_url: "/documents/sds/A001.pdf" });
  assert.deepEqual(sds, { key: "sds", label: "Safety Data Sheet (SDS)", action: "Download SDS", href: "/documents/sds/A001.pdf", available: true });
  assert.equal(coa.available, false);
});

test("a document address is a site path under /documents/ or an https address", () => {
  assert.equal(isDocumentHref("/documents/sds/A001.pdf"), true);
  assert.equal(isDocumentHref("https://app.example.com/coa/1.pdf"), true);
  assert.equal(isDocumentHref("http://insecure.example.com/a.pdf"), false);
  assert.equal(isDocumentHref("javascript:alert(1)"), false);
  assert.equal(isDocumentHref("/images/A001.png"), false);
  assert.equal(isDocumentHref("documents/sds/A001.pdf"), false);
});

test("a site path is local; an https address is not", () => {
  assert.equal(isLocalDocument("/documents/sds/A001.pdf"), true);
  assert.equal(isLocalDocument("https://app.example.com/coa/1.pdf"), false);
});
