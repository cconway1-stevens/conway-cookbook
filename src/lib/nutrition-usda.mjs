import {sameLines} from './nutrition-text.mjs';
// Compatibility adapter for earlier USDA recipe reviews, backed by the same
// reviewed generator used by brand and creator supplemental labels.
import {adaptUSDAReview,generateReviewedNutrition} from './reviewed-nutrition-generator.mjs';

/**
 * @param {object|null} [addedSugarReview]
 * @param {{brands:Array<{name:string,mgPerTeaspoon:number}>,teaspoonsByExactLine:Record<string,number>}|null} [saltReview]
 */
export function calculateUSDA(id, lines, yieldText, reviews, data, addedSugarReview = null, saltReview = null) {
  const review=reviews[id];
  if(!review||yieldText!==review.yield||!Number.isInteger(review.portionCount)||review.portionCount<1||
    !sameLines(lines,review.items))return null;
  let result;
  try {
    const adapted=adaptUSDAReview(review,data,addedSugarReview);
    result=generateReviewedNutrition({lines,yieldText,...adapted});
  } catch { return null; }
  if(!('nutrients' in result))return null;

  const omitted=result.omissions.filter(i=>i.kind==='scenario-excluded').map(i=>({line:i.line,reason:i.reason}));
  const unresolved=result.omissions.filter(i=>i.kind==='unresolved').map(i=>({line:i.line,reason:i.reason}));
  const parts=result.parts.map(p=>({
    line:p.line,fdc:Number(p.foodId),description:p.food,grams:p.grams,basis:p.basis,
    portionFood:p.portionFood,note:p.note,addedSugarFPID:p.addedSugarFPID,calories:p.calories,calculation:p.calculation,contributions:p.contributions
  }));
  if(!parts.length&&!unresolved.length)return null;
  // Preserve the legacy policy: an unquantified required ingredient blocks the
  // entire recipe headline, while a masked or absent nutrient blocks that nutrient.
  const nutrients=Object.fromEntries(Object.entries(result.nutrients).map(([k,v])=>[
    k, unresolved.length||v.status!=='estimate'?null:v.low
  ]));
  const knownPositive=k=>{
    const v=result.nutrients[k];
    return !unresolved.length&&v?.status==='partial'&&Number.isFinite(v.low)&&v.low>0?v.low:null;
  };
  const knownAddedSugar=knownPositive('Added Sugar'),knownSodium=knownPositive('Sodium');
  // Known salt brand scenarios are separate from total sodium. Only use them
  // if every omitted sodium contributor is a quantified reviewed salt entry.
  const saltEntries=review.items.filter(i=>i.excluded&&i.mask?.includes('Sodium'));
  let saltTeaspoons=0;const quantified=new Set();
  for(const i of saltEntries){
    const tsp=saltReview?.teaspoonsByExactLine?.[i.line];
    if(Number.isFinite(tsp)&&tsp>0){saltTeaspoons+=tsp;quantified.add(i.line+' (unquantified ingredient)');}
  }
  const sodium=result.nutrients.Sodium;
  const allUnknownAreQuantifiedSalt=sodium?.unknown.every(x=>quantified.has(x));
  const sodiumScenarios=!unresolved.length&&saltTeaspoons>0&&allUnknownAreQuantifiedSalt&&
    Number.isFinite(sodium?.low)&&saltReview?.brands?.length===2
      ? saltReview.brands.map(b=>({name:b.name,mg:sodium.low+saltTeaspoons*b.mgPerTeaspoon/review.portionCount,knownMg:sodium.low,teaspoons:saltTeaspoons,mgPerTeaspoon:b.mgPerTeaspoon,divisor:review.portionCount,source:b.source}))
      : [];
  const subtotals=Object.fromEntries(Object.entries(result.nutrients).filter(([,v])=>v.status==="partial" && v.low!==null).map(([k,v])=>[k,v.low]));
  return {nutrients,subtotals,parts,omitted,unresolved,portionCount:review.portionCount,servingDescription:review.servingDescription??null,
    assumptions:review.assumptions,knownAddedSugar,knownSodium,sodiumScenarios};
}
