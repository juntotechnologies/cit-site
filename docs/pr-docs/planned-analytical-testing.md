# PR planned: Analytical Testing Service Page

Status: planned

Branch: `feature/analytical-testing`

## Goal

Add an Analytical Testing service to the site. Any customer can send samples for HPLC or GC testing: purity, assay, impurity profiles, method work and overflow capacity for their own lab. The page states clearly that the work is non-GMP.

## Context

- Shaun, 2026-12-18: sell non-GMP analytical testing to anyone, on HPLC and GC. Shaun takes over the analytical side. A client meeting showed demand for overflow HPLC and GC capacity.
- Services live in `src/data/services.ts`. Each has a `published` flag, which is the feature flag here: set it to `false` to take the page off the site, the menu and the services list.
- The lab is not cGMP. The page must not suggest GMP release testing.

## Implementation Checklist

Ordered least to most consequential.

### Tier 1 - Content

- [ ] Add the `analytical-testing` service to `src/data/services.ts`, `published: true`: what we test, methods, overflow capacity, how to start. Claim HPLC and GC only.
- [ ] The page links to the Request for Quotation form through the existing link phrase.

### Tier 2 - Checks

- [ ] `npm run lint`, `npm test`, `npm run build`, `npm run check:dist`, `npm run check:layout`.
- [ ] Look at the page at 390 and 1440 px.

## Smoke Tests

- [ ] Open Services. The Analytical Testing card shows, with a Learn more link.
- [ ] Open the Services menu. Analytical Testing is in the list.
- [ ] Open the page. It says HPLC and GC, says non-GMP, and the Request for Quotation link opens the RFQ form.
- [ ] At 390 px, nothing scrolls sideways.

## Product Decisions

- Non-GMP is stated on the card and on the page, so no buyer expects GMP release data.
- No endotoxin testing on the page. It is offered by email for now, until there is demand and a setup.
- No ISO 9001 claim until the certificate exists.
- No turnaround or price numbers on the page. The quote gives them.

## Non-Goals

- No change to the RFQ form.
- No change to the cGMP wording elsewhere on the site. That is its own PR.

## Related Docs

- [PR 19: Download the Catalogue as CSV or Excel](./archive/19-catalogue-download.md)
