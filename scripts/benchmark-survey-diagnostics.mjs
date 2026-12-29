// Explain the USDA survey strict failures without relaxing any threshold.
import {importNutrition} from '../src/lib/import-nutrition.mjs';
import cases from '../benchmarks/mixed/survey.json' with {type:'json'};
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const results=[];
for(const c of cases){
  const r=importNutrition({lines:c.inputs.map(i=>i.line),dataset:'survey',moisturePercent:c.moisture,servingGrams:100});
  assert.deepEqual(r.parts.map(p=>p.foodId),c.inputs.map(i=>i.fdc),c.id);
  for(const [name,target] of Object.entries(c.reference)){
    const n=r.nutrients[name];assert.equal(n.status,'estimate',c.id+' '+name);
    const actual=n.low, absoluteError=Math.abs(actual-target);
    const precision=['Calories','Sodium'].includes(name)?0:name==='Fiber'?1:name==='Saturated Fat'?3:2;
    const halfUnit=0.5*10**(-precision);
    results.push({id:c.id,food:c.title,nutrient:name,unit:n.unit,reference:target,actual,absoluteError,
      strict:absoluteError<=Math.abs(target)*.05+1e-10,withinReportingHalfUnit:absoluteError<=halfUnit+1e-10,halfUnit});
  }
}
assert.equal(cases.length,335);assert.equal(results.length,2345);
const strictFails=results.filter(x=>!x.strict);
const compatibleWithReportingPrecision=strictFails.filter(x=>x.withinReportingHalfUnit);
const outside=strictFails.filter(x=>!x.withinReportingHalfUnit);
const breakdown=Object.fromEntries([...new Set(results.map(x=>x.nutrient))].map(k=>{const a=results.filter(x=>x.nutrient===k);return [k,{n:a.length,strict:a.filter(x=>x.strict).length,strictFailuresWithinReportingHalfUnit:a.filter(x=>!x.strict&&x.withinReportingHalfUnit).length,failingBoth:a.filter(x=>!x.strict&&!x.withinReportingHalfUnit).length,maxAbsoluteError:Math.max(...a.map(x=>x.absoluteError))}]}));
const report={scope:'Same-source USDA survey composition with exact component identities and documented moisture change. Reporting precision is diagnostic, not a 5% pass.',checks:results.length,strictPass:results.length-strictFails.length,strictFailures:strictFails.length,
  strictFailuresWithinReportingHalfUnit:compatibleWithReportingPrecision.length,strictFailuresOutsideReportingHalfUnit:outside.length,breakdown,outside,results};
console.log(JSON.stringify({...report,results:undefined},null,2));
if(process.env.SURVEY_DIAGNOSTICS_REPORT)writeFileSync(process.env.SURVEY_DIAGNOSTICS_REPORT,JSON.stringify(report,null,2)+'\n');
