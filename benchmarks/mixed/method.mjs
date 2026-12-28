import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {importNutrition} from '../../src/lib/import-nutrition.mjs';
import cases from './survey.json' with {type:'json'};
import original from './100.json' with {type:'json'};
const prior=new Set(original.map(x=>x.id));
const rows=[];
for (const [group,expected] of [['original',100],['additional',235]]) {
  const sample=cases.filter(x=>prior.has(x.id)===(group==='original'));
  assert.equal(new Set(sample.map(x=>x.id)).size,expected);
  for(const [dataset,adjusted] of [['legacy',false],['legacy',true],['survey',false],['survey',true]]){
    const counts={};
    let all=0,strict=0,rounded=0;
    for(const x of sample){
      const r=importNutrition({lines:x.inputs.map(i=>i.line),dataset,moisturePercent:adjusted?x.moisture:0,servingGrams:100});
      assert.deepEqual(r.parts.map(p=>p.foodId),x.inputs.map(i=>i.fdc),x.id);
      const entries=Object.entries(x.reference);
      assert.equal(entries.length,7);
      let complete=true;
      for(const [name,target] of entries){
        const n=r.nutrients[name];
        assert.equal(n.status,'estimate',x.id+' '+name);
        const value=n.low;
        const hit=Math.abs(value-target)<=Math.abs(target)*0.05+1e-10;
        const precision=['Calories','Sodium'].includes(name)?0:name==='Fiber'?1:name==='Saturated Fat'?3:2;
        const withinPrecision=Math.abs(value-target)<=0.5*10**(-precision)+1e-10;
        counts[name]=(counts[name]??0)+Number(hit);
        if(hit) strict++; else complete=false;
        if(withinPrecision)rounded++;
        rows.push([group,dataset,adjusted,x.id,x.code,'"'+x.title.replaceAll('"','""')+'"',x.moisture,name,target,value,hit,withinPrecision]);
      }
      if(complete)all++;
    }
    if(dataset==='survey' && adjusted) {
      const floors=group==='original'?[100,97,93,98,95,83,95]:[235,231,221,232,225,198,227];
      ['Calories','Protein','Fat','Carbohydrates','Sodium','Fiber','Saturated Fat'].forEach((k,i)=>
        assert.ok(counts[k]>=floors[i],group+' '+k+' regressed'));
      assert.ok(all>=(group==='original'?74:180));
    }
    console.log(group,dataset,adjusted?'adjusted':'unadjusted',strict+'/'+expected*7,'whole',all,'precision',rounded,JSON.stringify(counts));
  }
}
if(process.env.METHOD_REPORT)writeFileSync(process.env.METHOD_REPORT,
  'Group,Dataset,Moisture applied,FDC ID,Survey code,Food,Moisture percent,Nutrient,USDA,Calculated,Strict pass,Within half reporting unit\n'+rows.map(x=>x.join(',')).join('\n')+'\n');
