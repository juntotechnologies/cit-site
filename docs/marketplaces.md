# Chemical marketplaces: files and upload

The catalogue is ready for marketplaces when each product has a checked structure (see `scripts/smiles.py`). This page says how to make the files and what each site asks for.

## Make the files

```bash
npm run build
uv run scripts/smiles.py sdf dist/downloads/chem-is-try-catalogue.csv chem-is-try-catalogue.sdf
```

| File | Holds | Use |
|---|---|---|
| `dist/downloads/chem-is-try-catalogue.csv` (also on the site) | Every product: CIT #, name, CAS, formula, MW, category, page address, SMILES, InChIKey | Sites that take a table with SMILES |
| `dist/downloads/chem-is-try-catalogue.xlsx` (also on the site) | The same, as Excel, CAS as text | MolPort (takes Excel) |
| `chem-is-try-catalogue.sdf` (made by the script, not on the site) | Each product with a checked structure, 2D coordinates, the same fields | Sites that take SDF |

Products without a checked structure are not in the SDF. They are in `docs/vendor-reviews/smiles-review.csv` with the reason. A chemist fixes the formula or the CAS in `data/products.json`, then runs `uv run scripts/smiles.py fetch` again.

## What each site asks for

Checked 2026-12-18. Confirm with each site before the first upload, because their rules change.

| Site | Formats | Notes |
|---|---|---|
| MolPort | Excel, tab-delimited text or SDF | Pack sizes and prices in EUR are required fields. No polymers. Spec: molport.com/shop/catalogue-requirements |
| Chemspace | SDF, or tab-separated text with a header line (SMILES or MOL block); may be zipped | Update modes: add new items, or delete then add. Guide: chem-space.com Catalog Preparation Guide (PDF) |
| eMolecules | Not published | Ask eMolecules supplier support for their format |
| CAS (SciFinder commercial sources) | See CAS supplier data submission | Puts the catalogue in front of SciFinder users |

## What CIT must decide before an upload

1. A supplier account and agreement on each site (Shaun).
2. Pack sizes and prices, or whether a site allows "price on request". The site files have no prices today.
3. Stock and lead time per product, if the site asks.

When those exist, add the columns to the export in `src/lib/catalogue-table.js` (one place), and the CSV, the Excel file and the SDF all get them.
