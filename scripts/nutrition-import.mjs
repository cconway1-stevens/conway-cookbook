import {readFileSync} from 'node:fs';
import {importNutrition} from '../src/lib/import-nutrition.mjs';
const recipe=JSON.parse(readFileSync(process.argv[2]??0,'utf8'));
const lines=recipe.ingredients.flatMap(g=>typeof g==='string'?[g]:g.items);
const result=importNutrition({lines,yieldText:String(recipe.servings??''),products:recipe.products,
  choices:recipe.choices,dataset:recipe.dataset,moisturePercent:recipe.moisturePercent,batchGrams:recipe.batchGrams,servingGrams:recipe.servingGrams});
console.log(JSON.stringify(result,null,2));
if (result.reason || result.omissions?.length) process.exitCode=2;
