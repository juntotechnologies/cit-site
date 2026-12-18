# PR 19: Download the Catalogue as CSV or Excel

Status: done (merged on 2026-12-18, commit `7cf9999`, on Shaun's go-ahead; the Netlify preview was not walked by the agent)

Branch: `feature/catalogue-download`

## Goal

A buyer downloads the product catalogue from the products page, as CSV or as Excel. With no search, the download holds every product. With a search or a category filter, it holds only the results on screen. The download is open: no form and no email.

## Context

- Shaun, 2026-12-18: buyers must be able to download the catalogue list from the catalogue page.
- Data: `data/products.json` holds 1,066 products. 331 names contain a comma. 78 rows hold a character outside ASCII. 76 CAS numbers look like dates (`56-05-3`), and Excel turns such a value into a date when it opens a CSV.
- The site is static (`output: "static"`). `src/pages/llms-full.txt.ts` already builds a text file from the products at build time. The new files use the same pattern.
- `src/lib/product-search.js` exports `filterProducts`. The download reads the same search field and category filter and calls that function, so the search code does not change.

## Implementation Checklist

Ordered UI first, then wiring, then the file writers (per AGENTS.md). Each item pairs a behavior with its test, written first.

### Tier 1 - UI (inert)

- [x] Add one flag, `catalogueDownload`, in `data/features.json`. The products page and the download files read it.
- [x] Add `src/components/CatalogueDownload.astro`: a label ("Download all 1,066 products:") and two outline buttons, CSV and Excel, under the search bar. Each button is 44 px high or more. On a phone the buttons share the row at equal width.
- [x] The `<noscript>` note links to the CSV file.

### Tier 2 - Rows and static files

- [x] Test first: `catalogueRows` gives a header and one row per product: CIT #, name, CAS, formula, molecular weight, category label, full product page address. A missing fact is an empty cell. A molecular weight is a number only when the number keeps the exact text. Tests: `tests/catalogue-table.test.mjs`.
- [x] Test first: `toCsv` quotes a cell that holds a comma, a quote or a line break, doubles each quote, ends lines with CRLF, starts with a UTF-8 byte order mark, and puts `'` before a cell that starts with `=`, `+`, `-` or `@`. Tests: `tests/csv.test.mjs`.
- [x] Add `/downloads/chem-is-try-catalogue.csv`, built from all products. No file when the flag is off.

### Tier 3 - Excel file

- [x] Test first: `crc32` and `zipStore` write a valid ZIP (stored, no compression) that a reader can list and read back. Tests: `tests/zip.test.mjs`.
- [x] Test first: `toXlsx` writes the parts of a workbook. Each text cell is an inline string, so a CAS number stays text. Each number cell is a number. The header row is bold and frozen. XML special characters are escaped. Tests: `tests/xlsx.test.mjs`.
- [x] Add `/downloads/chem-is-try-catalogue.xlsx`, built from all products. Open it in LibreOffice: the CAS column shows `56-05-3`, not a date.

### Tier 4 - Filtered download in the browser

- [x] Test first: with no search and no filter, the label states all products and each button keeps its link to the static file. With a search, the label states the result count, and a press builds the file in the browser from the results. With no results, the download row hides. Tests: `tests/catalogue-download.test.mjs`.
- [x] Wire `src/lib/catalogue-download.js` on the products page. It reads the search field and the category filter and calls `filterProducts`. It does not change `src/lib/product-search.js`.
- [x] Run `npm run lint`, `npm test`, `npm run build`, `npm run check:dist`, `npm run check:layout`.

## Smoke Tests

The agent ran the checked items with Playwright in Chromium against `astro dev` on 2026-12-18, and read the files back with openpyxl and LibreOffice. Shaun did not run them.

- [x] Open `/products/` with no search. Press CSV. The file holds 1,066 rows. Names with commas stay in one cell (read back in LibreOffice).
- [x] Press Excel. The file opens. The CAS column shows `56-05-3` as text, not a date. The header row is bold and stays in view.
- [x] Search `chloride`. The label states the result count (69). Press CSV and Excel. Each file holds only those 69 results.
- [x] Pick the Inorganic category. The download holds 18 rows.
- [x] Search `zzzz`. The download row hides.
- [x] At 390 px, the buttons are easy to tap and the row does not scroll sideways (`check:layout`, 44 px rule).
- [ ] Walk the Netlify deploy preview: press both buttons, with and without a search.
- [ ] Open both files in real Excel on a Mac or a PC.

## Verification

Run on the head commit. Node 22 in the agent container.

| Check | Method | Result |
|---|---|---|
| `npm run lint` | ESLint over the repo | pass |
| `npm test` | `node --test` | 186 pass |
| `npm run build` | Astro build | 1081 pages, plus `/downloads/chem-is-try-catalogue.csv` (125 KB) and `.xlsx` (592 KB) |
| `npm run check:dist` | Reads `dist/` | pass; the download files are not in the sitemap |
| `npm run check:layout` | Chromium, 11 pages, 5 widths | pass (run with the container's Chromium, because the pinned Playwright had no browser here) |
| Excel file | `unzip -t`, openpyxl with warnings as errors, LibreOffice convert | pass; 1,067 rows, CAS all text |
| GitHub CI, Test and build | `pull_request` run on the PR | pass |
| Netlify deploy preview | Deploy | built; not walked: this agent's network does not allow the preview host |

## Product Decisions

- Two formats. CSV opens everywhere. Excel keeps CAS numbers as text, which a CSV cannot do.
- The download is open: no email form. The same data is already public in `/llms-full.txt`, so a form would add friction and stop no scraper.
- With no filter, the button links to a file built at build time. This works with no script, and an agent can fetch it. With a filter, the browser builds the file from the same code.
- The Excel file is written by a small writer in this repo (stored ZIP, inline strings), not by a library. The build and the browser share it, and nothing new ships to the browser from npm.
- Columns: CIT #, name, CAS, formula, molecular weight, category, product page. The old WordPress address, the image file and the tags stay out.
- The Category column holds the main category only. A filter on a tag (for example Bulk) can give rows whose Category says Organic, as the cards do today.
- The Excel file is stored, not compressed (592 KB for the full catalogue). Compression in the browser needs `deflate-raw`, which Node 20 in CI does not have. Revisit if the size matters.

## Scope

- Full and filtered download, CSV and Excel, from the products page.

## Non-Goals

- No PDF catalogue. Shaun: later, in its own PR.
- No change to `data/products.json`.
- No Google Analytics event for the download.

## Related Docs

- [PR 17: Larger Structure Images on Product Cards](./17-larger-structure-images.md)
