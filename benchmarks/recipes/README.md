# Conway Cookbook: external recipe benchmark (pilot)

This package contains 100 VA reference recipes, with 6 manually mapped VA predictions and 3 separately reviewed USDA ICN weighted recipe predictions actually executed. The other 94 VA recipes are **not calculated**. No paid APIs, no Spoonacular access or data, and no source PDFs are bundled.

## Quick replay
Requires Node.js and the cookbook source checkout. Run from the cookbook repo root:

```sh
node benchmarks/recipes/scripts/run_pilots.mjs
```

Or set `COOKBOOK_REPO` to the checkout path. Uses the real `calculateUSDA` function, with supplied reviewed fixtures; measures nutrient correctness only, not automatic ingredient lookup or the production review gate's coverage. Optional `BENCHMARK_WORK` writes output JSON files to a chosen folder.

## Data sources / reproducibility
- VA, [Healthy Cooking at Home, March 2021](https://nutrition.va.gov/NUTRITION/docs/UpdatedPatientEd/HealthyCookingatHome_March2021.pdf), PDF SHA256 `1f0d01f9dee19117a359153a4758f89e053961a91ae0980e4412c1c1ff475c6c`. 140 pages, 111 nutrition panels, 110 extracted with ingredients/yield/macros, 100 selected by SHA256-ranked PDF page ID before inspecting nutrient discrepancies. No lab results or analysis method identified. Source PDF pages visually checked for six pilot recipes. `ingredient_fragments` preserve column line fragments; `ingredients_rough` are rough merged candidate text, not reviewed automatic parsing; verify PDF pages before prediction. Broad wording regex flagged 93/100 (often alternatives, optional amounts, or harmless descriptive examples).
- USDA Team Nutrition/Standardized recipe reference PDFs and exact SHA256 hashes are embedded in `fixtures/icn-3-pilot.json`. 25-serving weights preferred over household volumes; visually checked ingredient and nutrition tables and directions, including pan spray. Brand information unspecified. USDA standard recipe nutrient guide explains how database/item-label inputs and cooked edible ingredient form can contribute: [guide](https://theicn.org/cicn/resources/131/usda-recipe-standardization-guide-for-school-nutrition-programs/109523/usda-recipe-standardization-guide-for-school-nutrition-programs.pdf). Same underlying USDA data possible, so not independent laboratory validation.
- All calculated ingredient nutrient and portion records: [USDA FoodData Central SR Legacy April 2018 CSV](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip), public domain, SHA256 `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0`.

To independently regenerate the fixtures: set `BENCHMARK_WORK` to an empty working directory; download VA PDF as `va-cookbook.pdf`, USDA ZIP as `usda-sr-legacy.zip`, and the three ICN URLs from the fixture as `apples-almond.pdf`, `broccoli-bites.pdf`, `baked-batatas.pdf`. Run `pdftotext -layout` on each PDF to corresponding `.txt` file. Then execute `python scripts/extract_va.py`, `python scripts/build_va_pilot.py`, `python scripts/build_icn_pilot.py` from this package. Set `BENCHMARK_FIXTURES=$BENCHMARK_WORK` for the JS replay of regenerated fixtures. Python standard library and Poppler only; no external API calls.

## Results
See `reports/report.md` and the detailed JSON. Strict 5% uses absolute difference <= 0.05 * reported value (zero requires zero). Practical uses max(5%, 2 kcal, 0.5g, 5mg sodium) according to nutrient units; not FDA regulatory tolerance. A distinct FDA-style numeric label-equivalence and strict-or-rounded score uses the shared site display rules, without rounding the published reference or claiming it is a regulated label. Post-hoc reference exclusions are shown only as sensitivity, never silently removed. Unknown contributors stay unavailable and are reported separately, never counted as passes. All mapped foods, portions, assumptions, exclusions and reference values recorded. No target fitting. Future reviewers should map quantities and food IDs without seeing reference nutrition, then freeze and score.
