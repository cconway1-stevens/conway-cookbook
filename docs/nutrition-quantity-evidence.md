# Quantity, yield and retention evidence

The reusable ingredient importer accepts explicit measured weights or a source-matched cooking yield. Existing reviewed recipes and ordinary `choices[].grams` remain compatible; no recipe data, creator nutrition or reference benchmarks are changed. A plain manual gram choice is edible weight with undocumented preparation state, not proof of a cooked or drained quantity. The offline page can still use that simple choice; structured evidence is available through the import API/CLI.

## Structured choices

The same original ingredient line, index and USDA FDC ID must be reviewed. Instead of `grams` at choice level, supply exactly one `quantity` object. The importer reports that evidence in each result part. Example of a *hypothetical* weighing (replace with actual evidence):

```json
{
  "ingredients": ["canned corn, drained"],
  "batchGrams": 250,
  "servingGrams": 125,
  "choices": [
    {
      "index": 0,
      "line": "canned corn, drained",
      "fdc": 169214,
      "quantity": {
        "kind": "measured",
        "state": "drained-edible",
        "grams": 250,
        "inputGrams": 400,
        "method": "Weighed solids after draining",
        "source": "Actual kitchen scale measurement"
      }
    }
  ]
}
```

Run `node scripts/nutrition-import.mjs recipe.json`. This weights the matching drained-solids nutrient profile by 250 g, not the 400 g net package weight. Other measured states: `edible`, `raw-edible`, `cooked-edible`, `retained-fat`. Retained-fat means the measured amount of the separately selected fat consumed, not the total applied to a pan; its weight cannot exceed a supplied initial weight. If unmeasured, leave the contribution incomplete. The drained state requires a documented drained FDC food, not a generic canned item. Likewise an explicitly cooked weight cannot be paired with a raw profile. No automatic assumptions of drainage, trimming, bone fraction, cooking-fat uptake, discard or evaporation.

### Cooking yield versus nutrient retention

- `kind: "cooking-yield"`, `basis: "raw-edible-to-cooked-edible"`, `inputGrams`, `yieldPercent`, `method`, `source`: select the corresponding **cooked** USDA food profile. Cooked grams = raw edible grams × yieldPercent / 100. Rice/pasta water absorption can exceed 100%. Do not apply a raw-to-cooked proxy to an as-purchased bone-in weight or use a factor for another cut, preparation method or degree of doneness.
- `kind: "raw-retention"`, `basis: "raw-edible"`, `inputGrams`, `cookedGrams`, `method`, `source`, `factors`: choose the corresponding **raw** SR Legacy food record and provide source-supported true-retention percentages by exact nutrient key (0–100). Each nutrient total = raw grams × raw nutrient per gram × its own retention percent / 100. Cooked weight and nutrient retention are independent; never multiply nutrients by the cooking yield. Missing factors remain unavailable, not 100%. Factors for one nutrient cannot be inferred from another, and unavailable source nutrient data stay unavailable. Supply measured finished batch and serving weights separately for normalization. This deliberately rejects unsupported retention >100%; gains from separately added ingredients should be recorded separately, and complicated measured composition is better entered as a cooked profile.
- A structured yield/retention transformation cannot be combined with a second global moisture adjustment. A raw-retention adjustment on a survey profile is also refused because retention may already be embedded.
- Existing caller-supplied moisture scenarios only change finished batch weight, not nutrient totals; benchmark calculations per 100 g can therefore extrapolate a reference amount. When a measured batch and portion are supplied, portion count is their ratio (no extra multiplication). Contradictory counts are refused except insignificant representation error.
- All evidence strings describe inputs supplied by the caller; the importer does not independently verify the source, infer eligibility for an arbitrary food/cooking method, or authorize a nutrition claim.

Primary references: [USDA cooking yields, method- and cut-specific](https://www.ars.usda.gov/northeast-area/beltsville-md-bhnrc/beltsville-human-nutrition-research-center/methods-and-application-of-food-composition-laboratory/mafcl-site-pages/cooking-yields/), [USDA nutrient true retention factors](https://www.ars.usda.gov/ARSUserFiles/80400525/Data/retn/retn06.pdf), [FNDDS documentation of ingredient-level retention and recipe-level moisture adjustment](https://www.ars.usda.gov/ARSUserFiles/80400530/pdf/fndds/2019_2020_FNDDS_Doc.pdf#page=18). Derived profiles or assumptions cannot be represented as a laboratory measurement. Do not silently fill a missing quantity to improve test scores.

## Regression verification

`node --test scripts/test-nutrition-quantities.mjs` covers measured drained/cooked/retained-fat quantities, synthetic source-declared cooking yields and true-retention arithmetic, incompatible states, invalid/overflowing values, culinary tablespoon/teaspoon ratios and measured portion precision; also exercises the actual CLI with source-bound input. Synthetic numerical values test arithmetic only. `npm run test:nutrition` additionally runs all existing tests, 38 recipe review checks, and the 335-item USDA same-source cohort, with no change to strict benchmark values.
