# Packaged-food validation reproducibility bundle
Use Python 3 and Node 24; no installs required. Set `COOKBOOK_REPO` to a checkout containing `src/lib/nutrition-usda.mjs`, `src/data/usda-nutrient-data.json`, `usda-fndds-data.json` and `usda-recipe-review.json`. `reports/report.md` explains the separate tests and limitations.

Quick replay using included USDA-only fixture:
```
COOKBOOK_REPO=/path/to/cookbook node scripts/test_production_gate.mjs
COOKBOOK_REPO=/path/to/cookbook node scripts/test_arithmetic.mjs
```
Full cross-source replay (local downloads, no API calls):
```
mkdir -p /tmp/conway-holdout-replay
export BENCHMARK_WORK=/tmp/conway-holdout-replay
export USDA_BRANDED_ZIP="$BENCHMARK_WORK/usda.zip"
export OPEN_NUTRITION_ZIP="$BENCHMARK_WORK/open.zip"
curl -fL https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_branded_food_csv_2025-12-18.zip -o "$USDA_BRANDED_ZIP"
curl -fL https://downloads.opennutrition.app/opennutrition-dataset-2025.1.zip -o "$OPEN_NUTRITION_ZIP"
sha256sum "$USDA_BRANDED_ZIP" "$OPEN_NUTRITION_ZIP"
python scripts/select_labels.py
python scripts/extract_nutrients.py
COOKBOOK_REPO=/path/to/cookbook node scripts/test_holdout.mjs
```
USDA zip SHA256 `6fa0d2f0ba94b059a7f45089ad03835b44ce4cc8369be0efcbe16672b8563d58`; OpenNutrition zip SHA256 `30420802bbf0e29852c282e37a58c7e18ebc1b57e109706925ef969f0498ff47`.
This bundle intentionally excludes raw OpenNutrition rows. Comparator results are summarized and attributed to [OpenNutrition](https://www.opennutrition.app), which distributes data under ODbL and modified DbCL. Re-review license obligations before using or publishing any data. USDA fixture carries USDA label-derived values only.
