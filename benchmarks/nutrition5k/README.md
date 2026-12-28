# Nutrition5k measured-component dish benchmark

This is an additive external **dish** comparison (not home recipe instruction corpus). Published references are database-derived, not measured nutritional chemistry, and have common USDA lineage with our solver. Do not combine with VA or ICN recipe benchmarks or USDA FNDDS arithmetic tests without their labels.

**Attribution:** Quin Thames, Arjun Karpur, Wade Norris, Fangting Xia, Liviu Panait, Tobias Weyand, Jack Sim. Nutrition5k: Towards Automatic Nutritional Understanding of Generic Food. CVPR 2021, pp. 8903–8911. [Paper](https://openaccess.thecvf.com/content/CVPR2021/papers/Thames_Nutrition5k_Towards_Automatic_Nutritional_Understanding_of_Generic_Food_CVPR_2021_paper.pdf), [official repository](https://github.com/google-research-datasets/Nutrition5k), commit c1f80d7227568cd2e3e8dd6ea214f6b08d5cccf1. Source data CC BY 4.0 as linked in the official README, https://creativecommons.org/licenses/by/4.0/ . The fixture is adapted from dataset metadata; our mapping/scoring code and derived analysis are separate. No imagery or full source CSVs redistributed.

## Reproduce
- Source download base: https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset/metadata/
  - dish_metadata_cafe1.csv SHA-256 881df31f27c2343d0ce219964527e0796f6ddadd60701ce6840fa801e8c2a960
  - dish_metadata_cafe2.csv SHA-256 ef9f800d7b9c2e7e9a9e7cda5cbb4cfe51c760a8c1af4c05786ccf051bf5d77d
  - ingredients_metadata.csv SHA-256 87a9bbd1fd2e28f09f16305a04946ddbe31eb7d9d03686d7e2fb3d8f19f3effb
- USDA SR Legacy April 2018: https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip SHA-256 b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0.
- Tested shared generator checkout c116bd8a56f8fdf5f52ca87c0302e4349b373e94.

```sh
python3 scripts/select.py /path/to/downloaded-metadata
python3 scripts/map.py /path/to/SR-Legacy.zip
sha256sum -c reports/mapping-freeze.sha256
python3 scripts/refs.py /path/to/downloaded-metadata
COOKBOOK_REPO=/path/to/cookbook node scripts/run.mjs
```

For replay without external downloads, the preserved fixtures include the source-only cohort, frozen mapping, and post-freeze reference values. Execute the last line only. The committed mapping fixture and detailed results are gzip/base64-encoded to reduce repository size; the runner reads the fixture directly and produces plain results.json. Decode the original mapping with `base64 -d fixtures/mapping-frozen.json.gz.b64 | gzip -d` or regenerate it before checking its SHA-256. Predeclared source-only SHA digest 929650118ac90a8354f43e8aca62d2a3dc960ccc72bee024eedc79065302e7fd. All 100 selected IDs are preserved, as are all 400 published nutrient fields, even invalid zero references. Source mass is distinct from nutrient totals. Mapping was chosen exclusively from names and USDA SR Legacy record descriptions/food IDs before reading reference nutrient columns; source claims are evaluated after freeze. Strict 5% or practical max(5%, 2 kcal / 0.5 g); no target fitting. No paid APIs.
