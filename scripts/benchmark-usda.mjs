import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateUSDA} from '../src/lib/nutrition-usda.mjs';
const data=JSON.parse(readFileSync(new URL('./fixtures/usda-benchmark.json',import.meta.url)));
const round=x=>Number(x.toFixed(2));
let checks=0,flags=0;
for(const [id,r] of Object.entries(data.recipes)){
 const result=calculateUSDA(id,r.items.map(i=>i.line),r.yield,data.recipes,data);
 assert.ok(result,id);
 console.log(id+' — '+r.source+'; portion '+r.serving);
 for(const [name,target] of Object.entries(r.reference)){
   const actual=result.nutrients[name];assert.ok(Number.isFinite(actual),id+' '+name);
   // Rounded published values have limited precision. Absolute floors (2 kcal, 5 mg sodium, or 0.5g) avoid misleading ratios near zero.
   const tolerance=typeof target==='number'?Math.max(Math.abs(target)*0.05,name==='Calories'?2:name==='Sodium'?5:0.5):null;
   const pass=typeof target==='number'?Math.abs(actual-target)<=tolerance:actual<target.lessThan;
   checks++;if(!pass) flags++;
   console.log(JSON.stringify({nutrient:name,actual:round(actual),reference:target,percentDifference:typeof target==='number'&&target!==0?round(100*(actual-target)/target):null,tolerance,result:pass?'within goal':'FLAG'}));
 }
}
console.log(`${checks-flags}/${checks} within benchmark tolerance; ${flags} outside tolerance.`);
// Audit, not an artificial green gate: no reference values modified, all deviations remain visible.
