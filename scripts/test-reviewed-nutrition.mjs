import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {generateReviewedNutrition} from '../src/lib/reviewed-nutrition-generator.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));const reviews=read('../src/data/ingredient-nutrition-review.json'),foods=read('../src/data/ingredient-nutrient-sources.json'),creator=read('../src/data/creator-nutrition.json');
test('all creator recipes independently reviewed with unchanged exact creator macro values',()=>{assert.equal(Object.keys(creator).length,7);
for(const[id,c]of Object.entries(creator)){const r=reviews[id],recipe=read('../src/content/recipes/'+id+'.json'),lines=recipe.ingredients.flatMap(g=>typeof g==='string'?[g]:g.items);assert.deepEqual(lines,c.lines);assert.equal(r.source,c.source.url);for(const p of c.portions){const v=generateReviewedNutrition({lines,yieldText:recipe.servings,review:r,data:foods,portionCount:p.portions});assert.notEqual(v.status,'unreviewed');assert.equal(v.portions,p.portions);assert.ok(v.nutrients.Sodium.low>0);}assert.equal(generateReviewedNutrition({lines:[...lines,'changed'],yieldText:recipe.servings,review:r,data:foods}).status,'unreviewed');}});
test('partial subtotal is not total; label interval and weight conversion work',()=>{const data={units:{Sodium:'mg',Sugar:'g',Fat:'g'},foods:{a:{basisGrams:100,nutrients:{Sodium:100,Fat:0}},b:{labelServing:'one serving',nutrients:{Sodium:100,Sugar:{min:0,max:1},Fat:2}}},portions:{}};const review={yield:'2',portions:[2],items:[{line:'1 oz a',components:[{id:'a',mass:{amount:1,unit:'oz'}}]},{line:'2 servings b',components:[{id:'b',labelServings:2}]}]};const v=generateReviewedNutrition({lines:review.items.map(i=>i.line),yieldText:'2',review,data});assert.equal(v.nutrients.Sugar.status,'partial');assert.equal(v.nutrients.Sugar.high,1);assert.equal(v.nutrients.Fat.low,2);assert.ok(Math.abs(v.nutrients.Sodium.low-114.1747615625)<1e-8);});

test('ingredient contributions sum exactly to the per-serving totals',()=>{for(const [id,r] of Object.entries(reviews)){const v=generateReviewedNutrition({lines:r.items.map(i=>i.line),yieldText:r.yield,review:r,data:foods});for(const [key,n] of Object.entries(v.nutrients)){const known=v.parts.map(p=>p.contributions[key]?.low).filter(x=>x!==null&&x!==undefined);if(!known.length)assert.equal(n.low,null);else assert.ok(Math.abs(known.reduce((a,b)=>a+b,0)-n.low)<1e-8,id+' '+key);}}});

test('FPID model zero retains source evidence separate from FDC chemistry and does not change reported macros',()=>{
  const id='creamy-chicken-pasta-alla-vodka',review=reviews[id];
  const v=generateReviewedNutrition({lines:review.items.map(i=>i.line),yieldText:review.yield,review,data:foods});
  const tomato=v.parts.find(p=>p.foodId===170459);
  assert.ok(tomato);assert.equal(tomato.contributions['Added Sugar'].low,0);
  assert.equal(tomato.addedSugarFPID.ndbCode,11546);assert.equal(tomato.addedSugarFPID.notMeasured,true);
  const shallot=v.parts.find(p=>p.foodId===170499);assert.equal(shallot.grams,28);assert.match(shallot.note,/Conditional/);
  assert.equal(shallot.addedSugarFPID,null);
  assert.equal(v.nutrients['Added Sugar'].status,'partial');
});
