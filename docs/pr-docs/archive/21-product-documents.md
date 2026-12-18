# PR 21: SDS and CoA on Each Product Page

Status: done (merged on 2026-12-18, commit `076bb15`, on Shaun's go-ahead; the Netlify preview was not walked by the agent)

Branch: `feature/product-documents`

## Goal

Each product page gets a Documents block with the Safety Data Sheet (SDS) and the Certificate of Analysis (CoA). When a product has the file, the buyer downloads it. When it does not, the buyer presses Request, and the quotation form opens with the product and the request filled in. This PR builds the scaffolding only: no SDS or CoA files are added yet.

## Context

- Shaun, 2026-12-18: buyers ask for the SDS and the CoA before an RFQ. The files will come later from chem-inventory (the CIT tenant on the prod app).
- `src/types/product.ts` validates each product at build time. The product page builds its RFQ link inline. `src/lib/rfq-prefill.js` fills the RFQ form from `?product=`, `?cat=` and `?cas=`.

## Implementation Checklist

Ordered UI first, then wiring, then data rules.

### Tier 1 - UI

- [x] Add the flag `productDocuments` in `data/features.json`.
- [x] Add a Documents block to the product page: one button per document. Download when the file exists, Request when it does not. Equal-width outline buttons, 44 px high or more.

### Tier 2 - Wiring

- [x] Test first: `productRfqHref(product, note)` builds the RFQ address from the name, catalogue number and CAS number, plus an optional note. The product page's Request a Quote button uses it, with the same address as before. Tests: `tests/rfq-link.test.mjs`.
- [x] Test first: `productDocuments(product)` lists the SDS and the CoA in that order, each with its label, its address and whether the file exists. A missing file gives a Request address with a note that names the document. Tests: `tests/product-documents.test.mjs`.
- [x] Test first: the RFQ form puts `?note=` into the comments field. Tests: `tests/forms.test.mjs`.

### Tier 3 - Data rules

- [x] Add the optional fields `sds_url` and `coa_url` to the product schema. Each is a site path (`/documents/...`) or an `https://` address. Tests: `tests/product-documents.test.mjs`.
- [x] Test: each site path in `data/products.json` points to a file under `public/`. Tests: `tests/product-data.test.mjs`.
- [x] Write `docs/product-documents.md`: where the files go, how to name them, and how to add them to a product.
- [x] Run `npm run lint`, `npm test`, `npm run build`, `npm run check:dist`, `npm run check:layout`.

## Smoke Tests

The agent ran these with Playwright in Chromium on the built site (`astro preview`) on 2026-12-18. Shaun did not run them.

- [x] Open a product page. The Documents block shows Request SDS and Request CoA.
- [x] Press Request SDS. The RFQ form opens with the product name, CIT # and CAS filled in, and the comments ask for the SDS.
- [x] Give one product a test `sds_url` locally. Its page shows Download SDS, and the link opens the file (HTTP 200). A missing file fails `npm test`; a `javascript:` address fails the build. The test data was then removed.
- [x] At 390 px, the buttons stack and are easy to tap (49 px high; `check:layout` passes).
- [ ] Walk the Netlify deploy preview (the agent's network does not allow the preview host).

## Verification

| Check | Result |
|---|---|
| `npm run lint` | pass |
| `npm test` | 196 pass |
| `npm run build` | 1081 pages |
| `npm run check:dist` | pass |
| `npm run check:layout` | pass, 11 pages at 5 widths |


## Product Decisions

- One SDS and one CoA per product for now. A CoA belongs to a lot, so this is the typical or latest CoA. Lot-level CoAs can come with chem-inventory.
- Files live under `public/documents/sds/` and `public/documents/coa/`, named by CIT #, or at an `https://` address (for example chem-inventory).
- With no file, the button still helps: it turns into a request through the existing RFQ form. No new form or backend.

## Non-Goals

- No SDS or CoA files.
- No link to chem-inventory yet.

## Related Docs

- [PR 19: Download the Catalogue as CSV or Excel](./19-catalogue-download.md)
