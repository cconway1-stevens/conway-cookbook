import test from 'node:test';
import assert from 'node:assert/strict';
import {importNutrition} from '../src/lib/import-nutrition.mjs';
import {parseQuantity,measuredPieces} from '../src/lib/nutrition-parse.mjs';
const run=line=>importNutrition({lines:[line],yieldText:'1'});
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' vs '+b);
const weight=(line,grams)=>{const r=run(line);assert.equal(r.omissions.length,0,line);assert.equal(r.parts.length,1,line);near(r.parts[0].grams,grams);};
const reject=line=>{const r=run(line);assert.equal(r.parts.length,0,line);assert.equal(r.omissions.length,1,line);assert.equal(r.nutrients.Calories.status,'partial',line);};
test('quantity grammar accepts decimal, slash and Unicode fractions without losing their unit',()=>{
  for(const line of ['.5 g olive oil','½ gram olive oil','1/2 gramme olive oil','1⁄2 g olive oil','1 / 2 g olive oil','500 milligrams olive oil'])weight(line,.5);
  for(const line of ['1½ tsp olive oil','1 1/2 teaspoon olive oil','1.5 teaspoons olive oil','1 ½ tsp. olive oil'])weight(line,6.75);
  weight('0.2 kilograms olive oil',200);
  weight('2 oz olive oil',56.69904625);
  weight('2 ounces olive oil',56.69904625);
  weight('2 fluid ounces orange juice',62);
  weight('2 fl. oz orange juice',62);
  weight('250 millilitres orange juice',248*250/236.5882365);
  assert.equal(parseQuantity('0.2 kg olive oil').unit,'kg');
  assert.equal(parseQuantity('2 fl oz orange juice').unit,'cup');
});
test('parenthetical quantities must be exactly equivalent within a dimension',()=>{
  weight('4 tbsp (¼ cup) olive oil',54);
  weight('4 tablespoons olive oil (1/4 cup)',54);
  weight('1.5 lb (24 oz) raw boneless skinless chicken breast',680.388555);
  weight('1.5 lb raw boneless skinless chicken breast (24 ounces)',680.388555);
  for(const line of ['1 lb (18 oz) raw boneless skinless chicken breast','1 cup (8 ounces) olive oil','1 cup olive oil (8 ounces)','4 tbsp (1/2 cup) olive oil','1 cup (about 8 ounces) olive oil','1 g olive oil (2 g)','1 tbsp (olive oil','1 tbsp olive oil)'])reject(line);
});
test('package weight requires an exact specified count and weight per package, not net drained weight',()=>{
  for(const line of ['2 (12-ounce) bags frozen corn kernels','2×12oz bags frozen corn kernels','2 x 12 oz bags frozen corn kernels','2 bags (12 oz each) frozen corn kernels'])weight(line,680.388555);
  weight('1 bag (12 oz) frozen corn kernels',340.1942775);
  for(const line of ['2 bags (12 oz) frozen corn kernels','2 cans corn, drained','2 (12-ounce) cans frozen corn kernels, drained','2 (10-12 oz) bags frozen corn kernels','2 (12 oz) bags frozen corn kernels or spinach','2 (12 oz bags frozen corn kernels'])reject(line);
});
test('multi-ingredient split is atomic and keeps exact original source line/index',()=>{
  for(const line of ['1 tbsp olive oil + 2 tsp granulated sugar','1 tbsp olive oil; 2 tsp granulated sugar']){
    const r=run(line);
    assert.equal(r.omissions.length,0);assert.equal(r.parts.length,2);
    assert.deepEqual(r.parts.map(p=>p.line),[line,line]);
    assert.deepEqual(r.parts.map(p=>p.index),[0,0]);
    near(r.parts[0].grams,13.5);near(r.parts[1].grams,8.4);
  }
  for(const line of ['1 tbsp olive oil; salt to taste','1 tbsp olive oil + 2 tsp unrecognized food','1 tbsp olive oil 2 tsp granulated sugar','1 tbsp olive oil, 2 tsp granulated sugar','1 tbsp olive oil and 2 tsp granulated sugar','1 tbsp olive oil +','1 tbsp olive oil; ; 2 tsp granulated sugar','1 tbsp olive oil (optional)','1 tbsp olive oil, plus more to taste','1-2 tbsp olive oil','1/0 g olive oil','1⅓–2 tsp olive oil','2 eggs','3 cloves garlic (optional)'])reject(line);
  assert.deepEqual(measuredPieces('a (b; c)'),['a (b; c)']);
});
test('reviewed count measures remain food-specific and reject unknown counts',()=>{
  assert.equal(run('1 medium carrot, shredded (about ½ cup)').parts[0].grams,61);
  assert.equal(run('¼ medium onion, finely diced (about ¼ cup)').parts[0].grams,27.5);
  assert.equal(run('1 medium red bell pepper (about 1 cup)').parts[0].grams,119);
  assert.equal(run('2 garlic cloves, peeled and smashed').parts[0].grams,6);
  for(const line of ['1 medium mystery potato','1 large onion','3 bunches kale','2 unknown packages','2 eggs','3-4 cloves garlic, minced'])reject(line);
});
