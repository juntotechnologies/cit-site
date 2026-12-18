# PR 25: December 2026 Product List

Status: in-scope work complete (3 items held back, see Scope)

Branch: `feature/product-list-dec2026`

## Goal

Bring the website catalogue in line with the office's December 2026 product list (`CURRENT PRODUCT LIST - APPENDIX A001-A.xls`, from Ushma on 2026-12-18). Add the new products, remove the withdrawn ones, renumber two, and fix wrong CAS numbers. Each disputed fact is checked against PubChem rather than taken from either the list or the old site. No page address that works today may break.

## Context

- The list has 1,130 products; the site had 1,066.
- Ushma and Kartik answered part of the questions by email on 2026-12-18. The rest were settled against PubChem (see Product Decisions).
- A product page lives at `/products/<CAS>/` when only one product has that CAS, and at `/products/<catalog number>/` otherwise (`src/lib/product-url.js`). So adding a product that shares a CAS, or fixing a wrong CAS, moves a page.

## Implementation Checklist

### Tier 1 - Guards (tests first)

- [x] A test fails if any product has a DEA List I CAS number (Phenyl acetone is on the list).
- [x] `data/moved-paths.json` maps an old page address to the catalogue number that now owns it. `scripts/generate_redirects.mjs` writes a 301 for each one. Tests: each entry names a real product, and no entry hides a live page.

### Tier 2 - Data

- [x] Remove B093 (moved to RB012) and B094 (withdrawn).
- [x] T081 becomes Triethylamine (121-44-8). Tetrapropylammonium bromide 50% solution moves to T085 with its old web address and image.
- [x] Add Hydroquinone, HPLC as H060.
- [x] Add the new products from the list, less the ones held back (see Scope): 62 added, so the catalogue goes from 1,066 to 1,127.
- [x] Fix the CAS numbers PubChem confirms (B064–B080, B105, D012, D140, E018, M018, M091, M112, P019, P066, P078, V001, V003, X001), with formula and weight where the old ones were copied from another product.
- [x] Take the list's names where the words differ (74), with typos fixed. Spacing-only and case-only differences keep the site name. H050 keeps "(USP)" to tell it from H060.
- [x] Draw structure images for new single compounds, and redraw E018 and B066, whose images showed another compound.
- [x] Re-run `scripts/smiles.py` for structure codes: 910 accepted (was 858), 77 formula mismatches (was 98).
- [x] `data/moved-paths.json` covers the 9 CAS addresses that moved. Catalogue-number addresses are already redirected. B094's address now returns not found, on purpose.

## Smoke Tests

- [ ] Open `/products/121-44-8/` -> Triethylamine, CIT # T081.
- [ ] Search "tetrapropylammonium" -> one product, CIT # T085, with its structure image.
- [ ] Open `/products/1310-58-3/` -> redirects to Potassium hydroxide (RP010).
- [ ] Search "phenyl acetone" -> no result.
- [ ] Download the catalogue as Excel -> the new products are in it.

## Product Decisions

- Keep A041 and B034 (Kartik: supplied to Sigma). Keep F036 Fluorescamine and F037 Fluoroacetamide (Kartik).
- 3-Fluoroanisole and 4-Fluoroanisole already are F040 and F041. The list's F036 and F037 entries for them were repeats.
- Keep H055–H057 as they are (Ushma). The list's H058 repeated H057.
- T085 for Tetrapropylammonium bromide: T082 is Triamcinolone acetonide, and T085 is the next free number. H060 for Hydroquinone, HPLC, for the same reason.
- D035, P021 and T062 have the CAS of D075, C075 and T008, and PubChem names the same compound, so they are repeats. D075 takes the correct name from D035.
- S020, M101, RS015 and D134: the site's CAS is right and the list's is a typo. M112: 595-33-5 (Ushma; PubChem agrees).
- G006 keeps its CAS. Both numbers are in use for glyceryl stearate.
- B066's name and CAS agree with each other and with PubChem, and its old image showed a different compound, so the image is redrawn.

## Scope

- Held back: RP012 Phenyl acetone (DEA List I; Dr Porwal to decide), B107 (empty), C117 Candesartan methyl ester (the list's CAS 13481-44-0 fails the check digit; PubChem gives 139481-69-9 for this name, but 139481-44-0, one digit away, is a different compound).

- Found, not changed: three pairs in the office list are the same chemical under two numbers: B065 and T034, B069 and B058, B073 and B025. Fixing their CAS numbers shows it. Both numbers stay until the office says which to keep.

## Non-Goals

- Pack sizes, prices or stock.
- The structure image of P078, which shows on black; it predates this PR.

## Related Docs

- [PR 22: SMILES for Each Product](./archive/22-smiles.md)
