# Shared nutrition calculator validation

## Scope and frozen baseline
Baseline = main commit `6462ef759722480488f9b0d1823ef3e0ad459328`. Prior reviewed recipes, nutritional data, print work and seven separately creator-reported macro records are preserved. No individual recipe JSON was edited; temporary import fixtures are isolated. No paid API calls. The benchmark reference values, selection, strict tolerances and existing frozen regression floors were not modified.

The goal is evidence-backed estimates, not an FDA-certified packaged product label or a universal 5% accuracy claim. All unquantified or unidentified inputs remain incomplete, with source, amount, reason and explicitly labeled subtotal when applicable.

## Implemented shared improvements
- Distinct exact USDA identity, verified generic synonyms, ambiguous preparation/brand, user-confirmed and source-linked candidates. 138 new reviewed synonyms, 58 exact USDA IDs and 17 source-specific portion records; fuzzy candidates are never automatically counted. The source evidence and coverage replay are in [ingredient identity](../benchmarks/ingredient-identity/README.md).
- Correct fractions/decimals/units and dimensions; no weight-volume conflation, no conflicting packages, no range/optional/to-taste guessing. Explicit semicolon/spaced-plus splits resolve atomically, and coverage counts original lines. See [parser syntax](nutrition-parser-syntax.md).
- Evidence-bound weighed, drained, retained-fat, cooked/raw weights, method-specific yield and per-nutrient true retention. No assumed universal rendered fat/evaporation or double adjustment. Measured batch and serving weights supported. See [quantity evidence](nutrition-quantity-evidence.md).
- Exact catalog of the 12 existing reviewed manufacturer product labels, with declared label serving basis, variant, source and missing nutrients. User-supplied exact label evidence overrides, but invalid evidence fails closed. No unseen production brand assumed or holdout labels injected. See [brand catalog](nutrition-brand-catalog.md).
- Offline calculator shows candidates and source links; user must choose identity and enter positive edible mass; optional explicit state requires weighing method/source. Invalid measured-state submissions can be corrected without losing inputs. Exports input controls and nutrition evidence; unknown/range values remain distinct. The reviewed import manifest binds slug, original ingredients, yield and source URL to explicit controls, re-runs the shared calculator and refuses stale or unapplied evidence; explicit automatic acceptance also binds source identities and amounts. See [reviewed import workflow](import-review-manifest.md).
- Imported recipe pages preserve all-unresolved omissions, source links, creator alternatives and provisional label traces. Print/PDF includes succinct source/uncertainty evidence and alternate portions without the screen-only detail widgets. All existing recipes and temporary import cases tested.

## Before and after recognition coverage (not accuracy)
| Frozen cohort | Baseline applied original lines | Updated applied original lines | Fully automatic whole recipes |
|---|---:|---:|---:|
| 100 VA rough ingredient extractions | 270/903 (29.9%) | 302/903 (33.4%) | 0/100 → 0/100 |
| Original 100 Nutrition5k weighed dishes | 113/786 | 128/786 | 0/100 → 0/100 |
| New, previously unseen 100 Nutrition5k weighed dishes | 138/860 | 155/860 | 0/100 → 0/100 |
| 38 current cookbook recipes, **without** the existing reviews | 85/423 | 94/423 | 0/38 → 0/38 |

All 38 actual reviewed site recipes retain their valid reviewed-input path; the last row is a separate deliberately unreviewed free-text diagnostic, not the live-label coverage. Six cookbook recipe yield texts and one VA yield were unreviewed in the generic importer. VA updated: 314 identities recognized, 56 conditional, 342 unresolved lines with candidate suggestions. The 128 original and 155 newly applied measured-dish source IDs all matched the independently frozen mapping IDs for those scored subsets. This tests source-ID agreement, not actual food identity/chemistry; the mapping can itself be generic.

Remaining deficit: incomplete/merged rough PDF lines, unspecified quantity/size, actual cooked or drained state, ambiguous composite recipes, missing brand variant, retained oil/salt and finished yield. Exact matches are intentionally not broadened by dropping preparation or brand terms. The commercial/food source record may itself vary by batch or date.

## Nutrition benchmark results (separate cohorts, no pooled accuracy claim)
| Benchmark | Before | After / validation |
|---|---|---|
| 335 FNDDS survey ingredient assembly, documented moisture | 2,230/2,345 strict (95.1%); 254/335 full profiles | unchanged |
| SR Legacy 100 original formulated foods | 607/700 strict; 57/100 whole | unchanged; existing strict target command still fails |
| USDA 100 exact-input foods | 1,249/1,300 strict; 397/400 core | unchanged |
| USDA 100 distinct exact-input mixed dishes | 1,217/1,300 strict; 400/400 core | unchanged |
| 100 USDA packaged label-derived records | 1,197 arithmetic checks, 303 missing preserved | unchanged |
| Packaged held-out exact production gate | 0/100 exact branded holdout IDs available through existing reviewed recipe gate | still 0/100; 12 separate previously verified catalog items and supplied label controls are not held-out predictions |
| OpenNutrition comparator, 100 exact UPC/serving/ingredient matches | 1,193/1,196 strict; 500/500 core; 1,194 practical | reproduced after pinned archive download; likely common USDA lineage, not independent laboratory reference |
| Original external VA/ICN pilot | 15/57 strict | unchanged |
| 15 external cooking-method references | 13/37 available strict (103 fields; 66 withheld) | unchanged |
| Next 12 VA references | 3/13 available strict (84 fields; 71 withheld) | unchanged |
| Nutrition5k original measured 100 | 64/108 strict among generic scenarios; 3/4 high-confidence | unchanged; 292 scenario fields withheld |
| Nutrition5k new 100 measured-component holdout | previously unseen | 88/136 strict among 34 complete generic scenarios; 6/8 high-confidence fields in two fruit dishes; 264 scenario fields withheld; five invalid source rows preserved/held |
| AUSNUT 2023 independent-country 100 documented gram-formulations | previously unseen | 20/84 strict among generic scenarios, 54 practical; 3/18 strict high-confidence; 516 compatible fields withheld; 100 approximate carbohydrate fields excluded from comparable score |

The Australian national database formulas are documented ingredients in grams, not all physically cooked/weighed, and nutritional references are partly borrowed (including USDA) and modeled. Australian available carbohydrate plus fiber is not exactly US carbohydrate by difference. AU comparator is a private, source-attributed benchmark due to additional data-license considerations; the public report reproduces aggregate findings, not imported source data. Source: [FSANZ AUSNUT data files](https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut/data-files). The newer [Nutrition5k holdout](../benchmarks/nutrition5k-holdout2/README.md) excludes prior IDs and detected overlapping incremental plate groups; exact measured ingredient mass is new, but the source dataset and USDA-derived reference coefficients are not independent laboratory chemistry. Source defects: some cafe2 published totals are zero despite positive components. Withhold those cases, rather than tune to targets. Other candidate measured datasets were inspected: FLIC exposes weighed items/trays but not the complete ingredient-level reference required here; the public NutritionVerse-Real metadata supplies dish aggregate nutrition but not an independently reconstructible full component recipe. They were not counted as qualified validation.

### USDA survey strict failures
The unchanged exact-input calculation misses 115 strict thresholds. 112 of those 115 are no larger than half the reference nutrient's reporting unit, consistent with source rounding/precision; the other three are around 0.005 g:
- Coffee, instant, pre-sweetened: fat 0.0148248 g vs 0.02 g.
- Coffee, pre-sweetened: fat 0.0148248 g vs 0.02 g.
- Decaffeinated instant iced tea, pre-sweetened: protein 0.0548972 g vs 0.06 g.

These remain strict failures, not passes. The [precision diagnostic](../scripts/benchmark-survey-diagnostics.mjs) does not change targets, tolerances or predictions. Source-supplied profiles and ingredient weights have finite reporting precision; there is no evidence-supported correction to force reproduction of those last digits. The largest cause is small or zero reference nutrients, particularly fiber.

## Reproduction and regression gates
- `npm run test:nutrition`: all nutrition node regression tests (including new parser/identity/brand/quantity/import review failures), exact current reviewed inputs, original frozen 100 and 335 survey method checks.
- `node scripts/run-nutrition-benchmarks.mjs`: all committed offline reference suites, including new holdout and ingredient-ID replay, with per-suite logs and detailed report artifacts. Set `PACKAGED_HOLDOUT_WORK` to separately downloaded lawful pinned comparator data as described in packaged-foods README; GitHub CI does not download or redistribute the comparator archives.
- `npm run test:nutrition:strict`: the original strict 5% target remains nonzero when unmet. Optional `--strict-target` to the joined replay also fails that target. Execution success is NOT an accuracy-target pass.
- `STATIC_ONLY=1 node scripts/test-import-workflow.mjs`, actual browser/PDF mode per [workflow test documentation](nutrition-import-workflow.md), and `node scripts/test-offline-calculator-ui.mjs` with QA-only Playwright and Chromium test the actual entry points.
- Original official ingredient source verification, source upgrade verification, FPID crosswalk, and optional pinned ingredient-parser-nlp diagnostic were replayed at baseline. The optional parser got 8/28 exact previously reviewed FDC IDs despite high-confidence suggestions; it is not automatically selected.
- CI retains the existing independent frozen regression gate, expands all offline reference suites, adds actual-browser import/export regression and runs the shared test suite before Pages deployment. Source recipe pages are not individually rewritten.

Further improvement requires exact product/package identity, consumed edible weights and source-specific cooking/retention evidence. A 5% warranty for arbitrary real-world recipes is not established. No benchmark values were manipulated to improve pass rates.

## Integrated local release verification
51/51 nutrition unit/regression tests and 11/11 allergy/voice regression tests passed. All 19 offline benchmark stages executed locally, including the privately downloaded cross-source comparator; 18 completed without execution/target failure and the legacy strict-target stage remains explicitly unmet (607/700). All 335 survey calculations replayed with unchanged scores. Actual Chromium checked 46 routes (38 existing + eight isolated synthetic imports); 48 tagged US Letter PDFs (including large-print and no-nutrition checks) across 129 pages were audited with zero detected clipping or overlap. The offline calculator's candidate review, invalid-measurement recovery, exact brands, confirmed-source manifest and unknown-preserving JSON export passed in Chromium. Astro typecheck had zero errors/warnings. Temporary fixture files are isolated from both the production recipe tree and Astro's production content cache.
