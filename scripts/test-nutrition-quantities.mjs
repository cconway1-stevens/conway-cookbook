import test from 'node:test';
import assert from 'node:assert/strict';
import {importNutrition} from '../src/lib/import-nutrition.mjs';
import index from '../src/data/sr-import.json' with {type:'json'};
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' vs '+b);
const value=(id,key)=>index.foods[id][1][index.keys.indexOf(key)];
const run=(fdc,quantity,opts={})=>importNutrition({
  lines:['ingredient requiring review'],yieldText:'4',choices:[{index:0,line:'ingredient requiring review',fdc,quantity}],...opts
});
const measured=(state,grams,extra={})=>({kind:'measured',state,grams,source:'Test kitchen measured weight',method:'Weighed actual edible amount',...extra});
test('measured drained mass, chosen cooked edible profile and retained fat never use package or starting weight',()=>{
  // Synthetic measured quantities for arithmetic checks, not normative yield values.
  const corn=run(169214,measured('drained-edible',250,{inputGrams:400}));
  near(corn.parts[0].grams,250);near(corn.nutrients.Calories.low,value(169214,'Calories')*2.5/4);
  assert.equal(corn.parts[0].quantityEvidence.inputGrams,400);
  const oil=run(171413,measured('retained-fat',7,{inputGrams:20}));
  near(oil.nutrients.Fat.low,value(171413,'Fat')*.07/4);
  near(oil.nutrients.Calories.low,value(171413,'Calories')*.07/4);
  assert.equal(run(171077,measured('cooked-edible',100)).status,'unreviewed');
  assert.equal(run(171477,measured('raw-edible',100)).status,'unreviewed');
  assert.equal(run(171413,measured('retained-fat',21,{inputGrams:20})).status,'unreviewed');
  assert.equal(run(169214,measured('drained-edible',410,{inputGrams:400})).status,'unreviewed');
  assert.equal(run(171077,measured('retained-fat',5)).status,'unreviewed');
  assert.equal(run(171077,measured('drained-edible',5)).status,'unreviewed');
});
test('cooking yield converts raw grams to selected cooked grams, not retained nutrients',()=>{
  const q={kind:'cooking-yield',basis:'raw-edible-to-cooked-edible',inputGrams:400,yieldPercent:75,method:'Roasted; synthetic test yield',source:'Test fixture, not a recommended yield'};
  const r=run(171477,q);
  near(r.parts[0].grams,300);
  near(r.nutrients.Protein.low,value(171477,'Protein')*3/4);
  near(r.nutrients.Fat.low,value(171477,'Fat')*3/4);
  assert.equal(r.parts[0].quantityEvidence.cookedGrams,300);
  assert.equal(run(171077,q).status,'unreviewed');
  assert.equal(run(171477,{...q,source:''}).status,'unreviewed');
  assert.equal(run(171477,{...q,yieldPercent:0}).status,'unreviewed');
  assert.equal(run(171477,q,{moisturePercent:-20,servingGrams:100,yieldText:''}).status,'unreviewed');
  // Water absorption can legitimately produce >100% mass yield.
  const rice=run(168878,{...q,inputGrams:100,yieldPercent:270,method:'Boiled; synthetic test yield'});
  near(rice.parts[0].grams,270);
  near(rice.nutrients.Calories.low,value(168878,'Calories')*2.7/4);
});
test('raw true retention applies only explicit nutrient factors, missing factors remain unknown',()=>{
  // Explicit synthetic factors exercise the USDA true-retention equation.
  // They are not claims about the actual nutrient retention of a dish.
  const q={kind:'raw-retention',basis:'raw-edible',inputGrams:300,cookedGrams:180,
    factors:{Protein:80,Fat:50,Sodium:0},method:'Synthetic measured cooking test',
    source:'Test fixture (formula: https://www.ars.usda.gov/ARSUserFiles/80400525/Data/retn/retn06.pdf)'};
  const r=run(171077,q,{batchGrams:180,servingGrams:45});
  near(r.parts[0].grams,300);near(r.parts[0].finalGrams,180);
  near(r.nutrients.Protein.low,value(171077,'Protein')*3*.8/4);
  near(r.nutrients.Fat.low,value(171077,'Fat')*3*.5/4);
  near(r.nutrients.Sodium.low,0);
  assert.equal(r.nutrients.Calories.status,'partial');
  assert.equal(r.nutrients.Calories.low,null);
  assert.equal(r.finalGrams,180);assert.equal(r.servingGrams,45);
  assert.equal(run(171477,q).status,'unreviewed');
  assert.equal(run(171077,q,{dataset:'survey'}).status,'unreviewed');
  assert.equal(run(171077,{...q,factors:{Fat:110}}).status,'unreviewed');
  assert.equal(run(171077,{...q,factors:{Unknown:50}}).status,'unreviewed');
  assert.equal(run(171077,q,{yieldText:'',moisturePercent:-40,servingGrams:45}).status,'unreviewed');
});
test('a documented tablespoon scales to a teaspoon without estimated density or duplicate portion scaling',()=>{
  const r=importNutrition({lines:['1 tsp maple syrup'],yieldText:'1'});
  near(r.parts[0].grams,20/3);
  near(r.nutrients.Calories.low,value(169661,'Calories')*(20/3)/100);
  assert.match(r.parts[0].basis,/tbsp/);
});
test('measured fractional servings tolerate representation error, not inconsistent yields; invalid weights fail closed',()=>{
  const r=importNutrition({lines:['100 g olive oil'],batchGrams:.3,servingGrams:.1,yieldText:'3'});
  near(r.portions,3);near(r.nutrients.Calories.low,884/3);
  assert.equal(importNutrition({lines:['100 g olive oil'],batchGrams:900,servingGrams:100,yieldText:'8'}).status,'unreviewed');
  assert.equal(run(171413,measured('retained-fat',NaN)).status,'unreviewed');
  assert.equal(run(171413,measured('retained-fat',1e308)).status,'unreviewed');
  assert.equal(importNutrition({lines:['100 g olive oil'],yieldText:'0.00000000000000000001',moisturePercent:1e308,servingGrams:100}).status,'unreviewed');
});

test('CLI accepts evidence-bound measured weights and reports them in output provenance',async()=>{
  const {spawnSync}=await import('node:child_process');
  const input={ingredients:['canned corn, drained'],batchGrams:250,servingGrams:125,choices:[{index:0,line:'canned corn, drained',fdc:169214,quantity:measured('drained-edible',250,{inputGrams:400})}]};
  const result=spawnSync(process.execPath,['scripts/nutrition-import.mjs'],{input:JSON.stringify(input),encoding:'utf8',timeout:10000});
  assert.equal(result.status,0,result.stderr);
  const r=JSON.parse(result.stdout);
  assert.equal(r.parts[0].quantityEvidence.state,'drained-edible');
  assert.deepEqual(r.yieldEvidence,{kind:'caller-supplied-finished-weight',batchGrams:250,servingGrams:125});
  near(r.nutrients.Calories.low,value(169214,'Calories')*1.25);
});
