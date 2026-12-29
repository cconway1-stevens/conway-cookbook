// Run after Astro build. QA-only; use Playwright with Chromium via env.
import assert from 'node:assert/strict';
import {mkdir,readFile,stat} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import http from 'node:http';
const dist=resolve('dist'),out=process.env.NUTRITION_SCREENSHOTS;
if(out)await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{try{let p=resolve(dist,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==dist&&!p.startsWith(dist+sep))throw Error('outside');if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.writeHead(200,{'content-type':mime[extname(p)]??'application/octet-stream'});res.end(await readFile(p));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
const origin='http://127.0.0.1:'+server.address().port;
try{
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
 browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),...(process.env.PRINT_NO_SANDBOX==='1'?{args:['--no-sandbox']}: {})});
 for(const width of [320,390,430,768,1280]){
  const mobile=width<500,page=await browser.newPage({viewport:{width,height:900},hasTouch:mobile,deviceScaleFactor:1});
  try{
   await page.addInitScript(()=>{localStorage.setItem('conway-voice',JSON.stringify({auto:false}));Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:undefined});});
   await page.goto(origin+'/recipes/marry-me-chicken-pasta/',{waitUntil:'domcontentloaded'});await page.locator('#tab-nutrition').click();await page.evaluate(()=>document.fonts.ready);
   const method=page.locator('#nutrition-calculation'),label=page.locator('.nutrition-label');
   assert.equal(await method.getAttribute('open'),null);assert.match(await label.locator('.nutrition-calories').innerText(),/510/);
   assert.match(await page.locator('.calorie-breakdown').innerText(),/Independent ingredient estimate/);
   assert.match(await page.locator('.calorie-breakdown').innerText(),/known subtotal|estimated total/);
   const bounds=await page.evaluate(()=>{const get=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {left:r.left,right:r.right,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth};};return{pageWidth:document.documentElement.clientWidth,pageScroll:document.documentElement.scrollWidth,boxes:['.nutrition-label','.nutrition-intro','.nutrition-table'].map(get)}});
   for(const box of bounds.boxes){assert.ok(box.left>=-1&&box.right<=bounds.pageWidth+1,width+' viewport');assert.ok(box.scrollWidth<=box.clientWidth+2,width+' no internal overflow');}
   assert.ok(bounds.pageScroll<=bounds.pageWidth+2,width+' no document overflow');
   if(out)await page.screenshot({path:resolve(out,'nutrition-'+width+'.png')});
   const jump=page.locator('[data-open-calculation]');
   if(mobile)await jump.tap();else{await jump.focus();await jump.press('Enter');}
   assert.notEqual(await method.getAttribute('open'),null);assert.ok(await method.locator('.calculation-body').isVisible());assert.match(await method.innerText(),/Creator-reported values/);
   const formula=method.locator('.ingredient-formula').first();await formula.locator('summary').focus();await formula.locator('summary').press('Space');assert.notEqual(await formula.getAttribute('open'),null);assert.match(await formula.innerText(),/÷/);
   const rect=await formula.boundingBox();assert.ok(rect.x>=-1&&rect.x+rect.width<=width+1,width+' formula viewport');
   if(out){await formula.locator('summary').scrollIntoViewIfNeeded();await page.screenshot({path:resolve(out,'formula-'+width+'.png')});await method.locator(':scope > summary').scrollIntoViewIfNeeded();await page.screenshot({path:resolve(out,'calculation-'+width+'.png')});}
   console.log('PASS '+width+'px '+(mobile?'touch':'keyboard')+' disclosures');
  }finally{await page.close();}
 }
 const page=await browser.newPage();
 await page.addInitScript(()=>{localStorage.setItem('conway-voice',JSON.stringify({auto:false}));Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:undefined});});
 try{for(const route of ['apple-crumble-pie','buttermilk-pancakes','classic-daiquiri','shrimp-sausage-jambalaya']){
  await page.goto(origin+'/recipes/'+route+'/',{waitUntil:'domcontentloaded'});await page.locator('#tab-nutrition').click();const b=page.locator('.calorie-breakdown');await b.waitFor({state:'visible'});assert.match(await b.innerText(),/estimated total|known subtotal|breakdown unavailable/);
  if(await b.locator('details').count()){await b.locator('details>summary').click();const names=await b.locator('tbody th').allTextContents();assert.equal(names.length,new Set(names).size,route+' grouped sources');}
  console.log('PASS calorie sources '+route);
 }}finally{await page.close();}
}finally{await browser?.close();await new Promise(r=>server.close(r));}
