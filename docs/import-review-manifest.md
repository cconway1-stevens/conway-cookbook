# Attach an offline nutrition review to a cookbook recipe

The shared calculator's offline export can now be saved as review **inputs** for any sourced import or original family recipe. The published label is calculated again from those inputs using the current calculator. Exported totals and cached results are never used.

1. Import or write the recipe as usual. Open the offline nutrition calculator and enter its ingredient lines in the same order, with the same declared servings.
2. Inspect automatic food matches; explicitly choose the correct USDA food and edible weight for uncertain lines. Preserve the ingredient's preparation state, measurement method and evidence. A supplied product label must be the exact named product with a complete source URL, a positive gram basis, and known nutrient amounts; unavailable nutrients may remain null. Check portions and unresolved ingredients. Export the review JSON. If every ingredient is already resolved, the explicit “I reviewed every matched food and quantity” checkbox saves the exact source identity and amount for each matched component; it never marks unresolved inputs complete. The binder rechecks those matches, so any later identity or amount change invalidates the confirmation.
3. From the repository root, inspect the bound report:

   ```sh
   node scripts/bind-import-review.mjs src/content/recipes/example.json ~/Downloads/recipe-nutrition.json
   ```

4. After reviewing the evidence, explicitly save it and validate:

   ```sh
   node scripts/bind-import-review.mjs src/content/recipes/example.json ~/Downloads/recipe-nutrition.json --save
   node scripts/nutrition-import.mjs src/content/recipes/example.json
   node scripts/generate-recipe-labels.mjs example --check
   STATIC_ONLY=1 node scripts/test-import-workflow.mjs
   ```

The registry is `src/data/import-nutrition-reviews.json`. Each record binds the exact recipe slug, normalized whitespace-only ingredient text and order, exact normalized declared yield, and exact recipe source URL (HTTPS), or explicit null for a source-less family recipe. When the export supplies a source URL, that source must match; older offline exports do not carry one, so the explicit binder records the recipe being reviewed. A revised recipe, changed source, changed yield, invalid quantity or unapplied product choice invalidates its review; the label is then left unavailable until reviewed again. No fuzzy identity or quantity changes are introduced by binding.

For a weight-based review, explicit measured batch/portion weights can resolve an ambiguous declared yield; if a numeric yield was declared, the measured ratio must agree. The calculated portion basis is disclosed rather than presumed. For a creator-reported recipe, the existing creator macros remain authoritative and the binder refuses to replace them; use the separate ingredient supplement review process.

A review can still have unknown ingredients or nutrient amounts; its known subtotal is not a complete total, and the UI/PDF preserve those uncertainties. A partial CLI calculation returns exit 2 (review needed), while a current validated manifest can pass the provenance check with incomplete amounts explicitly marked. This is not a laboratory or FDA-approved label claim.

The manifest contains no cached output and no recipe-specific nutrient tuning. The site build and CLI both invoke the shared calculator from the same controls. Standard and large-print PDFs include the relevant source food IDs, product source links and measured quantity evidence.
