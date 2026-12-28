import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const repo=process.env.COOKBOOK_REPO??process.cwd();
const {calculateUSDA}=await import(pathToFileURL(path.join(repo,'src/lib/nutrition-usda.mjs')));
const {roundedLabelEquivalent}=await import(pathToFileURL(path.join(repo,'src/lib/nutrition-rounding.mjs')));
const fixtures=process.env.BENCHMARK_FIXTURES??new URL('../fixtures/',import.meta.url).pathname;
const unit=name=>name==='Calories'?'kcal':name==='Sodium'?'mg':'g';
const core=name=>['Calories','Protein','Fat','Carbohydrates'].includes(name);
const caveats={
  'va-pdf-128':'Published recipe allows extra unspecified milk; recipe quantities do not explain the published 225 kcal. Reference questioned after the initial audit.',
  'va-pdf-20':'The stated 2 tbsp peanut butter alone can exceed the reported 10 g total fat. Reference questioned after the initial audit.'
};

function scores(rows) {
  return {count:rows.length,available:rows.filter(x=>x.actual!==null).length,
    unavailable:rows.filter(x=>x.actual===null).length,strict:rows.filter(x=>x.strict).length,
    practical:rows.filter(x=>x.floor).length,roundedEquivalent:rows.filter(x=>x.roundedEquivalent).length,
    strictOrRounded:rows.filter(x=>x.strict||x.roundedEquivalent).length};
}

for(const filename of ['va-6-pilot.json','icn-3-pilot.json']){
  const data=JSON.parse(fs.readFileSync(path.join(fixtures,filename)));
  const records=[];
  for(const [id,r] of Object.entries(data.recipes)){
    const out=calculateUSDA(id,r.items.map(x=>x.line),r.yield,data.recipes,data);
    assert.ok(out,id);
    const stats=Object.entries(r.reference).map(([name,target])=>{
      const actual=out.nutrients[name];
      return {name,target,actual:actual===null?null:+actual.toFixed(3),
        strict:actual===null?null:Math.abs(actual-target)<=Math.abs(target)*.05+1e-8,
        floor:actual===null?null:Math.abs(actual-target)<=Math.max(Math.abs(target)*.05,name==='Calories'?2:name==='Sodium'?5:.5),
        roundedEquivalent:roundedLabelEquivalent(name,actual,unit(name),target)};
    });
    records.push({id,title:r.title,stats,assumptions:r.assumptions,referenceCaveat:caveats[id]??null});
  }
  const all=records.flatMap(r=>r.stats), caveated=records.filter(r=>r.referenceCaveat), reviewed=records.filter(r=>!r.referenceCaveat).flatMap(r=>r.stats);
  const report={fixture:filename,recipes:records.length,all:scores(all),core:scores(all.filter(x=>core(x.name))),
    sensitivityExcludingPostHocQuestionedReferences:{note:'Post-hoc sensitivity analysis only. Original all-case score remains authoritative; pre-register caveats before a new holdout. Printed reference recipes are not necessarily FDA-regulated labels.',excluded:caveated.map(r=>({id:r.id,reason:r.referenceCaveat})),scores:scores(reviewed)},records};
  console.log(JSON.stringify(report,null,2));
  if(process.env.BENCHMARK_WORK) fs.writeFileSync(path.join(process.env.BENCHMARK_WORK,filename.replace('-pilot','-results')),JSON.stringify(report,null,2)+'\n');
}
