import {importNutrition} from '../src/lib/import-nutrition.mjs';
import {calculateReviewedImport} from '../src/lib/import-nutrition-review.mjs';
import importReviews from '../src/data/import-nutrition-reviews.json' with {type:'json'};
import { readFileSync,readdirSync } from 'node:fs';
import { generateReviewedNutrition,adaptUSDAReview } from '../src/lib/reviewed-nutrition-generator.mjs';
import { independentNutrition } from '../src/lib/nutrition-provenance.mjs';
import { nutritionInput } from '../src/lib/nutrition-input.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const review=read('../src/data/ingredient-nutrition-review.json'),data=read('../src/data/ingredient-nutrient-sources.json'),
creator=read('../src/data/creator-nutrition.json'),old=read('../src/data/usda-recipe-review.json'),oldLegacy=read('../src/data/usda-nutrient-data.json'),oldSurvey=read('../src/data/usda-fndds-data.json'),oldData={...oldLegacy,foods:{...oldLegacy.foods,...oldSurvey.foods},portions:{...oldLegacy.portions,...oldSurvey.portions}},addedSugar=read('../src/data/usda-added-sugar-review.json');
const root=new URL('../src/content/recipes/',import.meta.url);
const flatten=r=>r.ingredients.flatMap(g=>typeof g==='string'?[g]:g.items);
const files=readdirSync(root,{recursive:true}).filter(p=>p.endsWith('.json'));
const args=process.argv.slice(2);
const target=args.find(x=>!x.startsWith('--'));
const output=[];
for(const path of files){
 const id=path.split('/').pop().replace(/\.json$/,''),recipe=JSON.parse(readFileSync(new URL(path,root),'utf8'));
 if(target&&target!==id)continue;
 const lines=flatten(recipe),yieldText=recipe.servings.trim();
 let res;
 if(Object.hasOwn(importReviews,id)&&!creator[id])res=calculateReviewedImport({recipeId:id,lines,yieldText,sourceUrl:recipe.source?.url??null,manifest:importReviews[id]});
 else if(review[id])res=generateReviewedNutrition({lines,yieldText,review:review[id],data});
 else if(old[id]){const a=adaptUSDAReview(old[id],oldData,addedSugar);res=generateReviewedNutrition({lines,yieldText,...a});}
 else{
  // The generator runs every recipe even when no reviewed map exists; existing independently reviewed snapshots are NOT copied into its inputs.
  res=importNutrition({lines,yieldText});
  try{const s=read('../src/data/nutrition/'+id+'.json');res.legacyVerified=independentNutrition(id,s)&&s.fingerprint===nutritionInput(lines,yieldText,recipe.nutritionAs).fingerprint;}catch{}
 }
 const entry={id,status:res.status,reason:res.reason??null,legacyVerified:res.legacyVerified??false,creatorReported:creator[id]?.portions??null,
 complete:Object.entries(res.nutrients??{}).filter(([,n])=>n.status!=='partial').map(([k])=>k),
 partial:Object.entries(res.nutrients??{}).filter(([,n])=>n.status==='partial').map(([k])=>k),
 omissions:res.omissions??[],result:res};
 output.push(entry);
}
if(!output.length)throw new Error('Recipe not found: '+target);
if(args.includes('--template')){if(!target)throw new Error('Specify recipe ID');const p=files.find(p=>p.endsWith(target+'.json')),r=JSON.parse(readFileSync(new URL(p,root),'utf8'));console.log(JSON.stringify({yield:r.servings.trim(),portions:[],assumptions:'Review direct-source ingredients and quantities first.',items:flatten(r).map(line=>({line,kind:'unresolved',omitted:'Awaiting source/quantity review'}))},null,2));}
else if(args.includes('--json'))console.log(JSON.stringify(output,null,2));
else{
 for(const e of output)console.log(`${e.id}: ${e.status}; ${e.complete.length} complete, ${e.partial.length} incomplete; ${e.legacyVerified?'legacy independently verified label retained; ':''}${e.omissions.filter(i=>i.kind==='unresolved').map(i=>i.line+': '+i.reason).join('; ')}`);
 console.log('Recipes processed:',output.length);
}

if(args.includes('--check')){
 const failures=output.filter(e=>e.status==='unreviewed'||(e.result.automatic&&!e.result.manifestReviewed)).map(e=>e.id);
 const ids=new Set(files.map(path=>path.split('/').pop().replace(/\.json$/,'')));
 for(const id of Object.keys(importReviews))if((!target||target===id)&&(!ids.has(id)||creator[id]))failures.push(id+' (orphaned or creator-owned import review)');
 if(failures.length){console.error('Nutrition review needed for: '+failures.join(', '));process.exitCode=1}
 else console.log('Verified every selected recipe has current reviewed inputs (uncertainty stays explicit).')
}
