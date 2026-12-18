/** Redirects for product pages that moved: an old address points to the page of the product that now owns it (data/moved-paths.json). */

function hasCatalogNumber(number, product) {
  return product.catalog_number === number;
}

function redirectFor(products, pathOf, live, [from, number]) {
  const product = products.find(hasCatalogNumber.bind(null, number));
  if (!product) throw new Error(`${from}: no product ${number}`);
  if (live.has(from)) throw new Error(`${from} is a live product page`);
  return [from, pathOf(product)];
}

/** Each [old address, catalogue number] as [old address, that product's page]. Throws on an unknown product or a live page. */
export function movedRedirects(moved, products, pathOf) {
  const live = new Set(products.map(pathOf));
  return Object.entries(moved).map(redirectFor.bind(null, products, pathOf, live));
}
