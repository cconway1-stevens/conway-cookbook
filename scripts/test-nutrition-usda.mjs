import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {calculateUSDA} from '../src/lib/nutrition-usda.mjs';
const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url)));
const reviews = read('../src/data/usda-recipe-review.json'), data = read('../src/data/usda-nutrient-data.json');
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
    else {estimated++;assert.ok(result.nutrients.Calories>0,id);
      assert.ok(Math.abs(result.parts.reduce((s,p)=>s+p.calories,0)-result.nutrients.Calories)<1e-7,id);}
  }
  assert.equal(estimated,23);assert.equal(partial,5);
});
test('missing nutrient and unmeasured salt are unknown, not zero; exact mass conversion',()=>{
  const fake={a:{yield:'1',portionCount:1,assumptions:'test',items:[{line:'1 oz item',components:[{fdc:1,mass:{amount:1,unit:'oz'}}]},{line:'salt',excluded:'unmeasured',mask:['Sodium']}]}};
  const dataset={units:{Calories:'kcal',Sodium:'mg',Fat:'g',Protein:'g'},foods:{1:{description:'food',nutrients:{Calories:100,Sodium:0,Fat:0}}},portions:{}};
  const result=calculateUSDA('a',['1 oz item','salt'],'1',fake,dataset);
  assert.ok(Math.abs(result.nutrients.Calories-28.349523125)<1e-12);assert.equal(result.nutrients.Sodium,null);assert.equal(result.nutrients.Protein,null);assert.equal(result.nutrients.Fat,0);
});
