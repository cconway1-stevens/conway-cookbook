import test from 'node:test';
import assert from 'node:assert/strict';
import {bindReviewedImport,calculateReviewedImport} from '../src/lib/import-nutrition-review.mjs';
const id='recipe-qa';
const recipe={ingredients:[{group:'Main',items:['Unknown oil','2 servings QA product']},'salt to taste'],servings:'4 servings',source:{url:'https://example.test/recipe'}};
const review={ingredients:['Unknown oil','2 servings QA product','salt to taste'],servings:'4 servings',
 choices:[{index:0,line:'Unknown oil',fdc:171413,quantity:{kind:'measured',state:'edible',grams:100,method:'Kitchen scale',source:'QA measurement'}}],
 products:{'QA product':{description:'QA product label',source:'https://example.test/label',basisGrams:25,labelServing:'25 g',nutrients:{Calories:100,Fat:10,Sodium:null}}},
 result:{nutrients:{Calories:{low:999999}}}};
const calculate=(manifest,overrides={})=>calculateReviewedImport({recipeId:id,lines:review.ingredients,yieldText:recipe.servings,sourceUrl:recipe.source.url,manifest,...overrides});
const manifest=()=>bindReviewedImport(id,recipe,review);
test('binds exact original ingredients, slug, declared yield and source; recomputes and preserves incomplete amounts',()=>{
 const m=manifest(), r=calculate(m);
 assert.equal(m.result,undefined);
 assert.equal(r.manifestReviewed,true);
 assert.equal(r.nutrients.Calories.low,271);
 assert.equal(r.nutrients.Calories.status,'partial');
 assert.equal(r.parts[0].foodId,'171413');
 assert.equal(r.parts[0].grams,100);
 assert.match(r.parts[0].note,/QA measurement/);
 assert.equal(r.parts[1].source,'https://example.test/label');
 assert.equal(r.omissions[0].line,'salt to taste');
 assert.equal(r.nutrients.Sodium.status,'partial');
});
test('normalized whitespace is tolerated; line changes, sequence changes, slug, yield or URL invalidate the entire manifest',()=>{
 const m=manifest();
 assert.equal(calculate(m,{lines:[' Unknown  oil ',' 2 servings QA product','salt to taste '],yieldText:'4   servings'}).manifestReviewed,true);
 for(const overrides of [{lines:['2 servings QA product','Unknown oil','salt to taste']},{lines:['Unknown oil','3 servings QA product','salt to taste']},{recipeId:'copy'},{yieldText:'5 servings'},{sourceUrl:'https://example.test/other'},{sourceUrl:null}]){
   const r=calculate(m,overrides);assert.equal(r.status,'unreviewed');assert.equal(r.nutrients,undefined);
 }
 const stale=structuredClone(m);stale.controls.choices[0].line='new choice line';
 assert.equal(calculate(stale).status,'unreviewed');
});
test('source-less family recipe binds explicit null and cannot be copied onto a sourced recipe',()=>{
 const local={...recipe};delete local.source;
 const m=bindReviewedImport(id,local,review);
 assert.equal(m.source,null);
 assert.equal(calculate(m,{sourceUrl:null}).manifestReviewed,true);
 assert.equal(calculate(m).status,'unreviewed');
 assert.throws(()=>bindReviewedImport(id,{...local,source:{url:'javascript:bad'}},review));
 assert.throws(()=>bindReviewedImport(id,{...local,source:{url:'https://user:password@example.test/'}},review));
});
test('unused or invalid explicit choice and product evidence fails closed',()=>{
 const options=[
   m=>{m.controls.choices[0].fdc=999999999},
   m=>{m.controls.choices[0].quantity.grams=-1},
   m=>{m.controls.choices[0].grams=100},
   m=>{m.controls.choices[0].quantity.state='retained-fat';m.controls.choices[0].quantity.inputGrams=20},
   m=>{m.controls.products['QA product'].source='javascript:bad'},
   m=>{m.controls.products['QA product'].nutrients.Calories=-5},
   m=>{m.controls.products['Different product']=m.controls.products['QA product']; delete m.controls.products['QA product']},
   m=>{m.controls.products['QA product'].basisGrams=0},
   m=>{m.controls.choices=[];m.controls.products={}},
   m=>{m.result={fake:900}},
 ];
 for(const modify of options){const m=manifest();modify(m);const r=calculate(m);assert.equal(r.status,'unreviewed',JSON.stringify(m));assert.equal(r.nutrients,undefined);}
});
test('legacy grams choice and measured portions are supported; conflicting serving counts fail closed',()=>{
 const r={ingredients:['Unknown oil'],servings:'4',source:{url:'https://example.test/recipe'}};
 const e={ingredients:r.ingredients,servings:'4',choices:[{index:0,line:r.ingredients[0],fdc:171413,grams:100}]};
 const m=bindReviewedImport(id,r,e);
 assert.equal(calculateReviewedImport({recipeId:id,lines:r.ingredients,yieldText:r.servings,sourceUrl:r.source.url,manifest:m}).nutrients.Calories.low,221);
 const measured={...e,batchGrams:400,servingGrams:100};delete measured.servings;
 const bound=bindReviewedImport(id,r,measured);
 assert.equal(calculateReviewedImport({recipeId:id,lines:r.ingredients,yieldText:r.servings,sourceUrl:r.source.url,manifest:bound}).portions,4);
 assert.throws(()=>bindReviewedImport(id,r,{...measured,servingGrams:200}));
 assert.throws(()=>bindReviewedImport(id,r,{...e,servings:'4 servings'}),'exact yield text binding, not semantic guess');
 const ambiguous={...r,servings:'4–6'};
 const b=bindReviewedImport(id,ambiguous,measured);
 assert.equal(calculateReviewedImport({recipeId:id,lines:r.ingredients,yieldText:ambiguous.servings,sourceUrl:r.source.url,manifest:b}).portions,4);
});
test('binder rejects mistaken exports and never trusts any stored calculated output',()=>{
 assert.throws(()=>bindReviewedImport(id,recipe,{...review,ingredients:['Unknown oil']}));
 assert.throws(()=>bindReviewedImport(id,recipe,{...review,source:'https://example.test/wrong'}));
 assert.throws(()=>bindReviewedImport(id,recipe,{...review,servings:'5 servings'}));
 const changed={...review,result:{status:'estimate',nutrients:{Calories:{low:1}}}};
 assert.deepEqual(bindReviewedImport(id,recipe,changed),manifest());
});
test('cooking yield and nutrient-specific retention evidence are reapplied by the common calculator',()=>{
 const r={ingredients:['raw chicken for test'],servings:'4',source:{url:'https://example.test/prep'}};
 const run=(fdc,quantity)=>{
  const exportReview={ingredients:r.ingredients,servings:r.servings,choices:[{index:0,line:r.ingredients[0],fdc,quantity}]};
  const bound=bindReviewedImport(id,r,exportReview);
  return calculateReviewedImport({recipeId:id,lines:r.ingredients,yieldText:r.servings,sourceUrl:r.source.url,manifest:bound});
 };
 const cooked=run(171477,{kind:'cooking-yield',basis:'raw-edible-to-cooked-edible',inputGrams:400,yieldPercent:75,method:'Synthetic test roast',source:'Synthetic test data'});
 assert.equal(cooked.parts[0].grams,300);
 assert.equal(cooked.parts[0].quantityEvidence.cookedGrams,300);
 const retained=run(171077,{kind:'raw-retention',basis:'raw-edible',inputGrams:300,cookedGrams:180,factors:{Protein:80,Fat:50},method:'Synthetic cooking test',source:'Synthetic test data'});
 assert.equal(retained.parts[0].finalGrams,180);
 assert.equal(retained.nutrients.Calories.status,'partial');
 assert.equal(retained.nutrients.Calories.low,null);
});

test('accepting an entirely reviewed automatic result binds its exact source identities and quantities, never cached totals',async()=>{
 const {importNutrition}=await import('../src/lib/import-nutrition.mjs');
 const lines=['100 g olive oil','200 g dry enriched pasta'],yieldText='4 servings';
 const sourceUrl='https://example.test/automatic';
 const actual=importNutrition({lines,yieldText});
 const confirmedMatches=actual.parts.map(p=>({index:p.index,foodId:String(p.foodId),grams:p.grams,basis:p.basis,source:p.source}));
 const original={ingredients:lines,servings:yieldText,source:{url:sourceUrl}};
 const exported={ingredients:lines,servings:yieldText,confirmedMatches,result:{nutrients:{Calories:{low:999999}}}};
 const m=bindReviewedImport('automatic-qa',original,exported);
 assert.equal(m.result,undefined);
 const run=manifest=>calculateReviewedImport({recipeId:'automatic-qa',lines,yieldText,sourceUrl,manifest});
 assert.equal(run(m).nutrients.Calories.low,406.5);
 const changed=structuredClone(m);changed.controls.confirmedMatches[0].grams=101;
 assert.equal(run(changed).status,'unreviewed');
 const partial=['100 g olive oil','salt to taste'];
 const incomplete=importNutrition({lines:partial,yieldText});
 const incompleteMatches=incomplete.parts.map(p=>({index:p.index,foodId:String(p.foodId),grams:p.grams,basis:p.basis,source:p.source}));
 assert.throws(()=>bindReviewedImport('automatic-qa',{...original,ingredients:partial},{ingredients:partial,servings:yieldText,confirmedMatches:incompleteMatches}),/unresolved/);
 assert.throws(()=>bindReviewedImport('automatic-qa',original,{ingredients:lines,servings:yieldText}),/missing explicit review evidence/);
});
