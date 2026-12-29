// Component energies are already expressed per serving. Never normalize shares against creator calories or rounded labels.
/** @param {{name:string,calories:number|null}[]} parts @param {number|null} [completeTotal] */
export function calorieContributionSummary(parts,completeTotal=null){
 const byLine=new Map();let allKnown=parts.length>0;
 for(const p of parts){if(typeof p.calories!=='number'||!Number.isFinite(p.calories)||p.calories<0){allKnown=false;continue;}byLine.set(p.name,(byLine.get(p.name)??0)+p.calories);}
 const total=[...byLine.values()].reduce((a,b)=>a+b,0);
 if(!(total>0))return {calorieSources:[],calorieBreakdownStatus:'unavailable',calorieBreakdownTotal:null};
 const complete=allKnown&&Number.isFinite(completeTotal)&&completeTotal>0&&Math.abs(total-completeTotal)<=Math.max(1e-8,completeTotal*1e-9);
 return {calorieSources:[...byLine].filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).map(([name,calories])=>({name,calories,share:100*calories/total})),calorieBreakdownStatus:complete?'complete':'partial',calorieBreakdownTotal:total};
}
