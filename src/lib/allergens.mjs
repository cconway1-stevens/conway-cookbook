// Ingredient-based review, not a product certification or cross-contact assessment.
export const allergens = [
  ['milk','Milk'], ['egg','Eggs'], ['fish','Fish'], ['shellfish','Crustacean shellfish'],
  ['tree-nut','Tree nuts'], ['peanut','Peanuts'], ['wheat','Wheat'], ['soy','Soybeans'],
  ['sesame','Sesame'], ['coconut','Coconut (separate concern)'],
];
export const allergenName = id => allergens.find(([key]) => key === id)?.[1] ?? id;
export function assessAllergens(id, lines, audit) {
  const entry = audit[id];
  if (!entry || JSON.stringify(entry.lines) !== JSON.stringify(lines)) {
    return { reviewed:false, present:{}, possible:allergens.map(([key]) => key), check:['This ingredient list has not been reviewed or has changed. All listed allergens are unverified until checked.'] };
  }
  return { reviewed:true, present:entry.present, possible:entry.possible, check:entry.check };
}
export const excludedAllergens = assessment => [...new Set([...Object.keys(assessment.present), ...assessment.possible])];
export const matchesExclusions = (possible, selected) => selected.every(id => !possible.includes(id));
