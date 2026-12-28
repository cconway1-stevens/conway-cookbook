import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const repo=process.env.COOKBOOK_REPO??process.cwd();
const {adaptUSDAReview,generateReviewedNutrition}=await import(pathToFileURL(path.join(repo,'src/lib/reviewed-nutrition-generator.mjs')));
const {roundedLabelEquivalent}=await import(pathToFileURL(path.join(repo,'src/lib/nutrition-rounding.mjs')));
const data=JSON.parse(fs.readFileSync(new URL('../fixtures/mapping-frozen.json',import.meta.url)));
const refs=Object.fromEntries(JSON.parse(fs.readFileSync(path.join(repo,'benchmarks/recipes/fixtures/va-100-reference.json'))).recipes.map(r=>[r.id,r.reference]));
const rows=[];
for(const [id,r] of Object.entries(data.recipes)){
 const adapted=adaptUSDAReview(r,data);const out=generateReviewedNutrition({lines:r.items.map(i=>i.line),yieldText:r.yield,...adapted});
 assert.ok(out.nutrients,id);
 const checks=Object.entries(refs[id]).map(([name,target])=>{
  const v=out.nutrients[name]; const actual=!r.sourceHold&&v.status==='estimate'?v.low:null;
  return {name,target,actual,knownSubtotal:v.low,unavailableReason:actual===null?(r.sourceHold?r.assumptions:[...v.unknown].join('; ')):null,sources:out.parts.filter(p=>p.contributions[name]?.low!==null).map(p=>({line:p.line,fdc:p.foodId,source:p.source,grams:p.grams,contribution:p.contributions[name].low})),strict:actual===null?null:Math.abs(actual-target)<=Math.abs(target)*.05+1e-8,practical:actual===null?null:Math.abs(actual-target)<=Math.max(Math.abs(target)*.05,name==='Calories'?2:name==='Sodium'?5:.5),roundedEquivalent:actual===null?null:roundedLabelEquivalent(name,actual,v.unit,target)};
 });
 rows.push({id,title:r.title,source:r.source,assumptions:r.assumptions,omissions:out.omissions,checks});
 console.log(id,checks.map(c=>[c.name,c.actual?.toFixed(2)??null,c.target,c.strict]).map(x=>x.join(':')).join(' '));
}
const scores=cs=>({checks:cs.length,available:cs.filter(c=>c.actual!==null).length,strict:cs.filter(c=>c.strict).length,practical:cs.filter(c=>c.practical).length,roundedEquivalent:cs.filter(c=>c.roundedEquivalent).length});
const all=rows.flatMap(r=>r.checks);const summary={recipes:rows.length,scoredRecipes:rows.filter(r=>r.checks.some(c=>c.actual!==null)).length,all:scores(all),core:scores(all.filter(c=>['Calories','Protein','Fat','Carbohydrates'].includes(c.name)))};
console.log('SUMMARY',summary);fs.writeFileSync(new URL('../reports/results.json',import.meta.url),JSON.stringify({summary,rows},null,2)+'\n');
