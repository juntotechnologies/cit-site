/** The catalogue as a table: a header row, then one row per product. The CSV and the Excel writers read it, and scripts/smiles.py turns the CSV into an SDF. */
import { absoluteUrl } from "./seo.js";

export const CATALOGUE_HEADER = ["CIT #", "Name", "CAS", "Molecular formula", "Molecular weight", "Category", "Product page", "SMILES", "InChIKey"];

/** A weight is a number only when the number keeps the exact text, so "12.10" stays "12.10". */
function weightCell(text = "") {
  const number = Number(text);
  return text !== "" && String(number) === text ? number : text;
}

function hasValue(value, category) {
  return category.value === value;
}

function categoryLabel(categories, value = "") {
  return categories.find(hasValue.bind(null, value))?.label ?? value;
}

function textCell(fact) {
  return fact ?? "";
}

function productRow(site, entry) {
  const { product, path } = entry;
  const facts = [product.catalog_number, product.name, product.cas, product.molecular_formula].map(textCell);
  const structure = [product.smiles, product.inchikey].map(textCell);
  return [...facts, weightCell(product.molecular_weight), categoryLabel(site.categories, product.category), absoluteUrl(site.company, path), ...structure];
}

/** The header and one row per entry. `site` needs `company.siteUrl` and `categories`; `entries` is a list of { product, path }. */
export function catalogueRows(site, entries) {
  return [CATALOGUE_HEADER, ...entries.map(productRow.bind(null, site))];
}
