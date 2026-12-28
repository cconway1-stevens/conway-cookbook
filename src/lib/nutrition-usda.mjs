// USDA SR Legacy estimates, from explicitly reviewed ingredient-to-food/portion mappings.
// No network requests at runtime. Missing values are never inferred as zero.
export function calculateUSDA(id, lines, yieldText, reviews, data) {
  const review = reviews[id];
  if (!review || yieldText !== review.yield || !Number.isInteger(review.portionCount) || review.portionCount < 1 ||
      JSON.stringify(lines) !== JSON.stringify(review.items.map(item => item.line))) return null;
  const totals = Object.fromEntries(Object.keys(data.units).map(name => [name,0]));
  const parts = [], omitted = [], unresolved = [], unknown = new Set();
  for (const item of review.items) {
    if (item.unresolved) { unresolved.push({line:item.line,reason:item.unresolved}); continue; }
    if (item.excluded) {
      omitted.push({line:item.line,reason:item.excluded});
      for (const name of item.mask ?? []) unknown.add(name);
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
        const n = food.nutrients[name];
        if (!Number.isFinite(n) || n < 0 || c.mask?.includes(name)) unknown.add(name);
        else totals[name] += n * grams / 100;
      }
      const energy = food.nutrients.Calories;
      parts.push({line:item.line,fdc:c.fdc,description:food.description,grams,basis,portionFood,note:c.note,calories:Number.isFinite(energy)?energy*grams/100/review.portionCount:null});
    }
  }
  if (!parts.length && !unresolved.length) return null;
  const nutrients = Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,unresolved.length || unknown.has(k) ? null : v/review.portionCount]));
  return {nutrients,parts,omitted,unresolved,portionCount:review.portionCount,assumptions:review.assumptions};
}
