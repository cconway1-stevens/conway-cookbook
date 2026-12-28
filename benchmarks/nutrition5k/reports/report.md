# External validation: Nutrition5k (100 predeclared dishes)

## Results
| Mode | Dishes | Available of 400 | Within 5% | Practical |
|---|---:|---:|---:|---:|
| Higher-confidence generic identity (orange/apple/cantaloupe) | 1 | 4 | 3/4 | 4/4 |
| Conditional complete generic scenarios (includes above dish) | 27 | 108 | 64/108 (59.3%) | 78/108 (72.2%) |
| Conditional complete scenarios excluding higher-confidence dish | 26 | 104 | 61/104 (58.7%) | 74/104 (71.2%) |

73 dishes had at least one unresolved ingredient. 396 of 400 comparisons withheld from higher-confidence scoring; 292 withheld from generic scenarios. All 400 are listed in results.json, with unavailable reasons and independent source IDs. Higher-confidence does not imply exact manufacturer or food chemistry; the one dish is fruit rather than a typical cooked meal. Exact weights alone are insufficient for a 5% nutrition guarantee. Generic scenario results are not a validation pass.

Higher-confidence fruit dish: 68.730 kcal vs 68.730003, fat 0.2618 vs 0.279g (6.16% relative error, tiny absolute error), carbs 17.4577 vs 17.56g, protein 1.0058 vs 0.991g. This dish's recorded total mass is 4g below the sum of component weights; the published nutrients agree with the ingredient sums, so individual measured component weights were used as predeclared.

## Source lineage and integrity
The 5,006 cafeteria dish records include 4,768 cafe1 and 238 cafe2. Original CVPR paper describes incremental weighing with approximately ±1g precision and USDA Food and Nutrient Database coefficients, not lab analysis. Metadata columns actually consist of six dish fields and seven repeating ingredient fields, notwithstanding an extra count field in the README. Selection: 2,849 eligible rows ≥3 distinct positive ingredient IDs, SHA-256 rank on dish ID, first 100, no replacement. Incremental scans may share components or even plates; this is not a statistically independent sample of 100 distinct recipe formulations. 150 distinct names; 786 positive ingredient occurrences, none negative.

**Reference integrity:** For every one of 28,455 ingredient occurrences in the full source, published nutrient values equal listed grams times matching ingredient_metadata rates, to floating error ≤1.82e-12 kcal (max grams-nutrient error ≤1.14e-13g). Ingredient metadata is not used as predicted nutrient data. All 4,768 cafe1 rows match ingredient sum for protein/fat/carbs at 0.0001 tolerance; 4,751 match calories at that tolerance. All 238 cafe2 rows fail calorie, carb, protein sum match, and 236 fail fat sum match; all 238 have matching mass. Four cafe2 rows in the selected cohort have zero dish macros even with nonzero ingredients and are explicitly held from scoring. Sixteen cafe1 selected rows show total mass differences of 1–8g, but reference nutrient sums match; component grams retained rather than rescaling to dish mass.

## Mapping
Independent SR Legacy names/food IDs mapped before reading the references. 305 occurrences higher-confidence generic ingredients; 341 mapped conditional generic proxies; 140 unmapped. Each mapping includes the exact FDC serving mass, food description, source URL, tier and rationale in the fixture/results. Conditional proxies are not exact records: e.g. unspecified chicken is represented by roasted skinless breast only as an illustration, unspecified vegetables by raw generic records, unspecified rice by cooked generic records. No food with ambiguous composites substituted to force coverage. The 10 most frequent unmapped kinds (occurrences): mixed greens (12), cheese pizza (11), wheat berry (9), roasted potatoes (8), squash (8), beef (7), berries (6), Caesar salad (6), chili (4), sausage (4). No brand labels or hidden sauce/oil coefficients assumed.

## Improvements
1. Store reviewed food identity, form/raw-cooked state, drained weight and edible mass, preparation and source ID separately. Prioritize exact product and method over generic closest-name search. Solicit user/recipe author confirmation when source lacks identity.
2. Support nested composite recipe ingredients and actual labels. E.g. specify contents and weight fractions in mixed greens, pizza, salads, waffles, and sausage; don't map a composite to a single generic food to improve the score.
3. Add a source integrity check: ingredient totals vs published totals, skip inconsistent reference fields while keeping their IDs and reason visible. Report component mass discrepancy separately.
4. For low gram values, always report both relative and practical absolute tolerance; avoid presenting rounded-label matches as strict passes.
5. Preserve unknowns and show diagnostic subtotal rather than unqualified nutrition prediction. Expand with weighed standardized recipe cohorts whose formulations and method are known, then conduct a held-out evaluation without reusing reference coefficients.
