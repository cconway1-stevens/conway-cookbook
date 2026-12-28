import fs from 'node:fs';import {gunzipSync} from 'node:zlib';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const repo=process.env.COOKBOOK_REPO??process.cwd();
const {adaptUSDAReview,generateReviewedNutrition}=await import(pathToFileURL(path.join(repo,'src/lib/reviewed-nutrition-generator.mjs')));
const fixture=new URL('../fixtures/mapping-frozen.json',import.meta.url);
const data=JSON.parse(fs.existsSync(fixture)?fs.readFileSync(fixture):gunzipSync(Buffer.from(fs.readFileSync(new URL('../fixtures/mapping-frozen.json.gz.b64',import.meta.url),'utf8'),'base64')));
const refs=JSON.parse(fs.readFileSync(new URL('../fixtures/references.json',import.meta.url)));
const rows=[];
for(const [id,r] of Object.entries(data.recipes)){
 const adapted=adaptUSDAReview(r,data);const out=generateReviewedNutrition({lines:r.items.map(i=>i.line),yieldText:r.yield,...adapted});assert.ok(out.nutrients,id);
 const unsupported=r.items.filter(i=>i.tier==='unmapped'), uncertain=r.items.filter(i=>i.tier==='conditional proxy');
 const checks=Object.entries(refs[id].reference).map(([name,target])=>{
  const refMismatch=Math.abs(target-refs[id].ingredientSum[name])>1e-4; const v=out.nutrients[name], scenario=!refMismatch&&v.status==='estimate'&&unsupported.length===0?v.low:null;
  const highConfidence=uncertain.length===0?scenario:null;
  const score=a=>a===null?null:{actual:a,strict:Math.abs(a-target)<=Math.abs(target)*.05+1e-8,practical:Math.abs(a-target)<=Math.max(Math.abs(target)*.05,name==='Calories'?2:.5)};
  return {name,target,highConfidence:score(highConfidence),genericScenario:score(scenario),knownSubtotal:v.low,unavailableReason:highConfidence===null?([...(refMismatch?['Reference dish nutrient does not equal source ingredient sum']:[]),...unsupported.map(i=>i.line+': '+i.excluded),...uncertain.map(i=>i.line+': '+i.why),...v.unknown].join('; ')||'Missing source nutrient value'):null,sources:out.parts.filter(p=>p.contributions[name]?.low!==null).map(p=>({line:p.line,fdc:p.foodId,source:p.source,grams:p.grams,contribution:p.contributions[name].low}))};
 });
 rows.push({id,source:r.source,referenceMass:refs[id].mass,componentMass:refs[id].ingredientSum.mass,referenceMismatch:Object.keys(refs[id].reference).filter(k=>Math.abs(refs[id].reference[k]-refs[id].ingredientSum[k])>1e-4),unsupportedCount:unsupported.length,conditionalCount:uncertain.length,omissions:out.omissions,checks});
}
const scores=(cs,mode)=>({checks:cs.length,available:cs.filter(c=>c[mode]!==null).length,strict:cs.filter(c=>c[mode]?.strict).length,practical:cs.filter(c=>c[mode]?.practical).length});
const all=rows.flatMap(r=>r.checks),summary={recipes:rows.length,highConfidence:scores(all,'highConfidence'),genericScenario:scores(all,'genericScenario'),highConfidenceDishes:rows.filter(r=>r.checks.some(c=>c.highConfidence!==null)).length,scenarioDishes:rows.filter(r=>r.checks.some(c=>c.genericScenario!==null)).length};
console.log(JSON.stringify(summary,null,2));fs.writeFileSync(new URL('../reports/results.json',import.meta.url),JSON.stringify({summary,rows},null,2)+'\n');
