# PR 23: Remove the cGMP Claims From the Public Site

Status: in-scope work complete

Branch: `bugfix/cgmp-claims`

## Goal

Remove every cGMP claim from the public pages. The Metuchen lab is not cGMP, and the India site that holds the cGMP registration has no operations. The site now names only what the company does today: custom synthesis, scale-up, custom manufacturing, contract R&D and non-GMP analytical testing.

## Context

The cGMP service page (`src/data/services.ts`, slug `cgmp`) was already `published: false`, but four lines still went out:

- `src/pages/index.astro`: the Custom Synthesis card said "cGMP manufacturing".
- `src/pages/about.astro`: the services list said "cGMP Lab and Manufacturing", and an image had the alt text "CHEM-IS-TRY cGMP facility".
- `data/pages.json`: the Services page description said "cGMP services". This text also feeds the meta description and `llms.txt`.

## Implementation Checklist

### Tier 1 - Wording

- [x] Test first: `tests/claims.test.mjs` fails when a page, component, layout or data file says cGMP or GMP (it ignores "non-GMP").
- [x] Home card: "Novel molecules, scale-up, custom manufacturing, and contract R&D."
- [x] About list: "cGMP Lab and Manufacturing" becomes "Analytical testing (HPLC and GC)", which PR 20 added.
- [x] About image alt: "CHEM-IS-TRY facility".
- [x] Services description: "...contract R&D, and analytical testing."
- [x] The built site has no "cGMP" in any file, `llms.txt` included.

## Smoke Tests

- [ ] Open the home page -> the Custom Synthesis card does not say cGMP.
- [ ] Open About -> the services list ends with "Analytical testing (HPLC and GC)".
- [ ] Open `/llms.txt` -> no cGMP.

## Product Decisions

- Remove the claim; do not reword it. FDA registration is a listing, not a certification, and the India site has no operations. Buyers who audit would find no cGMP work.
- The unpublished `cgmp` service entry stays in `src/data/services.ts` for now. It is not built into any page.

## Scope

- Remove the four public cGMP claims.

## Non-Goals

- The lines that say the company manufactures in India (`src/data/services.ts`, and the About image "India operations"). They need Shaun's decision first.
- The India site's FDA registration.

## Related Docs

- [PR 20: Analytical Testing Service Page](./archive/20-analytical-testing.md)
