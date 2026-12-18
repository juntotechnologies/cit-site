# PR 22: SMILES for Each Product, Checked and Ready for Marketplaces

Status: done (merged on 2026-12-18, commit `be7604d`, on Shaun's go-ahead; the Netlify preview was not walked by the agent)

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

- [x] Add the optional fields `smiles`, `inchikey` and `pubchem_cid` to the product schema. The InChIKey must have the standard form.
- [x] The product page shows SMILES and InChIKey rows when present, and a PubChem link. Long SMILES wrap inside the table.

### Tier 2 - Downloads

- [x] Test first: the catalogue table adds SMILES and InChIKey columns. Tests: `tests/catalogue-table.test.mjs`.

### Tier 3 - Enrichment script (Python, RDKit)

- [x] Test first: `parse_formula` reads our notations into element counts: dots and middle dots, spaces, leading multipliers (`2HCl`), groups in brackets, and common case typos (`HCL`, `SIH`). A variable hydrate (`xH2O`) is flagged, not guessed. Tests: `tests/python/test_smiles.py`.
- [x] Test first: `judge` accepts a candidate only when the RDKit formula equals ours; picks the matching candidate when PubChem gives several; reports `no_cas`, `no_formula`, `not_found`, `unparsed_formula` or `formula_mismatch` otherwise.
- [x] `scripts/smiles.py fetch`: look up each CAS on PubChem (registry-number cross-reference, then name), at most 4 requests a second, with a local cache. Write accepted SMILES (RDKit canonical), InChIKey and CID into `data/products.json`, and every other product into `docs/vendor-reviews/smiles-review.csv` with the reason.
- [x] `scripts/smiles.py sdf`: write an SDF (2D coordinates; CIT #, name, CAS, formula, MW, URL as fields) for the marketplace upload.
- [x] CI runs the Python tests.

### Tier 4 - Data

- [x] Run the fetch. Record the counts: accepted, each review reason (see Results).
- [x] Spot-check 20 accepted products against their structure images: 20 of 20 match (C020, B027, N032, F009, D049, C085, C037, H018, M105, H022, C022, H005, D005, F019, C113, C035, C099, P032, B022, D039). H005 is drawn as its pyridone tautomer; salts are drawn as ions.
- [x] Added rule, found by the data: a structure that two or more products got goes to review (`shared_structure`). V003 Vanillin and Z004 carry the CAS number and formula of V001 Vanillylamine HCl, so they passed the formula check with the wrong structure.
- [x] Fix, found by the data: a long formula made the product table scroll sideways on a phone (A110, already on main). Table cells now wrap; `/products/1668-00-4/` is in `check:layout`.
- [x] Run `npm run lint`, `npm test`, `npm run build`, `npm run check:dist`, `npm run check:layout`.

## Results

Run on 2026-12-18 against PubChem.

| Status | Products | Meaning |
|---|---|---|
| accepted | 858 | SMILES, InChIKey and CID added |
| formula_mismatch | 98 | PubChem's structure for the CAS has another formula. Often our data is wrong: B064 to B080 (17 products) all carry one zinc formula; A020 has `C1` for `Cl`; D140's CAS points to another compound |
| shared_structure | 47 | Two or more products got one structure: duplicates (A010 and F021), grades (P050, P067, P072) or copied CAS and formula (V003, Z004) |
| no_formula | 25 | We have no formula to check against |
| not_found | 18 | PubChem has no compound for the CAS |
| unparsed_formula | 9 | Polymers (`(C6H9NO)n`) or typos (`C5H12Cl3Nl`) |
| no_cas | 8 | No CAS number |
| variable_hydrate | 3 | `xH2O` |

All 208 are in `docs/vendor-reviews/smiles-review.csv` with PubChem's first candidate. The SDF from the built CSV has 858 records, and RDKit reads all 858 back.

## Smoke Tests

The agent ran the checked items on 2026-12-18. Shaun did not run them.

- [x] Open a product page with a SMILES. The SMILES and InChIKey rows show, and the PubChem link names the CID (built site, Chromium, 390 px, no sideways scroll).
- [x] Download the CSV and the Excel file. Both have the SMILES and InChIKey columns.
- [x] Open the SDF in a structure reader. RDKit reads 858 of 858 records, each named by CIT #.
- [x] Open `docs/vendor-reviews/smiles-review.csv`. Each row names a reason a chemist can act on.
- [ ] A chemist works through the review list, fixes `data/products.json`, and runs `uv run scripts/smiles.py fetch` again.
- [ ] Walk the Netlify deploy preview (the agent's network does not allow the preview host).

## Product Decisions

- Source: PubChem, by CAS. Check: RDKit formula from the SMILES must equal our formula. MW is shown in the review list, not used to accept.
- Salts and hydrates: our formula counts the whole salt, so the SMILES must hold the counter-ion too. A variable hydrate (`xH2O`) goes to review.
- SMILES is stored in RDKit canonical form, so the same structure always reads the same.
- The SDF is made by a script for the marketplace upload, not published on the site: the site build has no RDKit.
- A structure two products share goes to review, even when the formula matches: only a person can tell a duplicate from a copied CAS.
- How to make the files and what each marketplace asks for: `docs/marketplaces.md`.
- The marketplace accounts and the upload itself are Shaun's: they need a supplier account and agreement on each site, and prices or pack sizes.

## Non-Goals

- No change to names, formulas or weights in the catalogue. Errors found go to the review list.
- No structure search on the site.

## Related Docs

- [PR 19: Download the Catalogue as CSV or Excel](./19-catalogue-download.md)
