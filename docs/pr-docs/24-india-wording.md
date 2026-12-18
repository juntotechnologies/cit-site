# PR 24: Say Where We Manufacture Without Claiming a Running India Plant

Status: in-scope work complete

Branch: `bugfix/india-wording`

## Goal

The Custom Manufacturing card said "We manufacture advanced organic intermediates at our US and India facilities". The India site is idle and can restart on demand, and the company makes products in India today through other means. The line now says "in the USA and India", which stays vague and true.

## Context

Follows PR 23, which removed the cGMP claims. The other India lines (`src/data/services.ts` operations text, the About image "India operations") stay: they are vague enough.

## Implementation Checklist

### Tier 1 - Wording

- [x] Test first: `tests/claims.test.mjs` fails while the services say "at our US and India facilities".
- [x] `src/data/services.ts`: "We manufacture advanced organic intermediates in the USA and India with rigorous quality control."

## Smoke Tests

- [ ] Open Services -> the Custom Manufacturing card says "in the USA and India".

## Product Decisions

- Keep India on the site, and keep it vague. Do not name partners.

## Scope

- One line in the Custom Manufacturing card.

## Non-Goals

- Other India lines, which are already vague.

## Related Docs

- [PR 23: Remove the cGMP Claims From the Public Site](./archive/23-cgmp-claims.md)
