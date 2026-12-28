# Conway meat-method benchmark (15-reference extended cohort)

All 15 external reference recipes from the prior audit were mapped as far as source evidence permits, and their actual calculator inputs evaluated. 14 ICN source PDFs (48 pages total) visually inspected; Baked Meatballs primary USDA full indexed recipe text used because its live host was blocked. The original seven-recipe pilot and results remain unchanged. Of 15, nine have some comparable primary nutrient values; six have only diagnostic subtotals because source identity, cooking retention, formulation, or serving denominator remain unresolved. No paid APIs or Spoonacular calls; no production source changes.

## Quick replay
From a cookbook source checkout (`COOKBOOK_REPO` overrides the working directory):

```sh
node path/to/conway-meat-method-benchmark/scripts/run.mjs
```

The latest verified checkout was main commit `c116bd8a56f8fdf5f52ca87c0302e4349b373e94`. Actual `calculateUSDA` executed on the reviewed fixture. `BENCHMARK_RESULTS` can redirect the result file and `BENCHMARK_FIXTURE` can choose a rebuilt input fixture. For the exact original seven results, the preserved file is `fixtures/meat-method-original-7.json`; `scripts/run-original-7.mjs` replays it, or run the current script with `BENCHMARK_FIXTURE` set to that file. Baseline official numerical results and known subtotals remain identical in extended replay. Raw input is **diagnostic only**, not validated prediction. Method-aware cooked mapping uses USDA-cooked food records at documented cooking yield, no extra fat subtraction. Known-ingredient subtotal is incomplete when any material flag or omission exists; spray scenario 0–1g per serving is illustrative, not validated or scored. Each unavailable raw or primary check includes a reason.

## Rebuild fixture
Download [USDA SR Legacy archive](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip) as `usda-sr-legacy.zip` (SHA256 `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0`) and [USDA 2014 Cooking Yields official CSV](https://ndownloader.figshare.com/files/43365402) as `cooking-yields.csv` (SHA in fixture). Download all 14 source PDFs listed in `fixtures/reference-manifest.json` as `<id>.pdf`; convert each to `<id>.txt` with `pdftotext -layout`. Create `urls.tsv` with recipe ID and URL separated by tab. MyPlate source values are frozen in original builder; reference version explained in fixture. In the same working folder:

```sh
export BENCHMARK_WORK="$PWD"
export BENCHMARK_OUT="$PWD/rebuilt-original-7.json"
python path/to/scripts/build_fixture.py
export BENCHMARK_ORIGINAL="$PWD/rebuilt-original-7.json"
export BENCHMARK_OUT="$PWD/rebuilt-all-15.json"
python path/to/scripts/extend_fixture.py
export BENCHMARK_FIXTURE="$PWD/rebuilt-all-15.json"
export BENCHMARK_RESULTS="$PWD/rebuilt-results.json"
COOKBOOK_REPO=/path/to/cookbook node path/to/scripts/run.mjs
```

Use Python standard library, Node.js and Poppler; no dependencies or API keys. The included fixtures already contain reviewed quantities, USDA nutrient values, source hashes and portions, so quick replay does not need original bulk files. Source PDFs/bulk archive intentionally excluded from portable tarball.

## Scoring / outputs
- Strict: <=5% of published nutrient reference; zero requires zero.
- Practical: max(5%, 2 kcal, 0.5g, 5mg sodium), not FDA legal label tolerance.
- Unknown/held checks are excluded from denominator with reasons; reference contradictions separately held in both raw and primary modes. Raw diagnostic comparisons are never validated predictions. Source reference is published calculated nutrition, not independently measured laboratory data. No target fitting.
- `reports/report.md` extended report; `reports/results.json` 15 output records; `reports/report-original-7.md`, `reports/results-original-7.json` preserved. `fixtures/reference-manifest.json` source status per recipe.
