/** The download row of the products page. With a search or a filter, the label counts the results and a press saves a file of them; with none, the buttons keep their links to the full files. */
import { onPageLoad } from "./page-lifecycle.js";
import { filterProducts } from "./product-search.js";
import { FORMATS, catalogueFile, downloadLabel, downloadName } from "./catalogue-export.js";

const IDS = { root: "catalogue-download", label: "catalogue-download-label", search: "product-search", category: "cat-filter" };
const REVOKE_AFTER_MS = 1000;

function currentQuery(els) {
  return { q: els.search.value.trim(), cat: els.category.value };
}

function isFiltered(query) {
  return Boolean(query.q || query.cat);
}

function currentResults(view) {
  return filterProducts(view.products, currentQuery(view.els));
}

function updateLabel(view) {
  const count = currentResults(view).length;
  view.els.label.textContent = downloadLabel(count, isFiltered(currentQuery(view.els)));
  view.els.root.hidden = count === 0;
}

function entryOf(product) {
  return { product, path: product.product_path };
}

/** Saves bytes under a file name through a temporary link to a blob. */
function saveFile(name, bytes, mime) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(URL.revokeObjectURL.bind(URL, url), REVOKE_AFTER_MS);
}

function downloadResults(view, event) {
  const button = event.target.closest("a[data-format]");
  if (!button || !isFiltered(currentQuery(view.els))) return;
  event.preventDefault();
  const format = button.dataset.format;
  const bytes = catalogueFile(format, view.site, currentResults(view).map(entryOf));
  saveFile(downloadName(format, true), bytes, FORMATS[format].mime);
}

function elementEntry([key, id]) {
  return [key, document.getElementById(id)];
}

/** Guards against double-binding when astro:page-load fires twice for the same DOM. */
function claim(root) {
  if (root.dataset.downloadBound === "true") return false;
  root.dataset.downloadBound = "true";
  return true;
}

function bind(products, site) {
  const els = Object.fromEntries(Object.entries(IDS).map(elementEntry));
  if (!Object.values(els).every(Boolean) || !claim(els.root)) return;
  const view = { products, site, els };
  els.search.addEventListener("input", updateLabel.bind(null, view));
  els.category.addEventListener("change", updateLabel.bind(null, view));
  els.root.addEventListener("click", downloadResults.bind(null, view));
  updateLabel(view);
}

/** Wires the download row on every astro:page-load. Call it after initProductSearch, so a search restored from the address is in the field. `site` needs `company.siteUrl` and `categories`. */
export function initCatalogueDownload(products, site) {
  onPageLoad(bind.bind(null, products, site));
}
