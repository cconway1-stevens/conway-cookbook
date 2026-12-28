# Nutrition engine comparison — December 28, 2026

Objective: improve ingredient matching and coverage without silently changing creator-reported macros. These are small diagnostic comparisons, not proof of clinical or labeling accuracy or a universal 5% guarantee. The reference is the [three standardized recipe benchmarks](usda-benchmark.md), using equal ingredient quantities and servings. The tolerance is 5% with small absolute floors for rounded/near-zero values. Differences are flags for review, not values to force-fit.

| Candidate | Actual result | Decision |
|---|---|---|
| Current reviewed USDA engine | 12/21 reference comparisons within goal; 9 flags | Baseline |
| Updated USDA exact chicken thigh record (Foundation 2646171) | 15/21 within goal; 5 flags, 1 unknown; chicken calories 317.9 vs 310, protein 30.50 vs 30, sodium 381.94 vs 371 | Prefer exact matches; see [reproducible source experiment](usda-upgrade-experiment.md) |
| Ingredient Parser NLP 2.11.0 (MIT) | Parsed 29/29 benchmark ingredient lines; 8/28 quantified lines have same reviewed FDC IDs. A different ID can be legitimate, but the automatic matcher misread cinnamon as cinnamon sugar, cloves as garlic, nutmeg as oil. On six meal-prep recipes: 126 lines, 6 unquantified, 12 unmatched; turkey chorizo became pork chorizo at 1.0 confidence. | Candidate suggestions only; never automatically promote to production |
| Mealie calorie estimator (GPL-3.0; c67cef5) | Ran actual unit converter with the reviewed FDC nutrient data and the same benchmark; 12/21 pass before its own integer rounding, but estimated carrot-raisin salad at 156.36 kcal vs 170. Honey cup default 240 g vs USDA 339 g. Generic conversions worsened accuracy. | Retain USDA ingredient-specific portions |
| Tandoor Open Data (ODbL/DbCL) | Retrieved 391 food records, only 324 with all four core macro fields; no additional micronutrient values in exported properties. | Too limited and separate licensing requirements |
| OpenNutrition 2025.1 (ODbL + modified DbCL) | 3/7 within target for sweet apples/carrots using named food matches and equal weights vs 7/7 with our reviewed USDA mappings; other dishes lacked fully equivalent named ingredients. | Not a superior ground truth; keep public primary USDA data |
| USDA-FDC-MCP (PolyForm Noncommercial, not OSI open source) | Its six bundled offline source assertions passed, including canonical-first energy/sugar alias handling. No complete independent end-to-end benchmark; skips missing contributors. | Use validated nutrient identities/units as an engineering principle, not this library |
| Food ingredients database SDK (Apache-2.0) | 47 tracked food records, none of 24 unique benchmark IDs matched exactly in bundled shard; data SDK, not a full recipe engine. | Not suitable as a replacement |
| Recipe nutrition calculator MCP | Repository could not be independently cloned; no test result asserted. | Not adopted |

Sources: [Ingredient Parser](https://github.com/strangetom/ingredient-parser), [Mealie estimator](https://github.com/timo-reymann/mealie-calorie-estimator), [Tandoor data](https://github.com/TandoorRecipes/open-tandoor-data), [OpenNutrition dataset and terms](https://www.opennutrition.app/download), [Open Food Facts contributors](https://world.openfoodfacts.org), [USDA-FDC-MCP](https://github.com/seraphinerenard/usda-fdc-mcp), [Food Ingredients Database](https://github.com/EduardoAC/food-ingredients-database). Comparative test summaries only; no third-party code or alternative food databases included in this repository. No Spoonacular data was accessed or retained.

## Production direction

- Primary matching: exact preparation, edible/raw/cooked state, fat level, brand and amount, using newer Foundation and FNDDS records where genuinely equivalent. Do not substitute a generic food because it makes a score closer.
- Use USDA Food Buying Guide for documented edible yield proxies and only appropriate ingredient-level retention. For canned beans use drained/heated weight, not the total packing weight; do not assume raw and cooked weights are interchangeable.
- Prefer exact FDC portion or weighed quantity; represent amount uncertainty explicitly.
- Separate verified direct nutrient data, recipe-use estimates, creator-reported values and partial/range estimates. Never infer missing nutrients as zero. Added sugar and salt scenarios improve label usefulness, not benchmark score.
- Run published benchmarks when reviewing data changes and investigate >5% deviations; a result below that threshold is not a safety or regulatory guarantee. Use laboratory measurements for genuine validation when required.
