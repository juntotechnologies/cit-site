/** Tests for the download row in the browser: the label follows the search, a filtered press builds the file, no results hides the row. */
import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { initCatalogueDownload } from "../src/lib/catalogue-download.js";

const SITE = { company: { siteUrl: "https://chem-is-try.com" }, categories: [{ value: "organic", label: "Organic" }, { value: "inorganic", label: "Inorganic" }] };
const PRODUCTS = [
  { name: "Acetone", cas: "67-64-1", catalog_number: "A001", category: "organic", product_path: "/products/67-64-1/" },
  { name: "Benzene", cas: "71-43-2", catalog_number: "B001", category: "organic", product_path: "/products/71-43-2/" },
  { name: "Sodium Chloride, fine", cas: "7647-14-5", catalog_number: "S001", category: "inorganic", product_path: "/products/7647-14-5/" },
];
const MARKUP = `
  <input type="search" id="product-search" />
  <select id="cat-filter"><option value="">All</option><option value="organic">Organic</option><option value="inorganic">Inorganic</option></select>
  <div id="catalogue-download">
    <p id="catalogue-download-label">Download all 3 products:</p>
    <a href="/downloads/chem-is-try-catalogue.csv" data-format="csv">CSV</a>
    <a href="/downloads/chem-is-try-catalogue.xlsx" data-format="xlsx">Excel</a>
  </div>`;

function setup(url = "https://example.test/products/") {
  const window = new Window({ url });
  window.document.body.innerHTML = MARKUP;
  globalThis.document = window.document;
  globalThis.window = window;
  initCatalogueDownload(PRODUCTS, SITE);
  window.document.dispatchEvent(new window.Event("astro:page-load"));
  return window.document;
}

function el(document, id) {
  return document.getElementById(id);
}

function setValue(document, id, value, type) {
  el(document, id).value = value;
  el(document, id).dispatchEvent(new document.defaultView.Event(type));
}

/** Presses a button and returns what the page saved: { prevented, saved: [{ name, blob }] }. */
function press(document, format) {
  const saved = [];
  const blobs = new Map();
  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  URL.createObjectURL = (blob) => { blobs.set(`blob:${blobs.size}`, blob); return `blob:${blobs.size - 1}`; };
  URL.revokeObjectURL = () => {};
  const keep = (event) => { if (event.target.download && event.target.href.includes("blob:")) { saved.push({ name: event.target.download, blob: blobs.get(event.target.getAttribute("href")) }); event.preventDefault(); } };
  document.addEventListener("click", keep);
  const click = new document.defaultView.MouseEvent("click", { bubbles: true, cancelable: true });
  document.querySelector(`[data-format="${format}"]`).dispatchEvent(click);
  document.removeEventListener("click", keep);
  Object.assign(URL, { createObjectURL: original.create, revokeObjectURL: original.revoke });
  return { prevented: click.defaultPrevented, saved };
}

test("with no search, the label states all products and a press follows the static link", () => {
  const document = setup();
  assert.equal(el(document, "catalogue-download-label").textContent, "Download all 3 products:");
  const { prevented, saved } = press(document, "csv");
  assert.equal(prevented, false);
  assert.equal(saved.length, 0);
});

test("a search changes the label to the result count", () => {
  const document = setup();
  setValue(document, "product-search", "benz", "input");
  assert.equal(el(document, "catalogue-download-label").textContent, "Download this 1 result:");
  setValue(document, "product-search", "", "input");
  setValue(document, "cat-filter", "organic", "change");
  assert.equal(el(document, "catalogue-download-label").textContent, "Download these 2 results:");
});

test("with a search, a CSV press saves only the results under the filtered name", async () => {
  const document = setup();
  setValue(document, "cat-filter", "inorganic", "change");
  const { prevented, saved } = press(document, "csv");
  assert.equal(prevented, true);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].name, "chem-is-try-catalogue-filtered.csv");
  assert.equal(saved[0].blob.type, "text/csv;charset=utf-8");
  const lines = (await saved[0].blob.text()).trim().split("\r\n");
  assert.equal(lines.length, 2);
  assert.equal(lines[1], 'S001,"Sodium Chloride, fine",7647-14-5,,,Inorganic,https://chem-is-try.com/products/7647-14-5/,,');
});

test("with a search, an Excel press saves a workbook", async () => {
  const document = setup();
  setValue(document, "product-search", "acetone", "input");
  const { saved } = press(document, "xlsx");
  assert.equal(saved[0].name, "chem-is-try-catalogue-filtered.xlsx");
  const bytes = new Uint8Array(await saved[0].blob.arrayBuffer());
  assert.equal(new DataView(bytes.buffer).getUint32(0, true), 0x04034b50);
});

test("with no results, the download row hides, and shows again with results", () => {
  const document = setup();
  setValue(document, "product-search", "zzzz", "input");
  assert.equal(el(document, "catalogue-download").hidden, true);
  setValue(document, "product-search", "", "input");
  assert.equal(el(document, "catalogue-download").hidden, false);
});

test("a search restored from the address sets the label on load", () => {
  const window = new Window({ url: "https://example.test/products/?q=benz" });
  window.document.body.innerHTML = MARKUP;
  window.document.getElementById("product-search").value = "benz";
  globalThis.document = window.document;
  initCatalogueDownload(PRODUCTS, SITE);
  window.document.dispatchEvent(new window.Event("astro:page-load"));
  assert.equal(window.document.getElementById("catalogue-download-label").textContent, "Download this 1 result:");
});

test("a second page load on the same page does not bind twice", () => {
  const document = setup();
  document.dispatchEvent(new document.defaultView.Event("astro:page-load"));
  setValue(document, "cat-filter", "organic", "change");
  assert.equal(press(document, "csv").saved.length, 1);
});
