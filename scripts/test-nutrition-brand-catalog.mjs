import test from 'node:test';import assert from 'node:assert/strict';
import {findReviewedBrand,resolveReviewedBrand,reviewedBrandNames} from '../src/lib/nutrition-brand-catalog.mjs';
import {importNutrition} from '../src/lib/import-nutrition.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const run=(line,extra={})=>importNutrition({lines:[line],yieldText:'1',...extra});
const sourceCases=[
 ['Violife Just Like Cheddar Shreds','28 g',100], ['Boursin Garlic & Fine Herbs Cheese','58 g',240],['Swanson Unsalted Chicken Broth','2 cups',20],['Old El Paso Mild Chopped Green Chiles','4 tbsp',20],['Johnsonville Chicken Andouille Rope Sausage','56 g',90],['Jennie-O Chorizo Seasoned Ground Turkey Sausage','70 g',120],["Reed's Premium Ginger Beer",'355 ml',140],['Monin Pure Cane Syrup — 750 mL glass bottle','1/4 fl oz',25],['Ocean Spray Pure Unsweetened Cranberry Juice','1 cup',60],["Kellogg's Rice Krispies original dry cereal",'40 g',150],['Jet-Puffed Mini Marshmallows','30 g',100],['Land O Lakes Unsalted Butter','1 tbsp',100]
];
test('all 12 verified brand products resolve only at exact declared label basis',()=>{
 assert.equal(Object.keys(reviewedBrandNames).length,12);
 for(const [name,quantity,kcal] of sourceCases){
  const found=findReviewedBrand(name);assert.ok(found,name);
  const r=run(`${quantity} ${name}`);assert.equal(r.parts.length,1,name);near(r.nutrients.Calories.low,kcal);assert.equal(r.identityReview[0].identityStatus,'reviewed-brand');assert.equal(r.parts[0].source,found.record.source);
  if(!found.spec.grams)assert.equal(r.parts[0].grams,null,'No density invented');
 }
});
test('ambiguous products and incompatible dimensions are not calculated',()=>{
 for(const line of ['1 cup Boursin','100 g Boursin Black Truffle Cheese','1 tbsp Boursin Garlic & Fine Herbs Cheese','100 g Swanson Unsalted Chicken Broth','2 tbsp Old El Paso Mild Chopped Green Chiles, drained','100 g Old El Paso Mild Chopped Green Chiles','1 cup Ocean Spray Cranberry Juice Cocktail','100 g Violife Cheddar','1 tbsp Monin Pure Cane Syrup','1 tbsp Monin Pure Cane Syrup — 750 mL plastic bottle','1 cup Rice Krispies with milk','1/4 fl oz Monin Pure Cane Syrup — 750 mL glass bottle or honey']){
  const r=run(line);assert.equal(r.parts?.length??0,0,line);
 }
});
test('measured volume and label serving ratios preserve unknowns',()=>{
 const r=run('1/2 cup Violife Just Like Cheddar Shreds');near(r.nutrients.Calories.low,200);near(r.parts[0].grams,56);assert.equal(r.nutrients.Fiber.low,null);
 const x=run('2 servings Swanson Unsalted Chicken Broth');near(x.nutrients.Calories.low,20);assert.equal(x.parts[0].grams,null);assert.equal(x.nutrients.Carbohydrates.status,'range');near(x.nutrients.Carbohydrates.high,2);
});
test('exact supplied evidence overrides built-in label without fuzzy brand substitution',()=>{
 const name='Boursin Garlic & Fine Herbs Cheese';const supplied={description:name,basisGrams:29,labelServing:'29 g',source:'https://example.org/label',nutrients:{Calories:111}};
 const x=run('29 g '+name,{products:{[name]:supplied}});near(x.nutrients.Calories.low,111);assert.equal(x.identityReview[0].identityStatus,'supplied-product');
 const invalid={...supplied,basisGrams:0};assert.equal(run('29 g '+name,{products:{[name]:invalid}}).parts.length,0);
});

test('explicit but missing or unsafe supplied brand evidence cannot fall back to cached package label',()=>{
 const name='Boursin Garlic & Fine Herbs Cheese';
 assert.equal(run('29 g '+name,{products:{[name]:null}}).parts.length,0);
 assert.equal(run('29 g '+name,{products:{[name]:{description:name,basisGrams:29,source:'javascript:alert(1)',nutrients:{Calories:111}}}}).parts.length,0);
});
