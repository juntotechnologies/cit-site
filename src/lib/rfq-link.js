/** The address of the quotation form for one product, with an optional note for the comments field. */
function param(key, value) {
  return `${key}=${encodeURIComponent(value ?? "")}`;
}

/** `/rfq/?product=…&cat=…&cas=…`, plus `&note=…` when a note is given. src/lib/rfq-prefill.js reads it back. */
export function productRfqHref(product, note) {
  const params = [param("product", product.name), param("cat", product.catalog_number), param("cas", product.cas)];
  if (note) params.push(param("note", note));
  return `/rfq/?${params.join("&")}`;
}
