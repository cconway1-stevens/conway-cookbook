import { readFileSync } from 'node:fs';
import { calculateUSDA } from '../src/lib/nutrition-usda.mjs';
import assert from 'node:assert/strict';
const f=JSON.parse(readFileSync(new URL('./fixtures/usda-upgrade-benchmark.json',import.meta.url)));
function report(recipe,data){const r=data.recipes[recipe],z=calculateUSDA(recipe,r.items.map(x=>x.line),r.yield,data.recipes,data);assert.ok(z,recipe);
return Object.entries(r.reference).map(([nutrient,target])=>{const actual=z.nutrients[nutrient],tol=typeof target==='number'?Math.max(.05*target,nutrient==='Calories'?2:nutrient==='Sodium'?5:.5):null;
return {nutrient,actual,reference:target,percentDifference:typeof target==='number'&&target!==0&&actual!==null?100*(actual-target)/target:null,status:actual===null?'unknown':(typeof target==='number'?Math.abs(actual-target)<=tol:actual<target.lessThan)?'within goal':'FLAG'};});}
function mapped(data,id,replaces){let v=JSON.parse(JSON.stringify(data));for(const x of v.recipes[id].items)for(const c of x.components??[])if(replaces[c.fdc]){c.fdc=replaces[c.fdc];if(c.portion)c.note='Old USDA food portion weight retained as documented proxy.';}return v;}
const summary=results=>results.flat().reduce((s,x)=>(s[x.status]=(s[x.status]??0)+1,s),{});
let baseline=Object.keys(f.recipes).map(id=>report(id,f));console.log('Baseline',summary(baseline));
let upgraded=mapped(f,'honey-lime-chicken',{173627:2646171});let exact=Object.keys(f.recipes).map(id=>report(id,upgraded));console.log('Exact chicken candidate, all recipes',summary(exact));console.log(JSON.stringify(exact[1],null,2));
for(const scenario of f.scenarios.slice(1)){let v=mapped(upgraded,scenario.id,scenario.replaces);console.log('Sensitivity only — '+scenario.name,JSON.stringify(report(scenario.id,v)));}
let sweetened=mapped(upgraded,'carrot-raisin-salad',{170170:168586});console.log('Conditional aggregate if sweetened coconut verified:',summary(Object.keys(f.recipes).map(id=>report(id,sweetened))));
