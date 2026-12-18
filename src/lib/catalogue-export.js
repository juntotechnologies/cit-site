/** The catalogue download formats: where each file lives, its name and the label above the buttons. */
const BASE_NAME = "chem-is-try-catalogue";

export const FORMATS = {
  csv: { label: "CSV", mime: "text/csv;charset=utf-8" },
  xlsx: { label: "Excel", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
};

export const FORMAT_KEYS = Object.keys(FORMATS);

/** The file name; a download of search results says so. */
export function downloadName(format, filtered) {
  return `${BASE_NAME}${filtered ? "-filtered" : ""}.${format}`;
}

/** The address of the full catalogue file, built at build time. */
export function downloadPath(format) {
  return `/downloads/${downloadName(format, false)}`;
}

function resultsLabel(count) {
  return count === 1 ? "Download this 1 result:" : `Download these ${count.toLocaleString("en-US")} results:`;
}

/** The text above the buttons: all products, or the results of the current search. */
export function downloadLabel(count, filtered) {
  return filtered ? resultsLabel(count) : `Download all ${count.toLocaleString("en-US")} products:`;
}
