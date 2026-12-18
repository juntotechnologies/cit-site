/** The SDS and the CoA of a product: a download when the file exists, else a request through the quotation form. */
import { productRfqHref } from "./rfq-link.js";

export const DOCUMENT_TYPES = [
  { key: "sds", field: "sds_url", label: "Safety Data Sheet (SDS)", short: "SDS" },
  { key: "coa", field: "coa_url", label: "Certificate of Analysis (CoA)", short: "CoA" },
];

const LOCAL_PREFIX = "/documents/";
const REMOTE_PREFIX = "https://";

/** A site path under /documents/ (a file in public/documents/). */
export function isLocalDocument(href) {
  return href.startsWith(LOCAL_PREFIX);
}

/** The only addresses a product may give for a document: a site path under /documents/ or an https address. */
export function isDocumentHref(href) {
  return isLocalDocument(href) || href.startsWith(REMOTE_PREFIX);
}

function documentOf(product, type) {
  const href = product[type.field];
  const base = { key: type.key, label: type.label };
  if (href) return { ...base, action: `Download ${type.short}`, href, available: true };
  return { ...base, action: `Request ${type.short}`, href: productRfqHref(product, `Please send the ${type.label} for this product.`), available: false };
}

/** The documents of a product, SDS first: [{ key, label, action, href, available }]. */
export function productDocuments(product) {
  return DOCUMENT_TYPES.map(documentOf.bind(null, product));
}
