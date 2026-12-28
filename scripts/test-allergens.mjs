import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { assessAllergens, excludedAllergens, matchesExclusions, allergens } from '../src/lib/allergens.mjs';
const audit = JSON.parse(readFileSync(new URL('../src/data/allergen-audit.json', import.meta.url)));
const root = new URL('../src/content/recipes/', import.meta.url);
test('every current recipe, including samples, has an exact current review', () => {
  const files = readdirSync(root, { recursive:true }).filter(path => path.endsWith('.json'));
  const reviewed = new Set();
  for (const path of files) {
    const recipe = JSON.parse(readFileSync(new URL(path, root)));
    const id = path.split('/').pop().replace(/\.json$/, '');
    const lines = recipe.ingredients.flatMap(group => typeof group === 'string' ? [group] : group.items);
    const assessment = assessAllergens(id, lines, audit);
    if (audit[id]) { assert.ok(assessment.reviewed, id); reviewed.add(id); }
    else { assert.equal(assessment.reviewed,false); assert.equal(excludedAllergens(assessment).length,allergens.length); }
    assert.ok(excludedAllergens(assessment).every(id => allergens.some(([key])=>key===id)));
  }
  assert.equal(reviewed.size, Object.keys(audit).length);
});
test('known and unknown ingredients are conservative; multiple selections exclude any match', () => {
  const shrimp = assessAllergens('shrimp-sausage-jambalaya',audit['shrimp-sausage-jambalaya'].lines,audit);
  assert.equal(shrimp.present.shellfish,'shrimp');
  assert.ok(shrimp.possible.includes('fish'));
  assert.equal(matchesExclusions(excludedAllergens(shrimp),['milk','fish']),false);
  const toast = assessAllergens('moms-french-toast',audit['moms-french-toast'].lines,audit);
  assert.ok(toast.present['tree-nut'].includes('pecans'));
  assert.equal(matchesExclusions(excludedAllergens(toast),['egg','peanut']),false);
  const coquito = assessAllergens('christmas-coquito',audit['christmas-coquito'].lines,audit);
  assert.ok(coquito.present.coconut);
  assert.equal(matchesExclusions(excludedAllergens(coquito),['tree-nut']),true);
  assert.equal(matchesExclusions(excludedAllergens(coquito),['coconut']),false);
  const unknown = assessAllergens('moms-french-toast',['new ingredient'],audit);
  assert.equal(unknown.reviewed,false);
  assert.equal(excludedAllergens(unknown).length,allergens.length);
  assert.equal(matchesExclusions(excludedAllergens(unknown),['sesame']),false);
});

import { independentNutrition } from '../src/lib/nutrition-provenance.mjs';
test('nutrition publication requires explicit independently reviewed provenance', () => {
  const sources = [{name:'USDA',url:'https://fdc.nal.usda.gov/'}];
  assert.equal(independentNutrition('classic-daiquiri',{sources}),false);
  assert.equal(independentNutrition('classic-daiquiri',{provenance:'independent',sources}),true);
  assert.equal(independentNutrition('classic-daiquiri',{provenance:'independent',sources:[{url:'https://spoonacular.com/'}]}),false);
  assert.equal(independentNutrition('sausage-balls',{provenance:'independent',sources}),false);
});

test('new meal-prep recipes account for known ingredients and optional substitutions', () => {
  const assessment = id => assessAllergens(id, audit[id].lines, audit);
  const orzo = assessment('italian-chicken-orzo-bake');
  assert.ok(orzo.present.milk && orzo.present.wheat && orzo.possible.includes('soy'));
  assert.equal(matchesExclusions(excludedAllergens(orzo), ['milk','soy']), false);
  const vodka = assessment('creamy-chicken-pasta-alla-vodka');
  assert.ok(vodka.present.milk && vodka.present.wheat && vodka.possible.includes('shellfish'));
  const breakfast = assessment('sweet-potato-chorizo-breakfast-bake');
  assert.ok(breakfast.present.egg && breakfast.possible.includes('milk') && breakfast.possible.includes('coconut'));
  const corn = assessment('roasted-street-corn-chicken-pasta');
  assert.ok(corn.present.milk && corn.present.wheat && corn.possible.includes('egg'));
  assert.equal(matchesExclusions(excludedAllergens(corn), ['egg']), false);
});
