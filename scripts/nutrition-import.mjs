import {readFileSync} from 'node:fs';
import {basename,resolve,sep} from 'node:path';
import {importNutrition} from '../src/lib/import-nutrition.mjs';
import {calculateReviewedImport} from '../src/lib/import-nutrition-review.mjs';
import creator from '../src/data/creator-nutrition.json' with {type:'json'};
import importReviews from '../src/data/import-nutrition-reviews.json' with {type:'json'};
const file=process.argv[2];
const recipe=JSON.parse(readFileSync(file??0,'utf8'));
const lines=recipe.ingredients.flatMap(g=>typeof g==='string'?[g]:g.items);
const yieldText=String(recipe.servings??'');
const recipePath=resolve('src/content/recipes');
const inCookbook=!!file&&resolve(file).startsWith(recipePath+sep)&&file.endsWith('.json');
const recipeId=inCookbook?basename(file,'.json'):undefined;
const hasReview=recipeId&&!Object.hasOwn(creator,recipeId)&&Object.hasOwn(importReviews,recipeId);
const result=hasReview
  ? calculateReviewedImport({recipeId,lines,yieldText,sourceUrl:recipe.source?.url??null,manifest:importReviews[recipeId]})
  : inCookbook ? importNutrition({lines,yieldText}) : importNutrition({lines,yieldText,products:recipe.products,
    choices:recipe.choices,dataset:recipe.dataset,moisturePercent:recipe.moisturePercent,batchGrams:recipe.batchGrams,servingGrams:recipe.servingGrams});
console.log(JSON.stringify(result,null,2));
if (result.reason || result.omissions?.length) process.exitCode=2;
