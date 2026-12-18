# PR planned: SMILES for Each Product, Checked and Ready for Marketplaces

Status: planned

Branch: `feature/smiles`

## Goal

Each product gets a SMILES string and an InChIKey, taken from PubChem by CAS number and checked against our own formula with RDKit. Only checked structures go into the catalogue. The product page, the CSV and the Excel download show them, and a script writes an SDF file for chemical marketplaces (eMolecules, MolPort, Chemspace). Products that fail the check go to a review list for a chemist.

## Context

- Shaun, 2026-12-18: add SMILES to the site and the product list, good enough for the marketplaces. Professional on the back end too.
- `data/products.json` holds 1,066 products: 1,058 with a CAS number, about 1,044 with a formula. 97 formulas use salt, hydrate or condensed notation (`C13H13N.ClH`, `C7H5NO5 xH2O`, `(CH3)2C(CN)N=NC(CH3)2CN`) and some have typos (`HCL`).
- A wrong structure on a marketplace is worse than none. So a structure is accepted only when the formula RDKit computes from the PubChem SMILES equals our formula, element by element.
- This changes product data: merge only with Shaun's yes (AGENTS.md).

## Implementation Checklist

Ordered UI first, then wiring, then the data work.

### Tier 1 - UI and schema

- [ ] Add the optional fields `smiles`, `inchikey` and `pubchem_cid` to the product schema. The InChIKey must have the standard form.
- [ ] The product page shows SMILES and InChIKey rows when present, and a PubChem link. Long SMILES wrap inside the table.

### Tier 2 - Downloads

- [ ] Test first: the catalogue table adds SMILES and InChIKey columns. Tests: `tests/catalogue-table.test.mjs`.

### Tier 3 - Enrichment script (Python, RDKit)

- [ ] Test first: `parse_formula` reads our notations into element counts: dots and middle dots, spaces, leading multipliers (`2HCl`), groups in brackets, and common case typos (`HCL`, `SIH`). A variable hydrate (`xH2O`) is flagged, not guessed. Tests: `tests/python/test_smiles.py`.
- [ ] Test first: `judge` accepts a candidate only when the RDKit formula equals ours; picks the matching candidate when PubChem gives several; reports `no_cas`, `no_formula`, `not_found`, `unparsed_formula` or `formula_mismatch` otherwise.
- [ ] `scripts/smiles.py fetch`: look up each CAS on PubChem (registry-number cross-reference, then name), at most 4 requests a second, with a local cache. Write accepted SMILES (RDKit canonical), InChIKey and CID into `data/products.json`, and every other product into `docs/vendor-reviews/smiles-review.csv` with the reason.
- [ ] `scripts/smiles.py sdf`: write an SDF (2D coordinates; CIT #, name, CAS, formula, MW, URL as fields) for the marketplace upload.
- [ ] CI runs the Python tests.

### Tier 4 - Data

- [ ] Run the fetch. Record the counts: accepted, each review reason.
- [ ] Spot-check 20 accepted products against their structure images.
- [ ] Run `npm run lint`, `npm test`, `npm run build`, `npm run check:dist`, `npm run check:layout`.

## Smoke Tests

- [ ] Open a product page with a SMILES. The SMILES and InChIKey rows show, and the PubChem link opens the same compound.
- [ ] Download the CSV and the Excel file. Both have the SMILES and InChIKey columns.
- [ ] Open the SDF in a structure viewer. The structures draw, and the CIT # shows for each.
- [ ] Open `docs/vendor-reviews/smiles-review.csv`. Each row names a reason a chemist can act on.

## Product Decisions

- Source: PubChem, by CAS. Check: RDKit formula from the SMILES must equal our formula. MW is shown in the review list, not used to accept.
- Salts and hydrates: our formula counts the whole salt, so the SMILES must hold the counter-ion too. A variable hydrate (`xH2O`) goes to review.
- SMILES is stored in RDKit canonical form, so the same structure always reads the same.
- The SDF is made by a script for the marketplace upload, not published on the site: the site build has no RDKit.
- The marketplace accounts and the upload itself are Shaun's: they need a supplier account and agreement on each site, and prices or pack sizes.

## Non-Goals

- No change to names, formulas or weights in the catalogue. Errors found go to the review list.
- No structure search on the site.

## Related Docs

- [PR 19: Download the Catalogue as CSV or Excel](./archive/19-catalogue-download.md)
