# Nutrition benchmark (draft, independent public data)

Not a Spoonacular comparison, not a lab validation. A small baseline against public USDA and state-developed standardized recipe analyses. No recipe added to the site. Exact reference amounts and weight/volume mapping are fixtures; the production calculateUSDA engine is called without changing its code. Published figures are rounded and may reflect different FDC versions, food matches, cooked vs raw composition, retained fats, and preparation yields. 5% target with absolute floors 2 kcal, 5 mg sodium or 0.5g; interval results use published bounds.

| Recipe | Calories actual / reference | Protein g | Fat g | Carbs g |
|---|---:|---:|---:|---:|
| Carrot raisin salad | 168.10 / 170 | 2.28 / 2 | 4.01 / 3 | 33.62 / 36 |
| Honey lime chicken | 272.14 / 310 | 32.23 / 30 | 6.74 / 12 | 20.32 / 20 |
| Sweet apples and carrots (state-developed) | 65.31 / 65 | 0.97 / <1 | 0.55 / <1 | 15.06 / 15 |

Core metrics: 7 of 12 within tolerance; 5 flags. Expanded metrics: 12 of 21 within tolerance, 9 flags. All mapped foods had the seven nutrient amounts explicitly available in the pinned USDA archive. 
| Recipe | Sodium mg actual / reference | Fiber g | Saturated fat g |
|---|---:|---:|---:|
| Carrot raisin salad | 185.69 / 196 | 2.48 / 2 | 1.87 / 1 |
| Honey lime chicken | 435.34 / 371 | 0.24 / 0.2 | 1.79 / 3 |
| Sweet apples and carrots | 55.77 / 56 | 2.42 / 2 | 0.24 / <1 |

Largest difference: chicken fat. Raw meat-only thigh in SR Legacy (FDC 173627) vs published analysis may use a different food database/cut or composition; cannot establish why without source calculation. The raw ingredient subtotal exceeds the reported finished batch weight, consistent with cooking loss, but multiplying nutrients by weight-loss ratio would not be justified. The source says 9 lb raw boneless skinless thighs, 21 oz honey, and a finished batch approximately 5 lb 12 oz. USDA FDC 173627 raw thigh meat only has 121 kcal, 4.12g fat, 19.66g protein per 100g. FDC 172388 cooked roasted thigh meat only has 179 kcal, 8.15g fat and 24.76g protein per 100g. Even assuming the entire reported finished batch were cooked chicken (an impossible upper bound neglecting sauce), chicken fat would be about 8.5g per portion, below the reference 12g. Need exact brand/cut and actual retained glaze/cooking fat; no justified adjustment was made. Carrot salad lists more raw ingredient weight than its reported prepared yield; examine original recipe inconsistencies, unknown coconut sweetening, dressing retention, and actual product labels instead of forcing amounts. The state recipe is not independently USDA tested; results consistent with rounded source values but do not establish universal accuracy.

Sources: 
- carrot-raisin-salad: https://theicn.org/cnrb/pdfs/cacfp/Carrot-Raisin-Salad_25-50_centers.pdf
- honey-lime-chicken: https://theicn.org/cnrb/pdfs/cacfp/adult/Honey_Lime_Chicken_25_Servings.pdf
- sweet-apples-and-carrots: https://theicn.org/cnrb/pdfs/state_developed_recipes/michigan/Sweet_Apples_and_Carrots.pdf

FDC data: official SR Legacy April 2018 archive, pinned hash b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0. Main repository selection augmented with a small subset from same downloaded archive. All FDC food IDs, nutrient amounts per 100g, and USDA portion record IDs are in fixture; explicit ounce-pound conversions done by production engine. No stored Spoonacular values.  
Reproduce: `node scripts/benchmark-usda.mjs`. Reference ranges and deviations should remain visible; do not adjust benchmarks to force a pass.
