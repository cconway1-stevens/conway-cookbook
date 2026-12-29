# Shared nutrition workflow regression

Run on a working tree after installing the site's dependencies:

```sh
npm ci --omit=dev
STATIC_ONLY=1 node scripts/test-import-workflow.mjs
```

This is a deterministic, network-free test. It invokes the recipe importer's actual CLI behavior with eight synthetic Schema.org Recipe responses, mocking only the HTTP transport. It checks imported ingredient text, source, yield, duplicate rejection, CLI nutrition results, and the rendered nutrition labels after a real Astro build. It checks every existing JSON recipe route and the new temporary fixtures. No fixture is added to the committed recipe list. Creator calorie, protein, fat, carbohydrate and alternative portion figures must remain exactly as reported.

The synthetic cases include recognized foods with a fixed four-serving yield, an explicit confirmation of automatic matches, a recognized food plus unquantified salt, an entirely unmatched ingredient, an explicit source-bound measured choice and product, a measured serving on ambiguous declared yield, a stale source binding, and an unresolved serving range. Numbers known for an incomplete recipe must be labeled as subtotals, not complete amounts, and must not receive a Daily Value. The first fixture's 406.5 calories per serving comes from 100 g olive oil at 884 kcal/100g and 200 g dry enriched pasta at 371 kcal/100g, divided by 4; other nutrients may remain unknown. No independent laboratory accuracy is asserted.

## Browser / PDF integration

Install a pinned QA-only Playwright in a temporary directory, and use either system Chromium or the Playwright-managed headless Chromium. On Linux, `pdftotext` and `pdfinfo` from Poppler are needed. Do not add test browser packages to the site's production dependencies.

```sh
qa="$(mktemp -d)"
npm --prefix "$qa" install --no-audit --no-fund playwright@1.57.0
"$qa/node_modules/.bin/playwright" install chromium
PLAYWRIGHT_MODULE="$qa/node_modules/playwright/index.mjs" \
  PRINT_OUTPUT_DIR="$qa/pdfs" node scripts/test-import-workflow.mjs
```

For an existing Chromium binary set `CHROME_PATH=/path/to/chromium`. In disposable containers that cannot launch sandboxed Chromium, set `PRINT_NO_SANDBOX=1`; do not disable the sandbox for an ordinary user's browser. The script serves only the isolated local build, with browser speech-recognition disabled. It opens the actual Nutrition tab, opens the print dialog, selects Nutrition Facts and estimate details, invokes the print action and produces tagged US Letter PDFs. It checks the rendered labels and extracted PDF text, including creator macros, alternate portions, source evidence, unknown values, and the large-print and opt-out options. `BROWSER_RECIPE_IDS=id1,id2` is an optional focused browser debug run; the default verifies every recipe. `KEEP_IMPORT_WORK=1` retains the temporary build for inspection; otherwise the temporary directory is removed. The static assertions always run for all recipes.

The live imported source page and its network transport are not tested; the fixture avoids relying on a third-party recipe or copyrighted text. Browser/PDF verification is QA-only and does not publish or alter recipes. Results distinguish preparation and label estimates from independent laboratory or per-brand accuracy.
