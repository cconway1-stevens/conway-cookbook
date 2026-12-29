// Evidence-bound offline review. A manifest binds the exact ingredient sequence,
// declared recipe yield and source URL. Stored calculation outputs never enter
// this path: the current shared calculator recomputes from reviewed controls.
import {importNutrition} from './import-nutrition.mjs';
import {normalizeLine,servingCount} from './nutrition-text.mjs';
import {identityKey} from './nutrition-identity.mjs';
import {samePortions} from './nutrition-quantity.mjs';

const own=(x,k)=>Object.hasOwn(x,k);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nonempty=x=>typeof x==='string'&&!!normalizeLine(x);
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const allowed=(x,keys)=>record(x)&&Object.keys(x).every(k=>keys.includes(k));
const validUrl=value=>{
  if(!nonempty(value)||value!==value.trim())return false;
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}
};
const validId=id=>typeof id==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
const validRecipeSource=url=>url===null||validUrl(url);
const controlKeys=['choices','products','dataset','batchGrams','servingGrams','moisturePercent','confirmedMatches'];
const invalid=reason=>({status:'unreviewed',reason:'Imported nutrition review: '+reason});
const normalizedLines=lines=>Array.isArray(lines)&&lines.length&&lines.every(nonempty)?lines.map(normalizeLine):null;
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const recipeLines=ingredients=>Array.isArray(ingredients)?ingredients.flatMap(g=>typeof g==='string'?[g]:record(g)&&Array.isArray(g.items)?g.items:[null]):null;

function validateControls(controls,lines){
  if(!allowed(controls,controlKeys))return false;
  if(!['legacy','survey'].includes(controls.dataset??'legacy'))return false;
  if(!Array.isArray(controls.choices??[]))return false;
  const choices=controls.choices??[];
  const seen=new Set();
  for(const c of choices){
    if(!allowed(c,['index','line','fdc','grams','quantity'])||!Number.isInteger(c.index)||c.index<0||c.index>=lines.length||seen.has(c.index)||
       !nonempty(c.line)||normalizeLine(c.line)!==lines[c.index]||!/^\d+$/.test(String(c.fdc??''))||own(c,'grams')===own(c,'quantity'))return false;
    seen.add(c.index);
    if(own(c,'grams')&&!positive(c.grams))return false;
    if(own(c,'quantity')){
      const q=c.quantity;
      if(!record(q)||!nonempty(q.method)||!nonempty(q.source))return false;
      const base=['kind','method','source'];
      if(q.kind==='measured'){if(!allowed(q,[...base,'state','grams','inputGrams']))return false;}
      else if(q.kind==='cooking-yield'){if(!allowed(q,[...base,'basis','inputGrams','yieldPercent']))return false;}
      else if(q.kind==='raw-retention'){if(!allowed(q,[...base,'basis','inputGrams','cookedGrams','factors']))return false;}
      else return false;
    }
  }
  if(!record(controls.products??{}))return false;
  for(const [key,p] of Object.entries(controls.products??{})){
    if(!nonempty(key)||!allowed(p,['description','source','basisGrams','labelServing','nutrients'])||
      !nonempty(p.description)||!validUrl(p.source)||!positive(p.basisGrams)||!record(p.nutrients)||!Object.keys(p.nutrients).length||
      (own(p,'labelServing')&&!nonempty(p.labelServing)))return false;
    // The shared calculator validates nutrient names, values, ranges and mass.
  }
  for(const key of ['batchGrams','servingGrams'])if(own(controls,key)&&!positive(controls[key]))return false;
  if(own(controls,'moisturePercent')&&(!Number.isFinite(controls.moisturePercent)||controls.moisturePercent<=-100))return false;
  if(own(controls,'confirmedMatches')){
    if(!Array.isArray(controls.confirmedMatches)||!controls.confirmedMatches.length)return false;
    for(const m of controls.confirmedMatches)if(!allowed(m,['index','foodId','grams','basis','source'])||
      !Number.isInteger(m.index)||m.index<0||m.index>=lines.length||!nonempty(m.foodId)||
      (m.grams!==null&&!positive(m.grams))||!nonempty(m.basis)||!validUrl(m.source))return false;
  }
  return !!(choices.length||Object.keys(controls.products??{}).length||own(controls,'batchGrams')||own(controls,'moisturePercent')||own(controls,'confirmedMatches'));
}

/** @param {{recipeId:string,lines:string[],yieldText:string,sourceUrl?:string|null,manifest:unknown}} input */
export function calculateReviewedImport({recipeId,lines,yieldText,sourceUrl=null,manifest}){
  const current=normalizedLines(lines);
  if(!current||!validId(recipeId)||!nonempty(yieldText)||!validRecipeSource(sourceUrl)||
    !allowed(manifest,['version','recipeId','lines','yield','source','controls'])||manifest.version!==1||manifest.recipeId!==recipeId||
    !same(current,manifest.lines)||manifest.yield!==normalizeLine(yieldText)||manifest.source!==sourceUrl)
    return invalid('stale or mismatched recipe ingredients, yield or source URL. Review again.');
  if(!validateControls(manifest.controls,current))return invalid('invalid controls or missing explicit review evidence.');
  const controls=manifest.controls;
  const {confirmedMatches,...calculationControls}=controls;
  const measured=own(controls,'batchGrams')||own(controls,'servingGrams')||own(controls,'moisturePercent');
  const declared=servingCount(manifest.yield);
  // Weight and moisture evidence can resolve an ambiguous original yield, but a
  // numeric declared count cannot be silently contradicted by another denominator.
  const calculatedYield=measured&&(!declared||own(controls,'moisturePercent'))?'':manifest.yield;
  const choices=(controls.choices??[]).map(c=>({...c,line:current[c.index]}));
  let result;
  try {result=importNutrition({...calculationControls,choices,lines:current,yieldText:calculatedYield});}
  catch{return invalid('calculator rejected the supplied evidence.');}
  if(result.reason||!result.parts||!result.nutrients)return invalid(result.reason??'unable to calculate from reviewed evidence.');
  if(measured&&declared&&!samePortions(result.portions,declared))return invalid('measured portions conflict with the declared recipe yield.');
  if(confirmedMatches){
    // Explicitly accepted automatic matches bind identities and measured
    // bases, not cached nutrient totals. Future matching changes invalidate.
    const actual=result.parts.map(p=>({index:p.index,foodId:String(p.foodId),grams:p.grams,basis:p.basis,source:p.source}));
    if(result.omissions?.length||actual.length!==confirmedMatches.length||actual.some((a,i)=>{
      const b=confirmedMatches[i];return a.index!==b.index||a.foodId!==b.foodId||a.grams!==b.grams||a.basis!==b.basis||a.source!==b.source;
    }))return invalid('a confirmed automatic match or quantity changed, or a required ingredient is unresolved. Review again.');
  }
  // Fail closed if any explicit choice/product became unsupported or was ignored
  // (e.g. dataset changed, name no longer matches, quantity became invalid).
  for(const choice of choices)if(!result.parts.some(p=>p.index===choice.index&&String(p.foodId)===String(choice.fdc)))
    return invalid('a confirmed food choice could not be applied. Review its identity and quantity.');
  for(const [name] of Object.entries(controls.products??{}))if(!result.parts.some(p=>p.foodId==='product:'+identityKey(name)))
    return invalid('a supplied product label could not be applied to its exact named ingredient.');
  return {...result,manifestReviewed:true,assumptions:'Current recipe-bound reviewed controls reapplied; any other automatic food matches remain provisional. '+result.assumptions};
}

// A user explicitly pairs an offline calculator export with a recipe. The
// export may include a calculated result; never retain it. If provided, its
// source must match exactly. Older offline exports have no source field, so the
// binder records the supplied recipe's source now (not a guessed attribution).
export function bindReviewedImport(recipeId,recipe,reviewExport){
  const lines=normalizedLines(recipeLines(recipe?.ingredients));
  const yieldText=nonempty(recipe?.servings)?normalizeLine(recipe.servings):null;
  const sourceUrl=recipe?.source?.url??null;
  if(!validId(recipeId)||!lines||!yieldText||!validRecipeSource(sourceUrl)||!record(reviewExport))throw Error('A valid recipe slug, ingredients, yield and matching offline review export are required.');
  const exported=normalizedLines(recipeLines(reviewExport.ingredients??reviewExport.lines));
  const exportSource=own(reviewExport,'sourceUrl')?reviewExport.sourceUrl:(record(reviewExport.source)?reviewExport.source.url:reviewExport.source);
  if(!same(lines,exported)||(exportSource!==undefined&&exportSource!==sourceUrl))throw Error('Offline review ingredients or source do not match this recipe.');
  const measured=reviewExport.batchGrams!==undefined||reviewExport.servingGrams!==undefined||reviewExport.moisturePercent!==undefined;
  if((!measured||reviewExport.servings!==undefined&&reviewExport.servings!=='')&&
      (!nonempty(reviewExport.servings)||normalizeLine(reviewExport.servings)!==yieldText))throw Error('Offline review yield does not match this recipe.');
  const controls=Object.fromEntries(controlKeys.filter(k=>own(reviewExport,k)&&reviewExport[k]!==undefined).map(k=>[k,structuredClone(reviewExport[k])]));
  if(Array.isArray(controls.choices))controls.choices=controls.choices.map(c=>record(c)&&nonempty(c.line)?{...c,line:normalizeLine(c.line)}:c);
  const manifest={version:1,recipeId,lines,yield:yieldText,source:sourceUrl,controls};
  const result=calculateReviewedImport({recipeId,lines,yieldText,sourceUrl,manifest});
  if(!result.manifestReviewed)throw Error(result.reason);
  return manifest;
}
