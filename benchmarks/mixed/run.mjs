import {roundedLabelEquivalent} from '../../src/lib/nutrition-rounding.mjs';
import {importNutrition} from '../../src/lib/import-nutrition.mjs';
import cases from './100.json' with {type:'json'};
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';

assert.equal(new Set(cases.map(r=>r.id)).size,100);
const rows=[];
const totals={};
let complete=0;
for (const {id,title,inputs,reference} of cases) {
  const lines=inputs.map(i=>i.line);
  const batchGrams=lines.reduce((sum,line)=>sum+parseFloat(line),0);
  const result=importNutrition({lines,yieldText:'1'});
  assert.deepEqual(result.parts.map(p=>p.foodId),inputs.map(i=>i.fdc),id);
  let passed=true;
  for (const [nutrient,target] of Object.entries(reference)) {
    const est=result.nutrients[nutrient];
    const actual=est.status==='estimate'?est.low*100/batchGrams:null;
    const hit=actual!==null && Math.abs(actual-target)<=0.05*target+1e-10;
    const t=totals[nutrient]??={strict:0,unknown:0};
    if(hit)t.strict++;
    if(actual===null)t.unknown++;
    if(!hit)passed=false;
    const roundedEquivalent=roundedLabelEquivalent(nutrient,actual,est.unit,target);
    rows.push({id,title,nutrient,target,actual,hit,roundedEquivalent,source:'https://fdc.nal.usda.gov/food-details/'+id+'/nutrients'});
  }
  if(passed)complete++;
}
assert.equal(rows.length,700);
console.table(totals);
console.log('Strict:',rows.filter(x=>x.hit).length,'/ 700. Display equivalence only:',rows.filter(x=>x.roundedEquivalent).length,'/ 700');
console.log('All seven within 5%:',complete,'/ 100');
const csv=[Object.keys(rows[0]),...rows.map(Object.values)].map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
if(process.env.NUTRITION_REPORT)writeFileSync(process.env.NUTRITION_REPORT,csv);
const baseline=new URL('baseline.json',import.meta.url);
if (process.argv.includes('--strict')) {
  assert.equal(complete,100,'Accuracy target unmet. See individual comparisons.');
} else {
  const prior=JSON.parse(readFileSync(baseline,'utf8'));
  for (const row of rows) {
    const key=row.id+'/'+row.nutrient;
    assert.ok(Object.hasOwn(prior,key),key);
    const old=prior[key];
    if(old===null)continue;
    assert.notEqual(row.actual,null,key);
    assert.ok(Math.abs(row.actual-row.target)<=Math.abs(old-row.target)+1e-8,key+' regressed');
  }
}
