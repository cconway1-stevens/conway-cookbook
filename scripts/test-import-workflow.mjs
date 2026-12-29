// QA-only end-to-end test. Run after npm ci, with Playwright, Chromium and pdftotext available.
// PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROME_PATH=/usr/bin/chromium node scripts/test-import-workflow.mjs
// Imports and builds in a temporary clone of the working tree; no live recipe files are modified.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const root = fileURLToPath(new URL('../',import.meta.url)).replace(/\/$/,'');
const work = mkdtempSync(join(tmpdir(),'cookbook-import-e2e-'));
const output = process.env.PRINT_OUTPUT_DIR ? resolve(process.env.PRINT_OUTPUT_DIR) : join(work,'pdfs');
const recipeRoot='src/content/recipes';
const data = JSON.parse(readFileSync(join(root,'src/data/creator-nutrition.json'),'utf8'));
const originals=readdirSync(join(root,recipeRoot),{recursive:true}).filter(f=>f.endsWith('.json')).map(f=>basename(f,'.json'));
assert.ok(originals.length>=38,'existing recipe coverage');
assert.ok(Object.keys(data).length>=7,'creator report coverage');
const fixtures = [
  { id:'qa-import-known', lines:['100 g olive oil','200 g dry enriched pasta'], yield:'4 servings', calories:'≈ 407', numeric:406.5, status:0 },
  { id:'qa-import-confirmed', lines:['100 g olive oil','200 g dry enriched pasta'], yield:'4 servings', calories:'≈ 407', numeric:406.5, status:0, confirmed:true },
  { id:'qa-import-partial', lines:['100 g olive oil','salt to taste'], yield:'4 servings', calories:'221 known*', numeric:221, status:2 },
  { id:'qa-import-unmatched', lines:['unknown test ingredient'], yield:'4 servings', calories:'—', status:2 },
  { id:'qa-import-reviewed', lines:['test unknown oil','2 servings QA product'], yield:'4 servings', calories:'≈ 271', numeric:271, status:0, review:true },
  { id:'qa-import-measured', lines:['test unknown oil','2 servings QA product'], yield:'4–6 servings', calories:'≈ 271', numeric:271, status:0, review:true, measured:true },
  { id:'qa-import-stale', lines:['test unknown oil','2 servings QA product'], yield:'4 servings', calories:'—', status:2, review:true, stale:true },
  { id:'qa-import-yield', lines:['100 g olive oil'], yield:'4–6 servings', calories:'—', status:2 },
];
function command(cmd,args,opts={}) {
 const result=spawnSync(cmd,args,{cwd:work,encoding:'utf8',maxBuffer:64*1024*1024,env:{...process.env,ASTRO_TELEMETRY_DISABLED:'1',XDG_CONFIG_HOME:join(work,'.config'),PAGES_BASE:'/',PAGES_ORIGIN:'http://example.test'},...opts});
 if(result.error) throw result.error;
 return result;
}
let browser, server;
const norm = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}≈*]/gu,'');
const includes = (text,part,context) => assert.ok(norm(text).includes(norm(part)),context+': '+part);
try {
  for(const name of ['src','public','scripts','benchmarks','docs','package.json','package-lock.json','astro.config.mjs','tsconfig.json','recipe-template.json']) {
    cpSync(join(root,name),join(work,name),{recursive:true});
  }
  // Symlink dependencies, not Astro's content cache: concurrent or subsequent
  // production builds must never see temporary QA fixture routes.
  const qaConfig=join(work,'astro.config.mjs'), configText=readFileSync(qaConfig,'utf8');
  assert.ok(configText.includes('defineConfig({'),'expected Astro config shape');
  writeFileSync(qaConfig,configText.replace('defineConfig({',"defineConfig({\n  cacheDir: './.astro-qa-cache',"));
  symlinkSync(join(root,'node_modules'),join(work,'node_modules'),'dir');
  mkdirSync(join(work,'.config'),{recursive:true});
  mkdirSync(output,{recursive:true});
  // Exercise the actual importer CLI entry point with a synthetic structured-data
  // response. Only transport is mocked; no network request or existing recipe change.
  const importer = `
import importlib.util,sys,json
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('import_recipe','scripts/import-recipe.py')
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
fixture=json.loads(sys.argv[1])
meta={'@context':'https://schema.org','@type':'Recipe','name':fixture['id'],'description':'Synthetic QA fixture','recipeIngredient':fixture['lines'],'recipeYield':fixture['yield'],'recipeInstructions':['Mix ingredients.'],'totalTime':'PT10M','publisher':{'name':'QA import fixture'}}
html='<script type="application/ld+json">'+json.dumps(meta)+'</script>'
url='https://example.test/'+fixture['id']
sys.argv=['import-recipe.py','--url',url,'--category','Mains']
with patch.object(mod,'fetch',return_value=(html,url,'example.test')):
    sys.exit(mod.main())
`;
  for(const f of fixtures) {
    const args=['-c',importer,JSON.stringify(f)];
    const first=command('python3',args);
    assert.equal(first.status,0,first.stderr);
    const file=join(recipeRoot,f.id+'.json');
    const imported=JSON.parse(readFileSync(join(work,file),'utf8'));
    assert.deepEqual(imported.ingredients,f.lines);
    assert.equal(imported.servings,f.yield);
    assert.equal(imported.source.url,'https://example.test/'+f.id);
    const duplicate=command('python3',args);
    assert.equal(duplicate.status,1,'duplicate import rejected');
    if(f.review){
      const reviewExport={ingredients:f.lines,servings:f.yield,choices:[{index:0,line:f.lines[0],fdc:171413,quantity:{kind:'measured',state:'edible',grams:100,method:'Test scale',source:'QA kitchen measurement'}}],
        products:{'QA product':{description:'QA branded product',source:'https://example.test/qa-product-label',basisGrams:25,labelServing:'25 g',nutrients:{Calories:100,Fat:10}}},
        result:{nutrients:{Calories:{low:9999}}}};
      if(f.measured){delete reviewExport.servings;reviewExport.batchGrams=400;reviewExport.servingGrams=100;}
      const exportPath=join(work,f.id+'-review-export.json');
      writeFileSync(exportPath,JSON.stringify(reviewExport));
      const attached=command(process.execPath,['scripts/bind-import-review.mjs',file,exportPath,'--save']);
      assert.equal(attached.status,0,attached.stderr);
      assert.equal(JSON.parse(attached.stdout).result,undefined,'cached result never persisted');
      if(f.stale)writeFileSync(join(work,file),JSON.stringify({...imported,source:{...imported.source,url:'https://example.test/changed-source'}}));
    }
    if(f.confirmed){
      const initial=command(process.execPath,['scripts/nutrition-import.mjs',file]);assert.equal(initial.status,0,initial.stderr);
      const r=JSON.parse(initial.stdout);
      const confirmedMatches=r.parts.map(p=>({index:p.index,foodId:String(p.foodId),grams:p.grams,basis:p.basis,source:p.source}));
      const exportPath=join(work,f.id+'-review-export.json');
      writeFileSync(exportPath,JSON.stringify({ingredients:f.lines,servings:f.yield,confirmedMatches,result:{nutrients:{Calories:{low:9999}}}}));
      const attached=command(process.execPath,['scripts/bind-import-review.mjs',file,exportPath,'--save']);
      assert.equal(attached.status,0,attached.stderr);assert.equal(JSON.parse(attached.stdout).result,undefined);
    }
    const calculation=command(process.execPath,['scripts/nutrition-import.mjs',file]);
    assert.equal(calculation.status,f.status===0?0:2,calculation.stderr);
    const result=JSON.parse(calculation.stdout);
    if((f.review&&!f.stale)||f.confirmed)assert.equal(result.manifestReviewed,true,'review controls honored by CLI');
    if(f.stale)assert.match(result.reason,/stale or mismatched/);
    if(f.numeric!==undefined) assert.ok(Math.abs(result.nutrients.Calories.low-f.numeric)<1e-7,f.id+' CLI calories');
    if(f.id==='qa-import-partial')assert.equal(result.nutrients.Calories.status,'partial');
    if(f.id==='qa-import-unmatched')assert.equal(result.omissions[0].line,'unknown test ingredient');
    if(f.id==='qa-import-yield')assert.equal(result.status,'unreviewed');
  }
  const build=command(process.platform==='win32'?'npm.cmd':'npm',['run','build']);
  assert.equal(build.status,0,build.stdout+'\n'+build.stderr);
  const dist=join(work,'dist');
  // Always exercise the built route (including CI systems without Chromium).
  const plain = html => html.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
  const ids=[...originals,...fixtures.map(f=>f.id)];
  for(const id of ids){
    const html=readFileSync(join(dist,'recipes',id,'index.html'),'utf8');
    const label=html.match(/<section\b[^>]*class="nutrition-label"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(label,id+' static nutrition');
    const calorieText=plain(label.match(/<p\b[^>]*class="nutrition-calories"[^>]*>[\s\S]*?<\/p>/)?.[0]??'');
    const rows=[...label.matchAll(/<tr\b[^>]*>\s*<th scope="row"[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map(m=>({name:plain(m[1]),value:plain(m[2]),dv:plain(m[3])}));
    assert.equal(rows.length,14,id+' static label rows');
    for(const row of rows)if(/—|known\*|counted|at least/i.test(row.value))assert.equal(row.dv,'',id+' incomplete DV');
    const creator=data[id], f=fixtures.find(f=>f.id===id);
    if(creator){
      const macro=creator.portions[0];
      assert.equal(calorieText,'Calories '+macro.calories,id);
      for(const [name,key] of [['Protein','protein'],['Total Fat','fat'],['Total Carbohydrate','carbs']])assert.equal(rows.find(r=>r.name===name).value,macro[key]+' g',id+' '+name);
      assert.ok(html.includes(creator.source.url.replace(/&/g,'&amp;')),id+' source');
      for(const portion of creator.portions.slice(1))assert.ok(plain(html).includes(portion.calories+' calories'),id+' alternate');
    }
    if(f){
      assert.ok(calorieText.includes(f.calories),id+' imported label');
      assert.ok(html.includes('https://example.test/'+(f.stale?'changed-source':id)),id+' source');
      if(f.review&&!f.stale){assert.ok(html.includes('qa-product-label'),id+' exact product source');assert.ok(plain(html).includes('QA kitchen measurement'),id+' quantity evidence');}
      if(f.stale)assert.ok(plain(html).includes('stale or mismatched recipe ingredients'),id+' stale review explanation');
      if(f.numeric!==undefined)assert.ok(plain(label).includes('1 of 4 servings'),id+' fixed yield');
      if(f.id==='qa-import-partial'||f.id==='qa-import-unmatched')assert.ok(plain(html).includes(f.lines.at(-1)),id+' unknown ingredient');
      if(f.measured)assert.ok(plain(label).includes('Prepared serving weight: 100 g (caller-supplied measurement).'),id+' measured serving disclosure');
      if(f.id==='qa-import-yield')assert.ok(plain(html).includes('Confirm a positive serving count'),id+' unknown yield');
    }
    assert.ok(html.includes('print-nutrition-evidence'),id+' print provenance');
  }
  console.log('PASS '+ids.length+' built static nutrition routes ('+originals.length+' existing, '+fixtures.length+' synthetic imports).');
  if(process.env.STATIC_ONLY!=='1') {

  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
  server=http.createServer((req,res)=>{
    try {
      let p=resolve(dist,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
      if(p!==dist&&!p.startsWith(dist+sep))throw Error('outside');
      if(statSync(p).isDirectory())p=join(p,'index.html');
      res.writeHead(200,{'content-type':mime[extname(p)]??'application/octet-stream'});res.end(readFileSync(p));
    }catch{res.writeHead(404);res.end('Not found');}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),...(process.env.PRINT_NO_SANDBOX==='1'?{args:['--no-sandbox']}: {})});
  let checked=0;
  const browserIds = process.env.BROWSER_RECIPE_IDS ? process.env.BROWSER_RECIPE_IDS.split(',') : ids;
  assert.ok(browserIds.every(id=>ids.includes(id)), 'Unknown browser test route');
  for(const id of browserIds) {
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    try {
      await page.addInitScript(()=>{
        localStorage.setItem('conway-voice',JSON.stringify({auto:false}));
        Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:undefined});
        Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:undefined});
        window.print=()=>window.__printed=true;
      });
      const route='http://127.0.0.1:'+server.address().port+'/recipes/'+id+'/';
      const response=await page.goto(route,{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200,id);
      await page.locator('#tab-nutrition').click();
      const label=page.locator('.nutrition-label');
      await label.waitFor({state:'visible'});
      const calories=(await label.locator('.nutrition-calories').innerText()).replace(/^Calories\s*/,'').replace(/Not available/g,'').trim();
      const rows=await label.locator('tbody tr').evaluateAll(tr=>tr.map(t=>({name:t.querySelector('th').innerText,value:t.querySelector('td').innerText,dv:t.querySelectorAll('td')[1].innerText})));
      assert.equal(rows.length,14,id+' full label');
      for(const row of rows) if(/—|known\*|counted|at least/i.test(row.value))assert.equal(row.dv.trim(),'',id+' incomplete daily value');
      const creator=data[id], f=fixtures.find(f=>f.id===id);
      if(creator){
        const macro=creator.portions[0];
        assert.equal(calories,String(macro.calories),id+' exact calories');
        for(const [name,key] of [['Protein','protein'],['Total Fat','fat'],['Total Carbohydrate','carbs']])assert.equal(rows.find(r=>r.name===name).value,macro[key]+' g',id+' exact '+name);
        assert.ok(await page.locator('.recipe-heading .credit a').getAttribute('href').then(x=>x===creator.source.url),id+' source credit');
      }
      if(f){
        assert.equal(calories,f.calories,id+' imported label calories');
        if(f.id==='qa-import-known'||f.id==='qa-import-partial'||f.id==='qa-import-reviewed')assert.ok(await page.locator('#nutrition a[href*="food-details/171413/"]').count(),id+' source');
        if(f.id==='qa-import-reviewed')assert.ok(await page.locator('#nutrition a[href*="qa-product-label"]').count(),id+' product source');
        if(f.stale)includes(await page.locator('.nutrition-guide').innerText(),'stale or mismatched recipe ingredients',id+' stale review');
        if(f.id==='qa-import-partial'||f.id==='qa-import-unmatched') {
          const details=page.locator('#nutrition details').filter({hasText:'Ingredient estimate sources and missing amounts'});
          await details.locator('summary').click();
          includes(await details.innerText(),f.lines.at(-1),id+' unknown ingredient');
        }
        if(f.id==='qa-import-yield')includes(await page.locator('.nutrition-guide').innerText(),'Confirm a positive serving count',id+' unresolved yield');
      }
      await page.locator('.recipe-more summary').click();
      await page.locator('.print-button').click();
      const dialog=page.locator('[data-print-dialog][open]');
      await dialog.locator('input[name=nutrition]').check();
      await dialog.locator('button[value=print]').click();
      await page.waitForFunction(()=>window.__printed===true);
      await page.evaluate(()=>document.fonts.ready);
      const pdfPath=join(output,id+'.pdf');
      await page.pdf({path:pdfPath,format:'Letter',preferCSSPageSize:true,printBackground:true,tagged:true});
      const pdf=execFileSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'});
      const info=execFileSync('pdfinfo',[pdfPath],{encoding:'utf8'});
      assert.match(info,/Tagged:\s+yes/,id+' tagged PDF');
      assert.match(info,/Page size:\s+612 x 792 pts/,id+' US Letter PDF');
      includes(pdf,'Nutrition Facts',id+' PDF');
      includes(pdf,'Recipe yield',id+' PDF');
      if(calories!=='—')includes(pdf,calories,id+' PDF calories');
      else includes(pdf,'estimate is unavailable',id+' PDF unknown values');
      if(creator){
        includes(pdf,'Creator-reported amount',id+' PDF creator');
        includes(pdf,'Adam Wolfe',id+' PDF author');
        for(const [name,key] of [['Protein','protein'],['Total Fat','fat'],['Total Carbohydrate','carbs']]){
          // pdftotext layout preserves row ordering; value itself is checked against DOM above.
          includes(pdf,creator.portions[0][key]+' g',id+' PDF '+name);
        }
        for(const portion of creator.portions.slice(1))includes(pdf,portion.calories+' calories',id+' PDF alternate portion');
      }
      if(f?.id==='qa-import-known'||f?.id==='qa-import-partial'||f?.id==='qa-import-reviewed')includes(pdf,'USDA FDC 171413',id+' PDF source');
      if(f?.id==='qa-import-reviewed'){includes(pdf,'QA branded product',id+' PDF product source');includes(pdf,'QA kitchen measurement',id+' PDF quantity evidence');includes(pdf,'https://example.test/qa-product-label',id+' PDF exact product source URL');}
      if(f?.stale)includes(pdf,'stale or mismatched recipe ingredients',id+' PDF stale review');
      if(f?.measured)includes(pdf,'Prepared serving weight: 100 g (caller-supplied measurement)',id+' PDF measured serving weight');
      if(f?.id==='qa-import-partial'||f?.id==='qa-import-unmatched')includes(pdf,f.lines.at(-1),id+' PDF unknown ingredient');
      if(f?.id==='qa-import-yield')includes(pdf,'Confirm a positive serving count',id+' PDF unknown yield');
      // Exercise accessible large print and nutrition opt-out on the same two
      // fixture routes, in a fresh document after the first print is complete.
      if(f && (id==='qa-import-known'||id==='qa-import-partial')){
        const include=id==='qa-import-known',mode=include?'large':'standard';
        await page.reload({waitUntil:'domcontentloaded'});
        await page.locator('.recipe-more summary').click();
        await page.locator('.print-button').click();
        const extraDialog=page.locator('[data-print-dialog][open]');
        await extraDialog.locator('select[name=format]').selectOption(mode);
        if(include)await extraDialog.locator('input[name=nutrition]').check();
        else await extraDialog.locator('input[name=nutrition]').uncheck();
        await extraDialog.locator('button[value=print]').click();
        await page.waitForFunction(()=>window.__printed===true);
        await page.evaluate(()=>document.fonts.ready);
        const extraPath=join(output,id+'-'+mode+(include?'':'-no-nutrition')+'.pdf');
        await page.pdf({path:extraPath,format:'Letter',preferCSSPageSize:true,printBackground:true,tagged:true});
        const extraPdf=execFileSync('pdftotext',[extraPath,'-'],{encoding:'utf8'});
        assert.equal(norm(extraPdf).includes(norm('Nutrition Facts')),include,id+' print option');
        if(include){includes(extraPdf,'≈ 407',id+' large print calories');includes(extraPdf,'USDA FDC 171413',id+' large print source');}
        console.log('PASS',id,mode,include?'nutrition':'no nutrition');
      }
      checked++;console.log('PASS',id);
    } finally {await page.close();}
  }
  console.log('Validated '+checked+' Chromium recipe routes and PDF exports ('+browserIds.filter(id=>originals.includes(id)).length+' existing, '+browserIds.filter(id=>!originals.includes(id)).length+' synthetic imports).');
  if(process.env.PRINT_OUTPUT_DIR)console.log('PDFs saved to '+output);
  }
} finally {
 await browser?.close();
 if(server)await new Promise(r=>server.close(r));
 if(process.env.KEEP_IMPORT_WORK==='1')console.log('Temporary QA work tree: '+work);
 else rmSync(work,{recursive:true,force:true});
}
