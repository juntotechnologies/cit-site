import rawProducts from "../../../data/products.json";
import features from "../../../data/features.json";
import { SITE } from "../../config/site";
import { productEntries } from "../../lib/catalogue.js";
import { FORMAT_KEYS, FORMATS, catalogueFile, downloadName } from "../../lib/catalogue-export.js";

type Format = keyof typeof FORMATS;

/** One full catalogue file per format, or none when the feature flag is off. */
export function getStaticPaths() {
  if (!features.catalogueDownload) return [];
  return FORMAT_KEYS.map((format) => ({ params: { file: downloadName(format, false) }, props: { format } }));
}

export function GET({ props }: { props: { format: Format } }) {
  const body = catalogueFile(props.format, SITE, productEntries(rawProducts));
  return new Response(body, { headers: { "Content-Type": FORMATS[props.format].mime } });
}
