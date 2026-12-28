import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { reportedNutrition } from '../src/lib/nutrition-creator.mjs';
const reviews = JSON.parse(readFileSync(new URL('../src/data/creator-nutrition.json', import.meta.url)));
const root = new URL('../src/content/recipes/', import.meta.url);
test('creator-reported values match the exact current ingredient list, portion count and source', () => {
  const files = readdirSync(root,{recursive:true}).filter(p=>p.endsWith('.json'));
  const byId = Object.fromEntries(files.map(p=>[p.split('/').pop().replace(/\.json$/,''),JSON.parse(readFileSync(new URL(p,root)))]));
  for(const [id,review] of Object.entries(reviews)){
    const recipe = byId[id];
    assert.ok(recipe,id);
    const lines = recipe.ingredients.flatMap(g=>typeof g==='string'?[g]:g.items);
    assert.ok(reportedNutrition(id,lines,recipe.servings,recipe.source.url,reviews),id);
    assert.equal(reportedNutrition(id,[...lines,'different ingredient'],recipe.servings,recipe.source.url,reviews),null);
    assert.equal(reportedNutrition(id,lines,'123',recipe.source.url,reviews),null);
    assert.equal(reportedNutrition(id,lines,recipe.servings,'https://example.com/',reviews),null);
    for(const p of review.portions) for(const [k,v] of Object.entries(p)) assert.ok(Number.isFinite(v)&&v>=0,k);
  }
  assert.deepEqual(reviews['shrimp-sausage-jambalaya'].portions,[{portions:6,calories:347,protein:30,fat:11,carbs:30},{portions:4,calories:521,protein:45,fat:16,carbs:45}]);
  assert.deepEqual(reviews['italian-chicken-orzo-bake'].portions,[{portions:6,calories:467,protein:45,fat:14,carbs:41},{portions:4,calories:701,protein:67,fat:21,carbs:62}]);
  assert.deepEqual(reviews['chicken-shawarma-bowls'].portions,[{portions:4,calories:496,protein:42,fat:16,carbs:47}]);
  assert.deepEqual(reviews['creamy-chicken-pasta-alla-vodka'].portions,[{portions:6,calories:476,protein:48,fat:16,carbs:36}]);
  assert.deepEqual(reviews['sweet-potato-chorizo-breakfast-bake'].portions,[{portions:6,calories:419,protein:27,fat:19,carbs:32}]);
  assert.deepEqual(reviews['marry-me-chicken-pasta'].portions,[{portions:6,calories:510,protein:41,fat:21,carbs:37}]);
  assert.deepEqual(reviews['roasted-street-corn-chicken-pasta'].portions,[{portions:6,calories:528,protein:51,fat:13,carbs:54}]);
});
