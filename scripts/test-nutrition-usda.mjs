import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {calculateUSDA} from '../src/lib/nutrition-usda.mjs';
const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url)));
const reviews = read('../src/data/usda-recipe-review.json'), legacy = read('../src/data/usda-nutrient-data.json'), survey=read('../src/data/usda-fndds-data.json');
const data={...legacy,foods:{...legacy.foods,...survey.foods},portions:{...legacy.portions,...survey.portions}};
const root = new URL('../src/content/recipes/',import.meta.url);
test('reviewed USDA foods and portions are pinned and match exact recipe ingredients/yield',()=>{
  assert.equal(data.archiveSHA256,'b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0');
  const files=readdirSync(root,{recursive:true}).filter(p=>p.endsWith('.json'));
  const recipes=Object.fromEntries(files.map(p=>[p.split('/').pop().replace(/\.json$/,''),JSON.parse(readFileSync(new URL(p,root)))]));
  let estimated=0, partial=0;
  for(const [id,review] of Object.entries(reviews)){
    const recipe=recipes[id];assert.ok(recipe,id);
    const lines=recipe.ingredients.flatMap(g=>typeof g==='string'?[g]:g.items);
    const result=calculateUSDA(id,lines,recipe.servings.trim(),reviews,data);
    assert.ok(result,id);
    assert.equal(calculateUSDA(id,[...lines,'changed'],recipe.servings.trim(),reviews,data),null);
    assert.equal(calculateUSDA(id,lines,'99',reviews,data),null);
    if(result.unresolved.length){partial++;assert.ok(Object.values(result.nutrients).every(v=>v===null));}
    else {estimated++;
      const extras=review.items.some(i=>i.mask?.includes('Calories')||i.extraUnknown?.includes('Calories'));
      if(extras)assert.equal(result.nutrients.Calories,null,id);
      const counted=extras?result.subtotals.Calories:result.nutrients.Calories;
      assert.ok(counted>0,id);
      assert.ok(Math.abs(result.parts.reduce((s,p)=>s+p.calories,0)-counted)<1e-7,id);}
  }
  assert.equal(estimated,26);assert.equal(partial,2);
  assert.equal(survey.archiveSHA256,'dfb06ae7ddc397ccd570b91c14b75438ab2ba39f64f22d321f61d4a52a77f3eb');
  assert.equal(survey.portions[291796].grams,100);
  assert.equal(survey.foods[2707363].description,'Black beans, from canned, no added fat');
});
test('missing nutrient and unmeasured salt are unknown, not zero; exact mass conversion',()=>{
  const fake={a:{yield:'1',portionCount:1,assumptions:'test',items:[{line:'1 oz item',components:[{fdc:1,mass:{amount:1,unit:'oz'}}]},{line:'salt',excluded:'unmeasured',mask:['Sodium']}]}};
  const dataset={units:{Calories:'kcal',Sodium:'mg',Fat:'g',Protein:'g'},foods:{1:{description:'food',nutrients:{Calories:100,Sodium:0,Fat:0}}},portions:{}};
  const result=calculateUSDA('a',['1 oz item','salt'],'1',fake,dataset);
  assert.ok(Math.abs(result.nutrients.Calories-28.349523125)<1e-12);assert.equal(result.nutrients.Sodium,null);assert.equal(result.nutrients.Protein,null);assert.equal(result.nutrients.Fat,0);
});

test('reviewed added sugars and conditional sodium scenarios never imply unknown full totals',()=>{
  const sugar=read('../src/data/usda-added-sugar-review.json'), salt=read('../src/data/usda-salt-review.json');
  for(const [id,rule] of Object.entries(sugar.foods)) {
    assert.equal(rule.description,data.foods[id].description,id);
    assert.ok(['zero-unsweetened','total-sugar-as-added'].includes(rule.rule));
    if(rule.rule==='total-sugar-as-added')assert.ok(Number.isFinite(data.foods[id].nutrients.Sugar));
  }
  assert.deepEqual(salt.brands.map(b=>b.mgPerTeaspoon),[1120,1920]);
  const get=id=>calculateUSDA(id,reviews[id].items.map(i=>i.line),reviews[id].yield,reviews,data,sugar,salt);
  const sweet=get('fresh-lemonade');assert.ok(sweet.nutrients['Added Sugar']>0);assert.ok(sweet.nutrients['Added Sugar']<=sweet.nutrients.Sugar);assert.equal(sweet.knownAddedSugar,null);
  const noSugar=get('pineapple-lime-agua-fresca');assert.equal(noSugar.nutrients['Added Sugar'],0);assert.ok(noSugar.nutrients.Sugar>0);
  const pie=get('apple-crumble-pie');assert.equal(pie.nutrients['Added Sugar'],null);assert.ok(pie.knownAddedSugar>26);assert.equal(pie.nutrients.Sodium,null);assert.equal(pie.sodiumScenarios.length,2);assert.ok(Math.abs(pie.sodiumScenarios[1].mg-pie.sodiumScenarios[0].mg-100)<1e-7);
  const unknown=get('creamy-tomato-soup');const paste=unknown.parts.find(p=>p.fdc===170459);assert.equal(paste.addedSugarFPID.ndbCode,11546);assert.equal(paste.contributions['Added Sugar'].low,0);assert.equal(unknown.nutrients.Sodium,null);assert.ok(unknown.knownSodium>0);assert.deepEqual(unknown.sodiumScenarios,[]);
  const soup=get('chicken-noodle-soup');assert.equal(soup.unresolved.length,0);assert.ok(soup.knownSodium>0);assert.equal(soup.nutrients.Sodium,null);assert.deepEqual(soup.sodiumScenarios,[]);assert.equal(soup.parts.find(p=>p.fdc===172389).grams,12.72*28.349523125);
  const garlic=get('roasted-garlic-spaghetti-al-pomodoro');assert.equal(garlic.unresolved.length,0);assert.equal(garlic.parts.find(p=>p.fdc===169230).grams,30);assert.ok(garlic.nutrients.Calories>0);assert.equal(garlic.nutrients.Sodium,null);assert.ok(garlic.knownSodium>0);
  const unresolved=get('grandpa-and-grandmas-pique');assert.ok(unresolved.unresolved.length>0);assert.equal(unresolved.knownSodium,null);
  const changed=structuredClone(sugar);changed.foods['168833'].description='not the exact reviewed food';const le=reviews['fresh-lemonade'];const value=calculateUSDA('fresh-lemonade',le.items.map(i=>i.line),le.yield,reviews,data,changed,salt);assert.equal(value.nutrients['Added Sugar'],null);assert.equal(value.knownAddedSugar,null);
});
