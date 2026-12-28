# Independent nutrition estimates
The visual Nutrition Facts-style panel is a recipe estimate, not a verified packaged-food label.
Creator-supplied figures and three separately verified historical calculations remain separate from the USDA source. No provider-derived snapshots are consulted.

The public-domain [USDA FoodData Central data](https://fdc.nal.usda.gov/api-guide/) (CC0) comes from the official [April 2018 SR Legacy download](https://fdc.nal.usda.gov/download-datasets/). The script downloads or reads the pinned archive and extracts only the reviewed food and USDA portion IDs; the archived data has SHA-256 `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0`. It does not require an API key or transmit any visitor data.

Run from repository root: `python3 scripts/extract-usda-nutrition.py --archive /path/to/official.zip` or omit the argument to download the official archive. Then `node --test scripts/test-nutrition-usda.mjs`.

Every USDA match is explicit in src/data/usda-recipe-review.json, checked against exact ingredient order and yield; the selected source foods, portions and per-100g nutrient values are in src/data/usda-nutrient-data.json. Grams are from the official portion weight or exact mass conversion (1 oz = 28.349523125 g). Raw quantities use generic food matches unless noted; cooking losses, retained oil, alcohol evaporation, actual cooked yields and serving weights are not measured. The panel uses the sum of counted ingredients divided by the reviewed portion count, using the larger count in a range. Unmeasured optional components are called out, and the affected nutrients remain unknown where noted. Missing source nutrient amounts are never inferred as zero. Unknown major ingredients block full recipe totals.

Five recipes require additional details: Conway ginger gin buck (ginger beer composition), Grandpa and Grandma's pique (infusion extraction/serving composition), roasted garlic spaghetti al pomodoro (edible garlic head weight), black bean tacos (drained beans and crumbled cotija weights), chicken noodle soup (edible chicken and retained stock). These keep the panel with dashes and publish the specific limitations rather than a misleading numeric total.

Before adding a new recipe: record exact ingredient lines and yield, verify each food and portion ID against official data, document assumptions and unmeasured ingredients, pin the dataset, regenerate the selected rows, and run tests. Any changed ingredient line or yield invalidates the existing mapping until reviewed.
