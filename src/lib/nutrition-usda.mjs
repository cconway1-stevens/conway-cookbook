// USDA SR Legacy estimates, from explicitly reviewed ingredient-to-food/portion mappings.
// No network requests at runtime. Missing values are never inferred as zero.
export function calculateUSDA(id, lines, yieldText, reviews, data, addedSugarReview = null, saltReview = null) {
  const review = reviews[id];
  if (!review || yieldText !== review.yield || !Number.isInteger(review.portionCount) || review.portionCount < 1 ||
      JSON.stringify(lines) !== JSON.stringify(review.items.map(item => item.line))) return null;
  const totals = Object.fromEntries(Object.keys(data.units).map(name => [name,0]));
  const parts = [], omitted = [], unresolved = [], unknown = new Set();
  let saltTeaspoons = 0, otherSodiumUnknown = false;
  for (const item of review.items) {
    if (item.unresolved) { unresolved.push({line:item.line,reason:item.unresolved}); continue; }
    if (item.excluded) {
      omitted.push({line:item.line,reason:item.excluded});
      for (const name of item.mask ?? []) unknown.add(name);
      if (item.mask?.includes('Sodium')) {
        const tsp = saltReview?.teaspoonsByExactLine?.[item.line];
        if (Number.isFinite(tsp) && tsp > 0) saltTeaspoons += tsp;
        else otherSodiumUnknown = true;
      }
      continue;
    }
    if (!item.components?.length) return null;
    for (const c of item.components) {
      const food = data.foods[c.fdc];
      if (!food) return null;
      let grams, basis, portionFood;
      if (c.mass) {
        const units = {g:1,oz:28.349523125,lb:453.59237};
        grams = c.mass.amount * units[c.mass.unit];
        basis = c.mass.amount + ' ' + c.mass.unit + ' (recipe weight)';
      } else {
        const p = data.portions[c.portion];
        if (!p || (p.fdc !== c.fdc && !c.note)) return null;
        grams = p.grams * c.factor;
        basis = c.factor + ' × ' + (p.description || [p.amount, p.modifier || p.unit].join(' ')) + ' (' + p.grams + ' g; USDA portion ' + c.portion + ')';
        if (p.fdc !== c.fdc) portionFood = p.fdc;
      }
      if (!Number.isFinite(grams) || grams <= 0) return null;
      for (const name of Object.keys(totals)) {
        let n = food.nutrients[name];
        // A missing analytical added-sugar result is not zero. Only a separately
        // reviewed, exact food description can establish a recipe-use estimate.
        if (name === 'Added Sugar' && !Number.isFinite(n)) {
          const rule = addedSugarReview?.foods?.[c.fdc];
          if (rule?.description === food.description) {
            if (rule.rule === 'zero-unsweetened') n = 0;
            if (rule.rule === 'total-sugar-as-added') n = food.nutrients.Sugar;
          }
        }
        if (!Number.isFinite(n) || n < 0 || c.mask?.includes(name)) {
          unknown.add(name);
          if (name === 'Sodium') otherSodiumUnknown = true;
        }
        else totals[name] += n * grams / 100;
      }
      const energy = food.nutrients.Calories;
      parts.push({line:item.line,fdc:c.fdc,description:food.description,grams,basis,portionFood,note:c.note,calories:Number.isFinite(energy)?energy*grams/100/review.portionCount:null});
    }
  }
  if (!parts.length && !unresolved.length) return null;
  const nutrients = Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,unresolved.length || unknown.has(k) ? null : v/review.portionCount]));
  const knownAddedSugar = !unresolved.length && unknown.has('Added Sugar') && Number.isFinite(totals['Added Sugar']) && totals['Added Sugar'] > 0 ? totals['Added Sugar']/review.portionCount : null;
  // Brand scenarios are separate from the unknown full sodium total. Never use
  // them when another sodium contributor is unknown or any ingredient unresolved.
  const sodiumScenarios = !unresolved.length && !otherSodiumUnknown && saltTeaspoons > 0 && Number.isFinite(totals.Sodium) && saltReview?.brands?.length === 2
    ? saltReview.brands.map(b=>({name:b.name,mg:(totals.Sodium + saltTeaspoons*b.mgPerTeaspoon)/review.portionCount})) : [];
  const knownSodium = !unresolved.length && unknown.has('Sodium') && Number.isFinite(totals.Sodium) && totals.Sodium > 0 ? totals.Sodium/review.portionCount : null;
  return {nutrients,parts,omitted,unresolved,portionCount:review.portionCount,servingDescription:review.servingDescription??null,assumptions:review.assumptions,knownAddedSugar,knownSodium,sodiumScenarios};
}
