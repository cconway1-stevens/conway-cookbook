import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const repo=process.argv[2];if(!repo)throw new Error('Usage: node run.mjs /path/to/cookbook');
const {calculateUSDA}=await import(pathToFileURL(path.resolve(repo,'src/lib/nutrition-usda.mjs')));
const plain=path.join(here,'fixture.json');
const f=JSON.parse(fs.existsSync(plain)?fs.readFileSync(plain,'utf8'):gunzipSync(Buffer.from(fs.readFileSync(plain+'.gz.b64','utf8'),'base64')).toString('utf8'));
// 5% strict relative; practical near-zero floor, declared before computation.
const floors={'Calories':5,'Protein':.5,'Carbohydrates':.5,'Sugar':.5,'Fiber':.5,'Total Fat':.5,'Saturated Fat':.25,'Cholesterol':5,'Vitamin D':.1,'Calcium':5,'Iron':.1,'Potassium':5,'Sodium':5};
const rows=[];
for (const item of f.fixtures){
 const result=calculateUSDA(item.id,item.review.items.map(i=>i.line),item.yield,{[item.id]:item.review},f.data);
 if(!result)throw new Error('Engine rejected '+item.id);
 for(const [metric,ref] of Object.entries(item.reference)){
   const val=result.nutrients[metric],delta=Number.isFinite(val)?val-ref:null;
   rows.push({id:item.id,description:item.description,category:item.category,metric,reference:ref,actual:val,delta,relative:ref>0&&delta!==null?100*delta/ref:null,strict:delta!==null&&Math.abs(delta)<=Math.abs(ref)*.05+1e-9,practical:delta!==null&&Math.abs(delta)<=Math.max(floors[metric],Math.abs(ref)*.05)+1e-9});
 }
}
const summary=Object.fromEntries(Object.keys(f.data.units).map(m=>{const a=rows.filter(r=>r.metric===m);return [m,{n:a.length,strict:a.filter(r=>r.strict).length,practical:a.filter(r=>r.practical).length,missing:a.filter(r=>r.actual===null).length}];}));
const report={disclaimer:'Same-source assembly validation using USDA FNDDS 2021–2023 ingredient nutrient table and published final food totals; not independent nutrient prediction, not laboratory validation.',threshold:{relativePercent:5,practicalAbsoluteFloors:floors},summary,counts:{strict:rows.filter(r=>r.strict).length,practical:rows.filter(r=>r.practical).length,total:rows.length,foods:f.fixtures.length},rows};
fs.writeFileSync(path.join(here,'report.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(path.join(here,'report.csv'),['id,description,category,metric,reference,actual,delta,relative,strict,practical',...rows.map(r=>Object.values(r).map(v=>JSON.stringify(v??'')).join(','))].join('\n')+'\n');console.log(report.counts,summary,rows.filter(r=>!r.practical).slice(0,15));
