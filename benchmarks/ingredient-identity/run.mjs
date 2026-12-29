import fs from 'node:fs';import path from 'node:path';import {gunzipSync} from 'node:zlib';
import va from '../recipes/fixtures/va-100-reference.json' with {type:'json'};
import n5 from '../nutrition5k/fixtures/predeclared.json' with {type:'json'};
import n5held from '../nutrition5k-holdout2/fixtures/predeclared.json' with {type:'json'};
import {importNutrition as baseline} from './baseline-import.mjs';
import {importNutrition as current} from '../../src/lib/import-nutrition.mjs';
const mapped=JSON.parse(gunzipSync(Buffer.from(fs.readFileSync(new URL('../nutrition5k/fixtures/mapping-frozen.json.gz.b64',import.meta.url),'utf8'),'base64')));
const heldMapped=JSON.parse(gunzipSync(Buffer.from(fs.readFileSync(new URL('../nutrition5k-holdout2/fixtures/mapping-frozen.json.gz.b64',import.meta.url),'utf8'),'base64')));
const recipeDir=new URL('../../src/content/recipes/',import.meta.url);
const cookbook=fs.readdirSync(recipeDir,{recursive:true}).filter(f=>f.endsWith('.json')).map(f=>{
 const r=JSON.parse(fs.readFileSync(new URL(f,recipeDir)));return{id:path.basename(f,'.json'),lines:r.ingredients.flatMap(g=>typeof g==='string'?[g]:g.items),yieldText:String(r.servings??'')};
});
const fromWeighed=rows=>rows.map(x=>({lines:x.items.filter(i=>i.grams>0).map(i=>`${i.grams} g ${i.name??''}`),yieldText:'1',id:x.id}));
const cohorts={va:va.recipes.map(x=>({lines:x.ingredients_rough,yieldText:x.yield,id:x.id})),nutrition5k:fromWeighed(n5),nutrition5kUnseen:fromWeighed(n5held),cookbook};
const report={};
for(const [name,items] of Object.entries(cohorts)){
 const rows=items.map(i=>({id:i.id,lines:i.lines,before:baseline(i),after:current(i)}));
 const count=(mode)=>({lines:items.reduce((n,x)=>n+x.lines.length,0),applied:rows.reduce((n,x)=>n+new Set((x[mode].parts??[]).map(p=>p.index)).size,0),fullyApplied:rows.filter(x=>new Set((x[mode].parts??[]).map(p=>p.index)).size===x.lines.length&&!x[mode].omissions?.length).length,unreviewedRecipes:rows.filter(x=>x[mode].status==='unreviewed').length});
 const identity=rows.flatMap(x=>x.after.identityReview??[]);const agreements=[];
 if(name==='nutrition5k'||name==='nutrition5kUnseen')for(const x of rows)for(const p of x.after.parts??[]){const expected=(name==='nutrition5k'?mapped:heldMapped).recipes[x.id].items[p.index];if(expected?.components?.length)agreements.push({id:x.id,line:p.line,actual:p.foodId,manual:String(expected.components[0].fdc),agree:p.foodId===String(expected.components[0].fdc),tier:expected.tier});}
 report[name]={before:count('before'),after:{...count('after'),recognized:identity.filter(x=>x.identityId).length,conditional:identity.filter(x=>x.identityStatus==='conditional').length,suggestions:identity.filter(x=>!x.applied&&x.candidates.length).length,statusCounts:Object.fromEntries([...new Set(identity.map(x=>x.identityStatus))].map(s=>[s,identity.filter(x=>x.identityStatus===s).length]))},agreement:{total:agreements.length,same:agreements.filter(x=>x.agree).length,differences:agreements.filter(x=>!x.agree)},rows};
 console.log(name,report[name].before,report[name].after,report[name].agreement);
}
if(process.env.IDENTITY_REPORT) fs.writeFileSync(process.env.IDENTITY_REPORT,JSON.stringify(report,null,2));
