# Nutrition and allergen presentation update (December 28, 2026)

This release changes shared presentation and exposes existing calculation inputs; it does not change any individual recipe, ingredient quantities, creator-reported values, or numerical benchmark thresholds.

- The Recipe tab starts with Ingredients. A compact, keyboard- and touch-accessible Allergens disclosure keeps current Contains/Possible warnings and cross-contact uncertainty visible. Additional evidence opens on demand. Print always includes the complete warning and evidence, regardless of disclosure state.
- The Nutrition tab keeps the classic Nutrition Facts layout, with a responsive table and collapsible ingredient list.
- “How this was calculated” displays source links, matched ingredients, actual counted amounts, source basis, multipliers, retention factors (where explicitly supplied), portion divisor, contributions and exclusions. Legacy saved values with missing operands are identified, not reconstructed.
- Every recipe displays “Where the calories come from.” Shares are calculated only from included component energies, grouped by ingredient line. The subtotal is explicitly labeled if coverage is incomplete or the component sum does not reconcile to the independent estimate. Creator-reported calories are separate, never used as the independent denominator.
- The shared calculator remains an estimate, not a laboratory analysis or a claim that free-text ingredient recognition is always within 5%. Unknown amounts and nutrients remain unknown.

## Local verification

- 55 nutrition regression tests, including four tests covering actual quantity/label-basis/retention operands and calorie-source aggregation.
- 11 static allergen and voice tests; all 38 recipe labels, seven creator pages, and 65 built page policy-link checks.
- Five responsive nutrition viewport checks (320, 390, 430, 768 and 1280 CSS pixels), with touch and keyboard interactions, plus four representative calorie-source paths.
- All 38 allergen disclosures, 152 responsive checks and 16 tagged PDFs, including standard and large print with each disclosure state.
- End-to-end import/render/export: 38 published recipes and eight synthetic imports, 48 tagged US Letter PDFs, 131 pages, no overlapping or clipped text spans.
- Full print suite: 91 tagged PDFs, 192 pages, zero missing content, clipping, overlap or font-size errors. Nine short final pages remain, including large-print layouts; content was kept rather than reducing accessibility or omitting safety details.
- Astro typecheck: 0 errors, 0 warnings (8 existing-style hints). Mobile voice controls passed.
- New permanent browser and static tests are included in GitHub Actions.

The production recipe data and original creator macros are unchanged. Independent ingredient estimates and incomplete subtotals are still labeled separately.
