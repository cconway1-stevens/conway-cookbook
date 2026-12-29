// Rough PDF extraction, never treat missing lines or nutrient subtotals as full estimates.
import va from '../recipes/fixtures/va-100-reference.json' with {type:'json'};
import {importNutrition} from '../../src/lib/import-nutrition.mjs';
import assert from 'node:assert/strict';
const results=va.recipes.map(x=>importNutrition({lines:x.ingredients_rough,yieldText:x.yield}));
const matched=results.reduce((s,x)=>s+new Set((x.parts??[]).map(p=>p.index)).size,0);
const total=va.recipes.reduce((s,x)=>s+x.ingredients_rough.length,0);
const complete=results.filter(x=>x.parts?.length && !x.omissions.length).length;
console.log('VA rough extraction:',matched,'of',total,'lines matched,',complete,'of',results.length,'recipes with all lines matched.');
assert.equal(results.length,100);
for(const r of results)if(r.omissions?.length)assert.equal(r.nutrients.Calories.status,'partial');
assert.equal(total,903);
assert.ok(matched>=270,'Review reduced ingredient coverage');
