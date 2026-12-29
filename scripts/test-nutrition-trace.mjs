import test from 'node:test';
import assert from 'node:assert/strict';
import {importNutrition} from '../src/lib/import-nutrition.mjs';
import {calorieContributionSummary} from '../src/lib/nutrition-calorie-sources.mjs';
test('calorie source groups merge repeated lines, retain unrounded values, use actual full totals or labeled known subtotals only',()=>{
 const parts=[{name:'oil',calories:10},{name:'rice',calories:20},{name:'oil',calories:5}];
 const r=calorieContributionSummary(parts,35);
 assert.equal(r.calorieBreakdownStatus,'complete');assert.equal(r.calorieBreakdownTotal,35);
 assert.equal(r.calorieSources.length,2);assert.equal(r.calorieSources[1].calories,15);
 assert.ok(Math.abs(r.calorieSources.reduce((a,b)=>a+b.share,0)-100)<1e-9);
 for(const t of [null,510,34.9])assert.equal(calorieContributionSummary(parts,t).calorieBreakdownStatus,'partial');
 assert.equal(calorieContributionSummary([...parts,{name:'unknown',calories:null}],35).calorieBreakdownStatus,'partial');
 assert.equal(calorieContributionSummary([{name:'unknown',calories:null}]).calorieBreakdownStatus,'unavailable');
});
test('USDA source operands reproduce the actual per-serving calculated contribution',()=>{
 const p=importNutrition({lines:['100 g olive oil'],yieldText:'4 servings'}).parts[0],t=p.calculation,n=t.nutrients.Calories;
 assert.deepEqual([t.grams,t.sourceBasisGrams,t.scale,t.divisor],[100,100,1,4]);
 assert.equal(n.sourceLow,884);assert.equal(n.sourceLow*t.scale*n.retention/t.divisor,p.contributions.Calories.low);
 assert.equal(t.nutrients['Added Sugar'].status,'source-unavailable');
});
test('product label serving basis is traced; unreported nutrients remain unavailable',()=>{
 const p=importNutrition({lines:['2 servings QA product'],yieldText:'4',products:{'QA product':{description:'QA',source:'https://example.test/label',basisGrams:25,labelServing:'25 g',nutrients:{Calories:100}}}}).parts[0],t=p.calculation;
 assert.deepEqual([t.grams,t.sourceBasisGrams,t.sourceLabelServing,t.labelServings,t.scale,t.divisor],[50,25,'25 g',2,2,4]);
 assert.equal(t.nutrients.Calories.sourceLow*t.scale/t.divisor,50);
 assert.equal(t.nutrients.Protein.status,'source-unavailable');
});
test('retention evidence is explicit; missing factors are not imputed',()=>{
 const p=importNutrition({lines:['test chicken'],yieldText:'4',choices:[{index:0,line:'test chicken',fdc:171077,quantity:{kind:'raw-retention',basis:'raw-edible',inputGrams:300,cookedGrams:180,factors:{Protein:80,Fat:50},method:'QA synthetic',source:'QA data'}}]}).parts[0],t=p.calculation,n=t.nutrients.Protein;
 assert.equal(n.retention,.8);assert.equal(n.sourceLow*t.scale*n.retention/t.divisor,p.contributions.Protein.low);
 assert.equal(t.nutrients.Calories.status,'retention-unavailable');
});
