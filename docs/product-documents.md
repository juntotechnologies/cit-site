# Product documents: SDS and CoA

Each product page has a Documents block. For each document it shows **Download** when the product has the file, else **Request**. A request opens the quotation form with the product filled in and a note in the comments.

The flag `productDocuments` in `data/features.json` turns the block off.

## Add a file to a product

1. Put the PDF in `public/documents/sds/` or `public/documents/coa/`. Name it by CIT #: `A001.pdf`.
2. In `data/products.json`, add the field to that product:

   ```json
   "sds_url": "/documents/sds/A001.pdf",
   "coa_url": "/documents/coa/A001.pdf"
   ```

3. Run `npm test` and `npm run build`.

An address can also be an `https://` address, for example a file in chem-inventory. Any other address fails the build.

## Rules the checks enforce

| Rule | Where |
|---|---|
| An address is a `/documents/` path or an `https://` address. | `src/types/product.ts` (build) and `tests/product-data.test.mjs` |
| A `/documents/` path has its file in `public/`. | `tests/product-data.test.mjs` |

## Notes

- One CoA per product: the typical or the latest lot. A lot-level CoA can come from chem-inventory later.
- An SDS must be the current version for the product as sold. Replace the file in place when it changes; the address stays the same.
- `src/lib/product-documents.js` holds the document types and the labels. `src/lib/rfq-link.js` builds the request address.
