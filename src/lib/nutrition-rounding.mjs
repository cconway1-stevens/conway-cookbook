// Presentation rounding for recipe labels, based on FDA's food-labeling guide.
// This is a display convention, not evidence of the accuracy or compliance of a recipe estimate.
// https://www.fda.gov/files/food/published/Food-Labeling-Guide-%28PDF%29.pdf#page=129
const near = (value, step) => Math.round(value / step) * step;
const trim = value => Number(value.toFixed(2)).toLocaleString('en-US');
export function labelValue(name, amount, unit) {
  if (!Number.isFinite(amount) || amount < 0) return '—';
  if (name === 'Calories') return String(amount < 5 ? 0 : near(amount, amount <= 50 ? 5 : 10));
  if (/Fat$/.test(name)) return `${amount < .5 ? 0 : trim(near(amount, amount < 5 ? .5 : 1))} g`;
  if (name === 'Cholesterol') return amount < 2 ? '0 mg' : amount < 5 ? 'less than 5 mg' : `${near(amount, 5)} mg`;
  if (name === 'Sodium') return `${amount < 5 ? 0 : near(amount, amount <= 140 ? 5 : 10).toLocaleString('en-US')} mg`;
  if (unit === 'g') return amount < .5 ? '0 g' : amount < 1 ? 'less than 1 g' : `${Math.round(amount)} g`;
  if (name === 'Vitamin D' || name === 'Iron') return `${trim(near(amount, .1))} ${unit}`;
  if (name === 'Calcium' || name === 'Potassium') return `${near(amount, 10).toLocaleString('en-US')} ${unit}`;
  return `${trim(amount)} ${unit}`;
}
export function dailyValue(name, amount, daily) {
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(daily) || daily <= 0) return '';
  const pct=amount/daily*100;
  if (!['Vitamin D','Calcium','Iron','Potassium'].includes(name)) return `${Math.round(pct)}%`;
  return `${pct < 2 ? 0 : near(pct,pct <= 10 ? 2 : pct <= 50 ? 5 : 10)}%`;
}
// Compare the displayed numeric label to a published numeric reference. Do not
// interpret a "less than" or unknown text as a measured value or round the reference.
export function roundedLabelEquivalent(name, amount, unit, reference) {
  if (!Number.isFinite(reference) || reference < 0 || !Number.isFinite(amount) || amount < 0) return null;
  const displayed=labelValue(name,amount,unit);
  const match=displayed.match(/^([0-9][0-9,.]*)(?:\s+(?:g|mg|mcg|kcal))?$/);
  // FDA permits 1 g protein for measured 0.5–<1 g, even though this renderer chooses "<1 g".
  if (!match) return name === 'Protein' && amount >= .5 && amount < 1 && reference === 1;
  return Math.abs(Number(match[1].replace(/,/g,''))-reference)<1e-8;
}
