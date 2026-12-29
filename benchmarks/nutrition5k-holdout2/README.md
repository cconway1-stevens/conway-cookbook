# Nutrition5k holdout 2 — 100 additional measured-component dishes

Not a new source, not independent lab nutrition measurements. Official Google Nutrition5k CC BY 4.0 source, actual food component weights measured in cafeteria; reference USDA-derived ingredient coefficients. Attribution: Quin Thames et al., CVPR 2021, pp 8903–8911, [paper](https://openaccess.thecvf.com/content/CVPR2021/papers/Thames_Nutrition5k_Towards_Automatic_Nutritional_Understanding_of_Generic_Food_CVPR_2021_paper.pdf), [repo](https://github.com/google-research-datasets/Nutrition5k), commit c1f80d7227568cd2e3e8dd6ea214f6b08d5cccf1. Adapted metadata under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/; attribution does not imply endorsement.

## Reproduce
Download source metadata per README-original.md, into source/. Use Python 3 and Node. Reuses the adjacent original `benchmarks/nutrition5k/fixtures` **source-only** predeclared and frozen mapping files, not prior reference totals. The new mapping and result files are gzip/base64-encoded; the runner reads the mapping directly and writes a plain JSON report. Rebuild the plain mapping before the documented hash check. No reference nutrients accessed in new mapping.
```
python scripts/select.py
python scripts/map.py /path/to/SR-Legacy.zip
sha256sum -c reports/mapping-freeze.sha256
python scripts/refs.py
COOKBOOK_REPO=/path/to/main node scripts/run.mjs
```
Replay final line from frozen fixtures. Decode the committed detailed report with `base64 -d reports/results.json.gz.b64 | gzip -d`. Actual main commit 6462ef759722480488f9b0d1823ef3e0ad459328. Source SHA-256 metadata matches previous pin. No paid APIs or code modifications in production.
