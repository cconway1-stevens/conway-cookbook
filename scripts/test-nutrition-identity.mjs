import test from 'node:test';
import assert from 'node:assert/strict';
import {recognizeIdentity,suggestIdentity,REVIEWED_IDENTITY_ALIASES} from '../src/lib/nutrition-identity.mjs';
import {importNutrition} from '../src/lib/import-nutrition.mjs';
import index from '../src/data/sr-import.json' with {type:'json'};
const run=(lines,extra={})=>importNutrition({lines,yieldText:'1',...extra});
test('explicit general synonyms bind to published IDs and form-specific portion weights',()=>{
 const r=run(['1/4 cup chopped fresh cilantro','1 tablespoon fresh basil, chopped','1 cup diced celery','1 tablespoon ground flaxseed','1 tablespoon Worcestershire sauce','1 cup chopped peeled cucumber']);
 assert.deepEqual(r.parts.map(p=>p.foodId),['169997','172232','169988','169414','171610','169225']);
 assert.deepEqual(r.parts.map(p=>p.grams),[4,2.65,101,7,17,133]);
 assert.equal(r.identityReview.length,6);assert.ok(r.identityReview.every(x=>x.applied));
 for(const [name,record] of Object.entries(REVIEWED_IDENTITY_ALIASES)){
  assert.ok(index.foods[record.id],name);assert.equal(recognizeIdentity(name).id,record.id,name);
 }
});
test('ambiguous source, brand, preparation and quantity never contribute',()=>{
 const invalid=['1 cup chicken','2 tbsp ground cumin','1 tsp baking powder','1 g cooked raw chicken breast','100 g MysteryBrand no salt tomato paste','100 g canned black beans drained','1 cup grated or shredded parmesan cheese','1 g butter or oil','1 tbsp salt','1 cup roasted salted walnuts','1 cup cucumber','1 g unknownBrand soy sauce','1 large shallot'];
 const r=run(invalid);
 assert.equal(r.parts.length,0);assert.equal(r.nutrients.Calories.low,null);assert.equal(r.identityReview.length,invalid.length);
 assert.ok(r.identityReview.every(x=>!x.applied));
 assert.equal(recognizeIdentity('ground cumin').status,'conditional');
 assert.equal(suggestIdentity('ground cumin').candidates[0].fdc,'170923');
 assert.ok(suggestIdentity('MysteryBrand no salt tomato paste').candidates.length);
 assert.ok(r.identityReview[1].candidates.length);
});
test('exact brand catalog is opt-in and unknown brand does not inherit a generic estimate',()=>{
 const product={description:'Example Brand A sauce',source:'https://example.org/label',basisGrams:30,labelServing:'30 g',nutrients:{Calories:50}};
 const r=run(['60 g Example Brand A sauce','60 g Example Brand B sauce'],{products:{'Example Brand A sauce':product}});
 assert.equal(r.parts.length,1);assert.equal(r.parts[0].foodId,'product:example brand a sauce');assert.equal(r.identityReview[0].identityStatus,'supplied-product');assert.equal(r.identityReview[1].applied,false);
 assert.equal(r.nutrients.Calories.status,'partial');assert.equal(r.nutrients.Calories.low,100);
 assert.equal(run(['60 g Example Brand A sauce']).parts.length,0);
});
test('matched identity with unverified volume cannot create nutrition; manual choice is explicit',()=>{
 const line='1 cup plain nonfat Greek yogurt';
 const r=run([line]);assert.equal(r.parts.length,0);assert.equal(r.identityReview[0].identityId,'170894');assert.ok(r.identityReview[0].candidates.length);
 const selected=run([line],{choices:[{index:0,line,fdc:170894,grams:245}]});assert.equal(selected.parts[0].grams,245);assert.equal(selected.identityReview[0].identityStatus,'manual-confirmed');
});

test('bare names with differing source preparation states require selection',()=>{
 const r=run(['100 g tempeh','100 g wasabi','100 g Tempeh, cooked']);
 assert.deepEqual(r.parts.map(p=>p.foodId),['172467']);
 assert.equal(r.identityReview[0].identityStatus,'conditional');
 assert.deepEqual(new Set(r.identityReview[0].candidates.map(c=>c.fdc)),new Set(['174272','172467']));
 assert.equal(r.identityReview[1].applied,false);
});

test('supplied exact product label requires safe source and valid declared nutrient amounts',()=>{
 const lines=['60 g Example brand cereal'],yieldText='2';
 const product={description:'Example brand cereal',source:'https://example.org/cereal-label',basisGrams:30,nutrients:{Calories:100,Protein:5}};
 const calc=()=>importNutrition({lines,yieldText,products:{'Example brand cereal':product}});
 assert.equal(calc().nutrients.Calories.low,100);
 product.source='javascript:alert(1)';assert.equal(calc().omissions.length,1);
 product.source='https://example.org/cereal-label';product.nutrients.Protein=-5;assert.equal(calc().omissions.length,1);
 product.nutrients.Protein=5;
 assert.equal(importNutrition({lines:['60 g Different brand cereal'],yieldText,products:{'Example brand cereal':product}}).omissions.length,1);
});

test('all new aliases retain their pinned exact USDA record and declared portion evidence',async()=>{
 const {readFileSync}=await import('node:fs');
 const evidence=JSON.parse(readFileSync(new URL('../benchmarks/ingredient-identity/aliases-evidence.json',import.meta.url)));
 assert.deepEqual(Object.keys(REVIEWED_IDENTITY_ALIASES).sort(),Object.keys(evidence).sort());
 for(const [name,record] of Object.entries(REVIEWED_IDENTITY_ALIASES)){
  const e=evidence[name];
  assert.equal(e.id,record.id,name);assert.equal(e.description,index.foods[record.id][0],name);
  assert.equal(e.source,'https://fdc.nal.usda.gov/food-details/'+record.id+'/nutrients');
  assert.deepEqual(e.portions,record.portions,name);
  for(const [unit,portion] of Object.entries(record.portions??{})){
   const [id,grams,amount=1]=portion,p=e.portionEvidence[unit];
   assert.equal(String(p.id),String(id),name);assert.equal(p.fdc_id,record.id,name);
   assert.equal(Number(p.gram_weight),grams,name);assert.equal(Number(p.amount),amount,name);
  }
 }
});
