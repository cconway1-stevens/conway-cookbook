import {sameLines} from './nutrition-text.mjs';
// Reusable source-backed, reviewed recipe nutrition calculator.
// Each source record is per 100g (database) or declared label serving (brand).
// Missing nutrients, unreviewed required ingredients, and unmeasured additions
// remain incomplete rather than being interpreted as zero.
const GRAMS={g:1,oz:28.349523125,lb:453.59237};
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function bounds(v){if(valid(v))return [v,v];if(v&&valid(v.min)&&valid(v.max)&&v.max>=v.min)return [v.min,v.max];return null;}
export function generateReviewedNutrition({lines, yieldText, review, data, portionCount=review?.portions?.[0]}) {
  if(!review||review.yield!==yieldText||!sameLines(lines,review.items))return {status:'unreviewed',reason:'Ingredient or yield review missing/stale'};
  const count=portionCount??review.portions?.[0];if(!Number.isFinite(count)||count<=0||!review.portions.includes(count))throw new Error('Unreviewed portion count');
  const totals=Object.fromEntries(Object.keys(data.units).map(k=>[k,{low:0,high:0,unknown:[],known:0}]));
  const parts=[],omissions=[];
  for(const [index,item] of review.items.entries()){
    if(item.extraUnknown?.length){
      for(const key of item.extraUnknown)if(totals[key])totals[key].unknown.push(item.line+' (extra unmeasured)');
      omissions.push({index,line:item.line,reason:'Additional cooking fat unmeasured',kind:'scenario-excluded'});
    }
    if(item.omitted){
      if(!['scenario-excluded','unresolved'].includes(item.kind))throw new Error('Missing omission kind');
      omissions.push({index,line:item.line,reason:item.omitted,kind:item.kind});
      for(const [key,v] of Object.entries(totals))if(item.kind==='unresolved'||item.mask?.includes(key))v.unknown.push(item.line+' (unquantified ingredient)');
      continue;
    }
    if(!item.components?.length)throw new Error('No reviewed food match: '+item.line);
    for(const c of item.components){
      const f=data.foods[c.id];if(!f)throw new Error('Unknown food ID '+c.id);
      if ([c.mass,c.portion,c.labelServings].filter(x=>x!==undefined).length!==1)throw new Error('Ambiguous quantity');
      let scale,basis,grams=null,portionFood;
      if(c.labelServings!==undefined){if(!f.labelServing||!valid(c.labelServings)||c.labelServings===0)throw new Error('Bad product portion');scale=c.labelServings;if(valid(f.basisGrams))grams=scale*f.basisGrams;basis=scale+' × '+f.labelServing;}
      else {
        if(!valid(f.basisGrams)||f.basisGrams===0)throw new Error('Missing food weight basis');
        if(c.mass){grams=c.mass.amount*GRAMS[c.mass.unit];basis=c.mass.amount+' '+c.mass.unit;}
        else{const p=data.portions[c.portion];if(!p||(String(p.id)!==String(c.id)&&!c.portionFoodProxy))throw new Error('Portion/food mismatch: '+c.id);grams=p.grams*c.factor;if(String(p.id)!==String(c.id))portionFood=p.id;basis=c.factor+' × '+p.amount+' '+p.description+' ('+grams.toFixed(1)+' g; source portion '+c.portion+')';}
        if(!valid(grams)||grams===0)throw new Error('Invalid reviewed weight');
        scale=grams/f.basisGrams;
      }
      if(!Number.isFinite(scale)||scale<=0)throw new Error('Invalid quantity scale');
      if(c.retentionFactors && (!valid(c.finalGrams)||c.finalGrams===0||!c.quantityEvidence))throw new Error('Retention requires explicit preparation evidence');
      /** @type {Record<string,{low:number|null,high:number|null,unit:string}>} */
      const contributions={};
      /** @type {Record<string,{sourceLow:number|null,sourceHigh:number|null,retention:number|null,unit:string,status:string}>} */
      const nutrientInputs={};
      for(const [key,t] of Object.entries(totals)){
        const n=bounds(f.nutrients[key]);
        const factor=c.retentionFactors?c.retentionFactors[key]:1;
        nutrientInputs[key]={sourceLow:n?.[0]??null,sourceHigh:n?.[1]??null,retention:factor??null,unit:data.units[key],
          status:!n?'source-unavailable':c.mask?.includes(key)?'excluded':factor===undefined?'retention-unavailable':'used'};
        if(!n||c.mask?.includes(key)||factor===undefined){
          t.unknown.push(item.line+' ('+f.description+')');
          contributions[key]={low:null,high:null,unit:data.units[key]};
          continue;
        }
        if(!valid(factor)||factor>1)throw new Error('Invalid nutrient retention factor');
        const low=n[0]*scale*factor,high=n[1]*scale*factor;
        if(![low,high,t.low+low,t.high+high,low/count,high/count,(t.low+low)/count,(t.high+high)/count].every(Number.isFinite))throw new Error('Non-finite nutrient arithmetic');
        t.low+=low;t.high+=high;t.known++;
        // Same component amount added to total, expressed per reviewed portion.
        contributions[key]={low:low/count,high:high/count,unit:data.units[key]};
      }
      parts.push({index,line:item.line,foodId:c.id,food:f.description,evidence:f.evidence,source:f.source,type:f.type,basis,grams,portionFood,calories:contributions.Calories?.low===contributions.Calories?.high?contributions.Calories?.low??null:null,note:c.note??f.notes??'',...(c.quantityEvidence?{quantityEvidence:c.quantityEvidence}:{}),...(c.finalGrams!==undefined?{finalGrams:c.finalGrams}:{}),calculation:{scale,divisor:count,grams,sourceBasisGrams:valid(f.basisGrams)?f.basisGrams:null,sourceLabelServing:f.labelServing??null,labelServings:c.labelServings??null,nutrients:nutrientInputs},addedSugarFPID:contributions['Added Sugar']?.low!=null?f.addedSugarFPID??null:null,contributions});
    }
  }
  const nutrients=Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,{
    status:v.unknown.length?'partial':v.low!==v.high?'range':'estimate',
    low:v.known?v.low/count:null,high:v.known?v.high/count:null,unknown:[...new Set(v.unknown)],unit:data.units[k]
  }]));
  return {status:Object.values(nutrients).some(x=>x.status==='partial')?'partial':'reviewed',portions:count,assumptions:review.assumptions,sources:review.sources??[],preparationScenario:review.preparationScenario??null,parts,omissions,nutrients};
}

// Adapt the cookbook's existing reviewed USDA input records to the shared generator.
// Existing sodium brand scenarios and added-sugar evidence remain in the original
// display engine; this adapter only reports what can be independently reproduced.
export function adaptUSDAReview(review,data,addedSugarReview=null){
 if(!review)return null;
 const foods=Object.fromEntries(Object.entries(data.foods).map(([id,f])=>{const nutrients={...f.nutrients};const rule=addedSugarReview?.foods?.[id];let addedSugarFPID=f.addedSugarFPID??null;if(rule?.description===f.description&&nutrients["Added Sugar"]===undefined){if(rule.rule==='zero-unsweetened'){nutrients["Added Sugar"]=0;addedSugarFPID=rule.fpid??null;}else if(rule.rule==='total-sugar-as-added'&&valid(nutrients.Sugar))nutrients["Added Sugar"]=nutrients.Sugar;}return[id,{...f,nutrients,addedSugarFPID,basisGrams:100,source:`https://fdc.nal.usda.gov/food-details/${id}/nutrients`,type:'USDA reviewed food'}];}));
 const portions=Object.fromEntries(Object.entries(data.portions).map(([k,p])=>[k,{...p,id:p.fdc,description:p.description||p.modifier||p.unit}]));
 return {review:{yield:review.yield,portions:[review.portionCount],assumptions:review.assumptions,sources:review.sources??[],preparationScenario:review.preparationScenario??null,items:review.items.map(i=>i.unresolved?{line:i.line,omitted:i.unresolved,kind:'unresolved'}:i.excluded?{line:i.line,omitted:i.excluded,kind:'scenario-excluded',mask:i.mask}: {line:i.line,extraUnknown:i.extraUnknown,components:i.components.map(c=>({...c,id:c.fdc,portionFoodProxy:!!c.note}))})},data:{foods,portions,units:data.units}};
}
