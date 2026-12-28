# External recipe reference audit: 9 executed predictions out of 100+ reference candidates

| Cohort | Predictions | Available checks | Strict 5% | Practical floors | Core macro strict | Core macro practical |
|---|---:|---:|---:|---:|---:|---:|
| VA six volumetric recipes | 6 | 42/42 | 10/42 | 20/42 | 5/24 | 10/24 |
| USDA ICN weighted pilot | 3 | 15/21 | 5/15 | 10/15 | 4/8 | 5/8 |

VA 100-candidate list is reference extraction only; 94 VA recipes remain unreviewed. ICN three are separate reference PDFs; 6 unavailable ICN nutrients (Calories, Fat, Saturated Fat on both cooked recipes) reflect unquantified pan-release spray. Unavailable count is visible, not part of pass numerator or denominator. The aggregate is **9 executed recipe predictions**, 57 comparable checks, 15 strict and 30 practical passes; 6 unknowns. Do not use aggregate as representative random accuracy: VA six were selected for short/simple mapping; ICN three selected to prioritize weights. `run_pilots.mjs` regenerates counts.

## Visual audit
Rendered actual PDF pages 19, 20, 114, 120, 125, 128 of VA source and all 8 pages of three ICN PDFs. Verified all ingredients, seven per-serving nutrition values, and yield counts. VA source recipes use household units, implicit size assumptions, generic brands; exact physical preparation/label data not given. ICN source recipe main ingredient weights exact, but two cooked recipes include an unmeasured spray. None specifies all ingredient brands or laboratory method. Both sources may themselves derive nutrients from USDA/label data. External published reference, not lab ground truth.

## VA discrepancies
- PB banana milkshake, 4 servings: printed 225 kcal / 8.5g fat; independent result 172.08 / 4.94g. Actual source has 4 medium bananas, ¾ cup 1% milk (more as needed), 2 tbsp natural PB, no extra ingredient omitted. Extra milk and product choices unspecified.
- PB&J wrap-up, 1 serving, printed 370 kcal / 10g fat; independent sum 519.55 / 20.80g. Actual PDF says 2 tbsp natural PB, 2 tbsp fruit preserves, 1 small banana, 1 8-inch whole grain wrap. Generic tortilla and preserves may differ; typical 2 tbsp PB alone can exceed reported total fat, so reference inconsistency is plausible. Do not retune to that number.
- Savory avocado toast, 1 serving, 245 kcal vs 248.98; avocado and egg size, bread/salsa brands unspecified. Macronutrients and sodium differ.
- Pumpkin pudding, 4 servings, all four core nutrients within practical floors. Saturated fat reported 0 vs estimate 0.735g; precision/rounding or milk brand may explain part. Sorbet and caramelized bananas vary by banana size, seasoning range, product choices and cooking.

## Stronger weighed pilot
- Apples & Almond Butter: both ingredients exact edible weights, no cooking; 243.897 kcal vs 244, 17.782g fat vs 18, 18.974g carbohydrate vs 19, 6.900g protein vs 7. All 4 core strict pass and all 7 practical pass. Plain unsalted generic almond butter assumed; salt/brand unspecified.
- Broccoli Bites: four weighed ingredients, pan spray listed only in directions. Available total carbohydrate 16.953 vs 19, protein 11.245 vs 12, sodium 317.651 vs 186. Different cheese, breadcrumbs and egg-white formulations can explain divergence. Calories/fat/saturated fat correctly withheld pending spray quantity.
- Baked Batatas and Apples: exact weight of peeled apples, sweet potatoes and OJ; quantified sugar, salt, cinnamon, oil measured by volume; spray unquantified. Carb 22.485 vs 21, protein 0.856 vs 1, sodium 117.12 vs 104; fiber 2.029 vs 2. Calories/fat/saturated fat unavailable.

## Next work
A fair 100-recipe validation needs 100 frozen reviewed mappings for exact identity, edible mass, preparation/cooking retention, brand formulation/label, serving count and rounding, mapped by reviewers blind to target. Split ingredient-mapping coverage from comparison error and track missing values. More precise weight/brand records can be obtained for tested USDA standardized recipes or separately documented recipes. Do not claim the target achieved simply by tuning or assuming small quantities. Preserve creator-reported macros independently.

## Rounding-aware rerun

Added a distinct FDA-style **display-equivalence** comparison using the same rounding function used by the visual label. The original strict and practical results above remain unchanged. Several published recipes print values that a US packaged-food label would not use (e.g. 244 calories); comparing a rounded prediction against the printed reference is diagnostic, not an assertion that those references follow FDA rules.

| Cohort | Comparable | Strict ±5% | Numeric label equivalent | Strict OR label equivalent |
|---|---:|---:|---:|---:|
| VA six | 42 | 10 | 12 | 15 |
| USDA weighed three | 15 | 5 | 7 | 8 |
| Combined | 57 | 15 | 19 | 23 |

Eight previously strict-failing checks become passes under this additional criterion, not all remaining errors. Six unknowns stay unknown. A post-hoc sensitivity excluding the two questioned VA recipes (PB&J wrap and PB banana milkshake) leaves 43 available checks, 14 strict passes and 20 strict-or-rounded passes; this is exploratory, not a replacement for the all-case score. For the next genuinely blind benchmark, preregister any exclusions before score calculation. See [FDA food labeling guidance](https://www.fda.gov/files/food/published/Food-Labeling-Guide-%28PDF%29.pdf#page=129).

## Expanded cooking-method cohort

The separately reviewed [15-recipe cooking-method benchmark](../../meat-method/reports/report.md) extends the reference evaluation. All 15 input lists were processed, with nine returning at least one scorable method-aware nutrient and six held entirely for unresolved source identity, cooking retention, or reference yield. Across both disjoint cohorts, 24 recipe inputs have now been processed (18 with at least one comparable nutrient); 94 of the original 100 VA references are still unmapped. There are 94 comparable checks out of 166 published checks, 28 strict 5% passes and 48 practical passes, with 72 unavailable. These totals summarize coverage only; the cohorts differ in methods and were not randomly sampled. The original strict-or-rounded score only applies to the nine-recipe pilot and is not extrapolated to the meat cohort. No Spoonacular results are available; no paid API calls have been made. The 100-recipe independent benchmark and the 5% accuracy objective remain open.

## Predeclared next 12 VA references

The [next 12 VA source pages](../va-next12/reports/report.md) were selected in the original SHA-ranked order before nutrient scoring. All were mapped as supported and replayed through the shared generator. 13 of 84 checks are comparable (3 strict, 11 practical, 10 label-equivalent); 71 withheld, including nine complete holds. The independent replay reproduced all outputs after a temporary work environment restart. Across the VA, ICN and meat-method sets, 36 distinct inputs have now been processed; 21 have at least one comparable value. Of 250 published checks, 107 are comparable, 31 pass strict 5%, 59 pass practical floors, and 143 are unavailable. The 100-page VA cohort has 18 processed pages, with 82 still unprocessed. These are deliberately conservative, partial external reference evaluations rather than measured nutrition accuracy. The next separate USDA exact-weight assembly evaluation will distinguish arithmetic/assembly correctness from external reference reliability, product identity and serving-size uncertainty.

## USDA exact-input assembly check (separate from external-recipe accuracy)

Two disjoint, predeclared 100-food cohorts use USDA FNDDS 2021–2023 ingredient codes, weights and nutrient values to compare the shared calculator to USDA's published modeled food totals. This intentionally bypasses ingredient matching, generic quantity parsing, cooking adjustments and brand selection. It tests the arithmetic and ingredient assembly only; neither cohort is independent laboratory truth. [100 multi-ingredient foods](../../fndds-assembly/README.md): 1,249/1,300 strict relative 5%, 397/400 core. [100 mixed dishes](../../fndds-mixed/README.md): 1,217/1,300 strict, all 400 core checks within 5%. Both cohorts pass every check with documented practical near-zero floors. Together: 2,466/2,600 strict (94.85%), 797/800 core strict, 2,600/2,600 practical. The existing 36 external references are a distinct test, not included in these scores; no Spoonacular data are available. Focus next on matching ingredients, actual amounts, brands, prepared weight and retention rather than changing correct arithmetic to fit uncertain reference labels.

## External weighed dish benchmark

[An additional 100 predeclared Nutrition5k dish records](../../nutrition5k/reports/report.md) provide independently recorded component weights and source identity descriptions; their nutrition targets still derive from USDA coefficients rather than chemical measurement. All 400 checks are preserved. A single higher-confidence fruit dish provides 4 comparable checks, 3 strict and 4 practical. Twenty-seven complete generic scenarios (including that dish) yield 108/400 comparable, 64 strict and 78 practical; 292 withheld. The other 26 are explicitly conditional proxies and must not be counted as accuracy validation. Four source records have zero dish nutrient totals despite positive ingredient nutrients and remain withheld. The data illustrate the importance of food identity and preparation, not the need to refit arithmetic. No published label or benchmark supports a blanket ±5% claim for ordinary recipes; the exact-input USDA assembly checks remain distinct. No paid API calls or Spoonacular comparisons occurred.
