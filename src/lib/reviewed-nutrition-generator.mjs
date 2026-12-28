// Reusable source-backed, reviewed recipe nutrition calculator.
// Each source record is per 100g (database) or declared label serving (brand).
// Missing nutrients, unreviewed required ingredients, and unmeasured additions
// remain incomplete rather than being interpreted as zero.
const GRAMS={g:1,oz:28.349523125,lb:453.59237};
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function bounds(v){if(valid(v))return [v,v];if(v&&valid(v.min)&&valid(v.max)&&v.max>=v.min)return [v.min,v.max];return null;}
export function generateReviewedNutrition({lines, yieldText, review, data, portionCount}) {
  if(!review||review.yield!==yieldText||JSON.stringify(lines)!==JSON.stringify(review.items.map(i=>i.line)))return {status:'unreviewed',reason:'Ingredient or yield review missing/stale'};
  const count=portionCount??review.portions?.[0];if(!Number.isInteger(count)||count<=0||!review.portions.includes(count))throw new Error('Unreviewed portion count');
  const totals=Object.fromEntries(Object.keys(data.units).map(k=>[k,{low:0,high:0,unknown:[],known:0}]));
  const parts=[],omissions=[];
  for(const item of review.items){
    if(item.omitted){
      if(!['scenario-excluded','unresolved'].includes(item.kind))throw new Error('Missing omission kind');
      omissions.push({line:item.line,reason:item.omitted,kind:item.kind});
      for(const [key,v] of Object.entries(totals))if(item.kind==='unresolved'||item.mask?.includes(key))v.unknown.push(item.line+' (unquantified ingredient)');
      continue;
    }
    if(!item.components?.length)throw new Error('No reviewed food match: '+item.line);
    for(const c of item.components){
      const f=data.foods[c.id];if(!f)throw new Error('Unknown food ID '+c.id);
      let scale,basis,grams=null,portionFood;
      if(c.labelServings!==undefined){if(!f.labelServing||!valid(c.labelServings)||c.labelServings===0)throw new Error('Bad product portion');scale=c.labelServings;basis=scale+' × '+f.labelServing;}
      else {
        if(!valid(f.basisGrams)||f.basisGrams===0)throw new Error('Missing food weight basis');
        if(c.mass){grams=c.mass.amount*GRAMS[c.mass.unit];basis=c.mass.amount+' '+c.mass.unit;}
        else{const p=data.portions[c.portion];if(!p||(String(p.id)!==String(c.id)&&!c.portionFoodProxy))throw new Error('Portion/food mismatch: '+c.id);grams=p.grams*c.factor;if(String(p.id)!==String(c.id))portionFood=p.id;basis=c.factor+' × '+p.amount+' '+p.description+' ('+grams.toFixed(1)+' g; source portion '+c.portion+')';}
        if(!valid(grams)||grams===0)throw new Error('Invalid reviewed weight');
        scale=grams/f.basisGrams;
      }
      const contributions={};
      for(const [key,t] of Object.entries(totals)){
        const n=bounds(f.nutrients[key]);
        if(!n||c.mask?.includes(key)){
          t.unknown.push(item.line+' ('+f.description+')');
          contributions[key]={low:null,high:null,unit:data.units[key]};
          continue;
        }
        const low=n[0]*scale,high=n[1]*scale;
        t.low+=low;t.high+=high;t.known++;
        // Same component amount added to total, expressed per reviewed portion.
        contributions[key]={low:low/count,high:high/count,unit:data.units[key]};
      }
      parts.push({line:item.line,foodId:c.id,food:f.description,source:f.source,type:f.type,basis,grams,portionFood,calories:contributions.Calories?.low===contributions.Calories?.high?contributions.Calories?.low??null:null,note:c.note??f.notes??'',addedSugarFPID:contributions['Added Sugar']?.low!=null?f.addedSugarFPID??null:null,contributions});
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
 return {review:{yield:review.yield,portions:[review.portionCount],assumptions:review.assumptions,sources:review.sources??[],preparationScenario:review.preparationScenario??null,items:review.items.map(i=>i.unresolved?{line:i.line,omitted:i.unresolved,kind:'unresolved'}:i.excluded?{line:i.line,omitted:i.excluded,kind:'scenario-excluded',mask:i.mask}: {line:i.line,components:i.components.map(c=>({...c,id:c.fdc,portionFoodProxy:!!c.note}))})},data:{foods,portions,units:data.units}};
}
