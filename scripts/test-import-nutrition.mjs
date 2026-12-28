import test from 'node:test';
import assert from 'node:assert/strict';
import {importNutrition} from '../src/lib/import-nutrition.mjs';
import {nutritionInput} from '../src/lib/nutrition-input.mjs';
import controls from '../benchmarks/mixed/controls.json' with {type:'json'};
import labels from '../benchmarks/packaged-foods/fixtures/usda-label-holdout.json' with {type:'json'};
import {calculateUSDA} from '../src/lib/nutrition-usda.mjs';
import reviews from '../src/data/usda-recipe-review.json' with {type:'json'};
import legacy from '../src/data/usda-nutrient-data.json' with {type:'json'};
const near=(x,y)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-6,x+' vs '+y);
const run=(lines,yieldText='1')=>importNutrition({lines,yieldText});

test('27 weighted controls exercise raw/cooked selection, conversion and serving math',()=>{
  assert.equal(controls.length,27);
  for(const c of controls){
    const r=run([c.input],c.servings+' servings');
    assert.equal(r.parts[0].foodId,String(c.expected_fdc));
    near(r.parts[0].grams,c.expected_batch_g);
    for(const [name,value] of Object.entries(c.expected_per_serving))near(r.nutrients[name].low,value);
  }
});

test('100 distinct USDA branded labels scale by stated mass and label servings',()=>{
  assert.equal(new Set(labels.rows.map(r=>r.fdc_id)).size,100);
  for(const row of labels.rows){
    assert.equal(row.serving_size_unit,'g');
    const grams=Number(row.serving_size);
    const product={description:row.description,basisGrams:grams,labelServing:grams+' g',
      source:'https://fdc.nal.usda.gov/food-details/'+row.fdc_id+'/nutrients',
      nutrients:Object.fromEntries(Object.entries(row.nutrients).map(([k,n])=>[k,n*grams/100]))};
    const name='fdc-'+row.fdc_id;
    for(const line of ['100 g '+name,'3 servings '+name]){
      const r=importNutrition({lines:[line],yieldText:'2',products:{[name]:product}});
      const mass=line.startsWith('100')?100:3*grams;
      near(r.parts[0].grams,mass);
      for(const n of ['Calories','Protein','Fat','Carbohydrates','Sodium'])
        near(r.nutrients[n].low,row.nutrients[n]*mass/200);
    }
  }
});

test('unresolved yields never default to one, fractional and measured portions scale once',()=>{
  const lines=['100 g olive oil'];
  for(const y of ['0','4–6','4 to 6','','8 cookies','as needed']){
    assert.equal(nutritionInput(lines,y).servings,null);
    assert.equal(run(lines,y).status,'unreviewed');
  }
  near(run(lines,'2.5 portions').nutrients.Calories.low,884/2.5);
  near(importNutrition({lines,batchGrams:900,servingGrams:150}).nutrients.Calories.low,884/6);
  assert.equal(importNutrition({lines,batchGrams:900,servingGrams:150,yieldText:'5'}).status,'unreviewed');
  near(run(['0.2 kg olive oil'],'serves 4').nutrients.Calories.low,442);
});

test('ambiguous food and drainage stay incomplete, repeated occurrences remain distinct',()=>{
  const r=run(['  ½   tablespoon olive oil ','½ tablespoon olive oil','2 cans corn, drained','1 tsp kosher salt','2 lb chicken','spray as needed']);
  assert.deepEqual(r.parts.map(p=>p.index),[0,1]);
  assert.equal(r.omissions.length,4);
  assert.equal(r.nutrients.Calories.status,'partial');
  near(r.nutrients.Calories.low,119.34);
  near(run(['1 1/2 tsp olive oil']).parts[0].grams,6.75);
  near(run(['2 large eggs']).parts[0].grams,100);
  assert.equal(run(['1/0 g olive oil']).parts.length,0);
  assert.equal(run(['1 g olive oil or butter']).parts.length,0);
});

test('review tolerates whitespace only, partial cooking fat cannot give a complete total',()=>{
  const id='buttermilk-pancakes',r=reviews[id],lines=r.items.map(i=>' '+i.line+'  ');
  const x=calculateUSDA(id,lines,r.yield,reviews,legacy);
  assert.equal(x.nutrients.Calories,null);
  assert.equal(x.nutrients.Fat,null);
  assert.ok(x.subtotals.Calories>0);
  lines[0]='1 cup all-purpose flour';
  assert.equal(calculateUSDA(id,lines,r.yield,reviews,legacy),null);
});

test('prepared volumes and divided additions preserve food-specific weights',()=>{
  const r=run(['1 medium onion, diced (about 1 cup)','1 teaspoon ground black pepper','1 tablespoon olive oil, divided','2 cloves garlic, minced']);
  assert.deepEqual(r.parts.map(p=>p.grams),[110,2.3,13.5,6]);
  assert.equal(run(['1 teaspoon brown sugar']).parts.length,0);
  near(run(['1 teaspoon packed brown sugar']).parts[0].grams,4.6);
});

test('missing brand basis and missing label nutrients cannot create a full estimate',()=>{
  const product={description:'Example',source:'https://example.org',labelServing:'30 g',nutrients:{Calories:120}};
  const calculate=()=>importNutrition({lines:['150 g Test Mix'],yieldText:'5 servings',products:{'Test Mix':product}});
  assert.equal(calculate().parts.length,0);
  product.basisGrams=30;
  const r=calculate();
  near(r.nutrients.Calories.low,120);
  assert.equal(r.nutrients.Sodium.low,null);
  assert.equal(r.nutrients.Sodium.status,'partial');
});

test('CLI reads grouped imports and returns actionable review status',async()=>{
  const {spawnSync}=await import('node:child_process');
  const {mkdtempSync,writeFileSync,rmSync,openSync,closeSync,readFileSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const dir=mkdtempSync(tmpdir()+'/nutrition-');
  const runCLI=ingredients=>{
    const path=dir+'/recipe.json';
    writeFileSync(path,JSON.stringify({ingredients,servings:'4 servings'}));
    const file=dir+'/output.json';
    const fd=openSync(file,'w');
    const result=spawnSync(process.execPath,['scripts/nutrition-import.mjs',path],{stdio:['ignore',fd,'inherit'],timeout:10000});
    closeSync(fd);
    return {status:result.status,stdout:readFileSync(file,'utf8')};
  };
  const clean=runCLI([{group:'Base',items:['100 g dry enriched pasta']},'1 tablespoon olive oil']);
  assert.equal(clean.status,0,clean.stderr);
  near(JSON.parse(clean.stdout).nutrients.Calories.low,(371+119.34)/4);
  const incomplete=runCLI(['100 g dry enriched pasta','salt to taste']);
  rmSync(dir,{recursive:true});
  assert.equal(incomplete.status,2);
  const result=JSON.parse(incomplete.stdout);
  assert.equal(result.omissions[0].index,1);
  assert.equal(result.nutrients.Sodium.status,'partial');
});

test('package amounts, partial measures and preparation order',()=>{
  near(run(['2 (12-ounce) bags frozen corn kernels']).parts[0].grams,24*28.349523125);
  near(run(['1/4 cup sweetened dried cranberries']).parts[0].grams,40);
  near(run(['1 tablespoon unsalted smooth peanut butter']).parts[0].grams,16);
  near(run(['1 cup almonds, chopped']).parts[0].grams,143);
  near(run(['1 cup sliced almonds']).parts[0].grams,92);
  assert.equal(run(['1 cup chopped almonds','2 (15-ounce) cans corn, drained','1 cup sifted all-purpose flour']).parts.length,0);
});

test('manual confirmation binds index, original text, FDC ID and edible weight',()=>{
  const r={yieldText:'2',lines:['salt','salt'],choices:[{index:1,line:'salt',fdc:173468,grams:2}]};
  const out=importNutrition(r);
  assert.equal(out.parts.length,1);
  assert.equal(out.parts[0].index,1);
  assert.equal(out.nutrients.Sodium.status,'partial');
  assert.equal(importNutrition({...r,lines:['salt','kosher salt']}).status,'unreviewed');
  assert.equal(importNutrition({...r,choices:[...r.choices,...r.choices]}).status,'unreviewed');
});

test('moisture changes concentration only, excludes unknown inputs and duplicate yield',()=>{
  const opts={lines:['200 g dry enriched pasta'],moisturePercent:-20,servingGrams:100};
  const result=importNutrition(opts);
  near(result.finalGrams,160);
  near(result.nutrients.Calories.low,371*2/1.6);
  for(const extra of [{batchGrams:160},{yieldText:'2'},{moisturePercent:-100},{lines:['salt to taste']}])
    assert.equal(importNutrition({...opts,...extra}).status,'unreviewed');
});
