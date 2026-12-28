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
  const marry = assessment('marry-me-chicken-pasta');
  assert.ok(marry.present.milk && marry.present.wheat && marry.possible.includes('egg'));
  assert.equal(matchesExclusions(excludedAllergens(marry), ['milk']), false);
  const corn = assessment('roasted-street-corn-chicken-pasta');
  assert.ok(corn.present.milk && corn.present.wheat && corn.possible.includes('egg'));
  assert.equal(matchesExclusions(excludedAllergens(corn), ['egg']), false);
});

/* Stop exact duplicates; near matches and repeated source links are review hints only. */
const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase()
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
const titleKey = value => normalize(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const overlap = (a, b) => {
  const x = new Set(a), y = new Set(b), union = new Set([...x,...y]);
  return union.size ? [...x].filter(v => y.has(v)).length / union.size : 0;
};
const recipeIdentity = (path, recipe) => {
  const id = normalize(path.split('/').pop().replace(/\.(json|md)$/i, ''));
  const title = titleKey(recipe.title);
  const groups = (recipe.ingredients ?? []).flatMap(group => typeof group === 'string'
    ? [normalize(group)] : [normalize(group.group), ...group.items.map(normalize)]);
  const ingredientLines = (recipe.ingredients ?? []).flatMap(group => typeof group === 'string'
    ? [normalize(group)] : group.items.map(normalize));
  const steps = (recipe.steps ?? []).map(step => typeof step === 'string'
    ? [normalize(step)] : [normalize(step.title), normalize(step.text)]);
  const fingerprint = ingredientLines.length && steps.length ? JSON.stringify([groups, steps]) : '';
  let source = '';
  try { const url = new URL(recipe.source?.url); source = url.hostname + url.pathname.replace(/\/$/, ''); } catch { /* no source */ }
  return { path, id, title, fingerprint, ingredientLines, steps: steps.flat(), source };
};
const duplicates = (rows) => {
  const errors = [], warnings = [];
  for (let i=0; i<rows.length; i++) for (let j=i+1; j<rows.length; j++) {
    const a=rows[i], b=rows[j], pair=a.path+' ↔ '+b.path;
    if (a.id === b.id) errors.push('Duplicate slug: '+pair);
    if (a.title && a.title === b.title) errors.push('Duplicate normalized title: '+pair);
    if (a.fingerprint && a.fingerprint === b.fingerprint) errors.push('Identical ingredient/step content: '+pair);
    if (a.fingerprint !== b.fingerprint && overlap(a.ingredientLines,b.ingredientLines) >= .75 &&
        (overlap(a.title.split(' '),b.title.split(' ')) >= .3 || overlap(a.steps,b.steps) >= .75))
      warnings.push('Similar recipes (may be intentional variants): '+pair);
    if (a.source && a.source === b.source) warnings.push('Shared source link: '+pair);
  }
  return { errors, warnings };
};
test('exact duplicate recipe slugs, titles and full content fail; similarities are warnings', t => {
  const paths = readdirSync(root,{recursive:true}).filter(path => /\.(json|md)$/i.test(path));
  const rows = paths.map(path => {
    const content = readFileSync(new URL(path,root),'utf8');
    if (path.endsWith('.json')) return recipeIdentity(path,JSON.parse(content));
    // Markdown is supported by the content loader; check slug/title and conventional sections.
    const header = content.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
    const title = header?.[1].match(/^title:\s*(.+)$/im)?.[1]?.replace(/^['"]|['"]$/g,'') ?? '';
    const body = header ? content.slice(header[0].length) : content;
    const ingredientText = body.match(/^##\s+Ingredients\s*\r?\n([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/im)?.[1] ?? '';
    const stepText = body.match(/^##\s+(?:Directions|Instructions|Steps)\s*\r?\n([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/im)?.[1] ?? '';
    if (!title || !ingredientText || !stepText) t.diagnostic('Markdown duplicate content check incomplete; review '+path);
    return recipeIdentity(path,{title,ingredients:ingredientText?[ingredientText]:[],steps:stepText?[stepText]:[]});
  });
  const result = duplicates(rows);
  for (const warning of result.warnings) t.diagnostic(warning);
  assert.deepEqual(result.errors,[]);
  const original = {title:'Rum Pudding',ingredients:['1 cup rum'],steps:['Mix and bake.'],source:{url:'https://example.com/video?a=1'}};
  const variant = {...original,title:'Bourbon Pudding',ingredients:['1 cup bourbon']};
  assert.equal(duplicates([recipeIdentity('a.json',original),recipeIdentity('b.json',variant)]).errors.length,0);
  assert.ok(duplicates([recipeIdentity('a.json',original),recipeIdentity('b.json',variant)]).warnings.some(w=>w.includes('Shared source')));
  assert.ok(duplicates([recipeIdentity('a.json',original),recipeIdentity('b.json',{...original,title:'Different title'})]).errors.some(e=>e.includes('Identical')));
  assert.ok(duplicates([recipeIdentity('a.json',original),recipeIdentity('b.json',{...variant,title:'RUM  pudding!'})]).errors.some(e=>e.includes('title')));
  assert.ok(duplicates([recipeIdentity('a.json',original),recipeIdentity('samples/a.json',variant)]).errors.some(e=>e.includes('slug')));
});
