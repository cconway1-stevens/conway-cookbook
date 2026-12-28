# Conway meat-method benchmark (offline pilot)

Claude identified 15 external reference recipes. All 14 ICN PDFs were retrieved; one separate MyPlate recipe was verified through a primary USDA search-indexed full page, since live host access failed. **Seven of 15 recipes were actually mapped and executed:** five meat recipes (three drained, two baked) and two non-meat controls. Eight remaining recipes are reference-only, not scored; see `fixtures/reference-manifest.json` for sources, hashes and blockers. No paid APIs or Spoonacular used. No production source changes.

## Reproduce
From a cookbook source checkout (`COOKBOOK_REPO` can override the current directory), execute:

```sh
node benchmarks/meat-method/scripts/run.mjs
```

The supplied `fixtures/meat-method.json` contains all reviewed ingredient mappings, amounts, USDA nutrient data, portions and method evidence. `run.mjs` invokes the real `calculateUSDA` with raw ingredient input and method-specific cooked mappings where explicitly drained. It separately reports known-ingredient subtotals without masks, **not a full recipe prediction**, and separately calculates an illustrative fat-loss-only scenario, never double subtracting loss after cooked nutrient mapping. Unquantified cooking spray returns null in official prediction for calories/fat/saturated fat (rather than zero). A 0–1g illustrative spray contribution is not a guaranteed bound, not used to score.

Rebuild fixture by downloading the [USDA SR Legacy archive](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip) as `usda-sr-legacy.zip` and [official USDA 2014 Cooking Yields CSV](https://ndownloader.figshare.com/files/43365402) as `cooking-yields.csv` into a working folder. Source URLs/recipe IDs in `fixtures/reference-manifest.json`; save the six executed PDFs (excluding MyPlate, whose values are fixed in the builder) as `<id>.pdf` and convert each to `<id>.txt` via `pdftotext -layout`. Create `urls.tsv` with ID and URL separated by tab. Set `BENCHMARK_WORK` to that folder, run `python scripts/build_fixture.py` (Python standard library only). To avoid overwriting the included fixture, set a fresh `BENCHMARK_OUT` path as well. Archive SHA256 `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0`; official CSV SHA in fixture. All source data are public USDA data; no source PDFs or bulk archive included in the portable review package.

Strict criterion = 5% relative to reference; practical floor = max(5%, 2 kcal, 0.5g, 5mg sodium). These are benchmark tolerances, not FDA regulatory compliance. Actual published labels are calculated recipes, not laboratory validation. Source version and brands can differ. No fitting to targets, no inference from favorable scores.
