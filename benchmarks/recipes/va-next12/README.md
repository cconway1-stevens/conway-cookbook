# VA external recipe benchmark: next 12 SHA-ranked pages

Additive to the original six VA pilot recipes in the Conway Cookbook. No changes to production code, no paid API queries. Uses the actual shared reviewed nutrition generator.

Source: [VA Healthy Cooking at Home, March 2021](https://nutrition.va.gov/NUTRITION/docs/UpdatedPatientEd/HealthyCookingatHome_March2021.pdf), SHA-256 `1f0d01f9dee19117a359153a4758f89e053961a91ae0980e4412c1c1ff475c6c`. Original PDF not redistributed. All 12 source pages and their footer targets were visually inspected. Food data from USDA SR Legacy April 2018 CSV, downloadable at https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip; archive SHA-256 in fixture. No manufacturer label assumed for ambiguous material ingredients.

## Reproduce
Run from this package with Python 3 and Node:
```sh
# Existing checkout containing src/lib/reviewed-nutrition-generator.mjs and benchmarks/recipes/fixtures/va-100-reference.json
export COOKBOOK_REPO=/path/to/conway-cookbook
export USDA_SR_ZIP=/path/to/FoodData_Central_sr_legacy_food_csv_2018-04.zip
python3 scripts/map.py
sha256sum -c reports/mapping-freeze.sha256
node scripts/run.mjs
```
Data only replay: skip Python, use the included frozen mapping. Tested against git commit c116bd8a56f8fdf5f52ca87c0302e4349b373e94. Existing cookbook cohort file contains nutrition reference and hash. Source-only selection preserved as `fixtures/predeclared.json`. Rebuilding reads only source-only selection. Mapping fixture intentionally excludes scores/references; scorer reads references from repo only after mapping. The page 100 inspection accidentally displayed its footer while checking image dimensions; this exposure is disclosed and page 100 remains unscored because its listed zucchini amounts do not agree. No nutrient-target tuning.

Strict pass = absolute error ≤5% of published value; practical = ≤greater of strict tolerance or 2 kcal / 5 mg sodium / 0.5 g. FDA-style rounded equivalence uses production rounding helper; supplementary, not a strict pass. Published values are not necessarily FDA-regulated labels. A reported zero has exact-zero strict tolerance. Source methodology unknown; these are recipe-estimate comparisons, not clinical truth or independent lab analysis.
