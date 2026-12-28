// Source-reported amounts preserved exactly, not re-rounded or independently verified.
export function reportedNutrition(id, lines, yieldText, sourceUrl, reviews) {
  const record = reviews[id];
  if (!record || record.yield !== yieldText || record.source.url !== sourceUrl ||
      JSON.stringify(record.lines) !== JSON.stringify(lines)) return null;
  const primary = record.portions.find(part => String(part.portions) === yieldText);
  if (!primary) return null;
  return { primary, alternatives: record.portions.filter(part => part !== primary), source: record.source };
}
export const reportedNutrientName = Object.freeze({
  Calories: 'calories', 'Total Fat': 'fat', 'Total Carbohydrate': 'carbs', Protein: 'protein'
});
