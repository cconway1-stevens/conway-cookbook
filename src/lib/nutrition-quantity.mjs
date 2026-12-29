// Quantity transformations are independent of identity matching. Each manual
// choice is bound to its original line/index and an explicitly selected food.
const positive = n => typeof n==='number' && Number.isFinite(n) && n>0;
const text = s => typeof s==='string' && s.trim().length>0;
const finiteProduct = (a,b) => positive(a*b) ? a*b : null;
const cooked = /\b(?:cooked|roasted|boiled|grilled|broiled|baked|stewed|braised|fried|poached|steamed|simmered)\b/i;
const raw = /\b(?:raw|uncooked|dry)\b/i;

// A mass measured at a particular edible state is not interchangeable with
// package net weight or the weight of an uncooked item. The caller chooses
// an identity whose nutrient profile matches the stated state.
export function choiceQuantity(choice,description,dataset,keys) {
  if(choice.quantity===undefined) {
    return positive(choice.grams) ? {grams:choice.grams,note:'Manually selected edible weight and food; preparation state not documented.'} : null;
  }
  if(choice.grams!==undefined || !text(description))return null;
  const q=choice.quantity;
  if(!q || !text(q.source) || !text(q.method))return null;
  if(q.kind==='measured') {
    if(!['edible','raw-edible','cooked-edible','drained-edible','retained-fat'].includes(q.state) || !positive(q.grams))return null;
    if(q.state==='raw-edible' && cooked.test(description))return null;
    if(q.state==='cooked-edible' && raw.test(description))return null;
    if(q.inputGrams!==undefined && (!positive(q.inputGrams) ||
      (['drained-edible','retained-fat'].includes(q.state) && q.grams>q.inputGrams)))return null;
    if(q.state==='retained-fat' && !/\b(?:oil|butter|shortening|lard|fat|drippings|margarine)\b/i.test(description))return null;
    if(q.state==='drained-edible' && !/\bdrained\b/i.test(description))return null;
    return {grams:q.grams,note:`Measured ${q.state}: ${q.grams} g. ${q.method}; evidence: ${q.source}.`,quantityEvidence:{...q}};
  }
  if(q.kind==='cooking-yield') {
    // USDA cooking yield is cooked mass / raw mass, not a nutrient-retention
    // multiplier. Water absorption may legitimately produce a yield >100%.
    if(q.basis!=='raw-edible-to-cooked-edible' || !positive(q.inputGrams) || !positive(q.yieldPercent) ||
       !cooked.test(description) || raw.test(description))return null;
    const grams=finiteProduct(q.inputGrams,q.yieldPercent/100);
    if(!grams)return null;
    return {grams,note:`${q.inputGrams} g raw edible × ${q.yieldPercent}% cooking yield = ${grams} g cooked edible; matched cooked nutrient profile. ${q.method}; evidence: ${q.source}.`,quantityEvidence:{...q,cookedGrams:grams}};
  }
  if(q.kind==='raw-retention') {
    // True retention is retained nutrient mass / raw nutrient mass. Scale the
    // raw profile by each independently documented factor, NOT by yield.
    // Survey profiles may already embed retention; don't apply it twice.
    if(dataset!=='legacy'||q.basis!=='raw-edible'||!raw.test(description)||cooked.test(description)||
      !positive(q.inputGrams)||!positive(q.cookedGrams)||!q.factors||typeof q.factors!=='object'||Array.isArray(q.factors)||
      !Object.keys(q.factors).length)return null;
    const factors={};
    for(const [key,factor] of Object.entries(q.factors)) {
      if(!keys.includes(key)||typeof factor!=='number'||!Number.isFinite(factor)||factor<0||factor>100)return null;
      factors[key]=factor/100;
    }
    return {grams:q.inputGrams,finalGrams:q.cookedGrams,retentionFactors:factors,
      note:`${q.inputGrams} g raw edible, ${q.cookedGrams} g cooked edible. Nutrient-specific true retention applied to raw profile; missing factors unavailable. ${q.method}; evidence: ${q.source}.`,
      quantityEvidence:{...q}};
  }
  return null;
}

export function measuredPortions(batch,serving) {
  if(!positive(batch)||!positive(serving)||serving>batch)return null;
  const count=batch/serving;
  return positive(count) && count<=Number.MAX_SAFE_INTEGER?count:null;
}
export function samePortions(a,b) {
  return positive(a)&&positive(b)&&Math.abs(a-b)<=16*Number.EPSILON*Math.max(a,b);
}
export function moistureAdjustedMass(inputGrams,percent) {
  return positive(inputGrams)&&typeof percent==='number'&&Number.isFinite(percent)&&percent>-100?
    finiteProduct(inputGrams,1+percent/100):null;
}

// Exact US culinary volume ratios. A documented portion of the same physical
// form may supply its scaled weight. Never introduce a generic g/ml density.
export function tablespoonTeaspoonPortion(unit,portions) {
  if(unit==='tbsp'&&!portions?.tbsp&&portions?.tsp)return {unit:'tsp',factor:3};
  if(unit==='tsp'&&!portions?.tsp&&portions?.tbsp)return {unit:'tbsp',factor:1/3};
  return {unit,factor:1};
}
