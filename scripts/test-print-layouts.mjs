// Run after npm run build. Optional QA-only Playwright; no browser library ships with the site.
// PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROME_PATH=/path/to/chrome node scripts/test-print-layouts.mjs
import { mkdir, mkdtemp, readFile, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../dist/',import.meta.url)).replace(/[\\/]$/,'');
const recipesRoot = fileURLToPath(new URL('../src/content/recipes/',import.meta.url));
const output = process.env.PRINT_OUTPUT_DIR ? resolve(process.env.PRINT_OUTPUT_DIR) : await mkdtemp(resolve(tmpdir(),'cookbook-print-audit-'));
await mkdir(output,{recursive:true});
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
  try {
    let path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(path!==root&&!path.startsWith(root+sep))throw Error('outside');
    if((await stat(path)).isDirectory())path=resolve(path,'index.html');
    const content=await readFile(path);res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'});res.end(content);
  } catch {res.writeHead(404);res.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({
  headless:true,
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),
  ...(process.env.PRINT_NO_SANDBOX==='1'?{args:['--no-sandbox']}:{}),
});
const menu={title:'Family Supper',note:'Gather round the table',paper:'garden',blurbs:true,items:['creamy-tomato-soup','chicken-shawarma-bowls','shrimp-sausage-jambalaya','roasted-street-corn-chicken-pasta','apple-crumble-pie'].map(id=>({id}))};
let saved=0;
async function open(route,viewport={width:1280,height:900}){
  const page=await browser.newPage({viewport});
  await page.addInitScript(menu=>{
    localStorage.setItem('conway-voice',JSON.stringify({auto:false}));
    localStorage.setItem('conway-menu',JSON.stringify(menu));
    // This is an isolated print test, not a physical microphone test.
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],cancel(){},addEventListener(){}}});
    Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:undefined});
    Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:undefined});
    window.print=()=>window.__printed=true;
  },menu);
  await page.goto(origin+'/'+route,{waitUntil:'domcontentloaded'});
  return page;
}
async function save(page,name,{native=false}={}){
  if(!native)await page.waitForFunction(()=>window.__printed===true);
  await page.evaluate(()=>document.fonts.ready);
  const pdf=await page.pdf({path:resolve(output,name+'.pdf'),format:'Letter',preferCSSPageSize:true,tagged:true,outline:true,printBackground:true});
  assert.ok(pdf.length>1000,name+' PDF');
  saved++; console.log('PASS',name);
}
async function options(page,mode='standard',extras=[]){
  const dialog=page.locator('[data-print-dialog][open]');await dialog.waitFor();
  await dialog.locator('select[name=format]').selectOption(mode);
  for(const name of extras)if(await dialog.locator('[name='+name+']').count())await dialog.locator('[name='+name+']').check();
  await dialog.locator('button[value=print]').click();
}
async function recipe(id,mode='standard',extras=[]){
  const page=await open('recipes/'+id+'/');
  try {
    await page.locator('.recipe-more summary').click();await page.locator('.print-button').click();
    await options(page,mode,extras);await save(page,id+'-'+mode+(extras.length?'-extras':''));
  } finally {await page.close();}
}
async function menuPrint(kind,mode='standard',grocery=false,decorative=false){
  const page=await open('menu/');
  try {
    if(kind==='menu'){await page.locator('#tab-style').click();await page.locator('#print-menu').click();}
    else {
      await page.locator('#tab-shop').click();if(grocery)await page.locator('[data-shop-view=grocery]').click();
      await page.waitForFunction(()=>!document.querySelector('#print-shop').disabled);
      await page.locator('#shop input[type=checkbox]').first().check();
      // Save expected live ingredients so text coverage can be independently verified.
      const rows=await page.locator('#shop li label > span').evaluateAll(nodes=>nodes.map(node=>{
        const fields=[...node.querySelectorAll('.g-name,.g-amount,.g-uses')];
        return (fields.length?fields:[node]).map(field=>(field.textContent??'').trim()).filter(Boolean);
      }));
      const {writeFile}=await import('node:fs/promises');
      await writeFile(resolve(output,kind+(grocery?'-grocery':'')+'-'+mode+'-expected.json'),JSON.stringify(rows,null,2));
      await page.locator('#print-shop').click();
    }
    await options(page,mode,decorative?['decorative']:[]);
    await save(page,kind+(grocery?'-grocery':'')+'-'+mode+(decorative?'-decorative':''));
  } finally {await page.close();}
}
async function published(id,mode='standard'){
  const page=await open('menus/'+id+'/');
  try {await page.locator('[data-print-menu]').click();await options(page,mode);await save(page,'published-'+id+'-'+mode);}
  finally {await page.close();}
}
async function nativeRecipe(){
  const page=await open('recipes/sausage-balls/');
  try {await page.locator('[data-cook]').waitFor();await save(page,'native-sausage-balls-standard',{native:true});}
  finally {await page.close();}
}
async function mobileDialog(){
  const page=await open('recipes/sausage-balls/',{width:320,height:844});
  try {
    for(const width of [320,390,430]){
      await page.setViewportSize({width,height:844});
      await page.locator('.recipe-more summary').click();await page.locator('.print-button').click();
      const dialog=page.locator('[data-print-dialog][open]');await dialog.waitFor();
      const bounds=await dialog.boundingBox(), select=await dialog.locator('select').boundingBox();
      assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1,'Print dialog fits '+width+'px');
      assert.ok(select.height>=44,'Accessible format selector height');
      if(width===390)await page.screenshot({path:resolve(output,'print-dialog-390.png')});
      await dialog.locator('button[value=cancel]').click();
      await page.locator('.recipe-more summary').click();
    }
    console.log('PASS mobile print dialog 320/390/430');
  } finally {await page.close();}
}
async function batch(ids,fn){
  const queue=[...ids],concurrency=Math.max(1,Math.min(3,Number(process.env.PRINT_CONCURRENCY)||2));
  const failures=[];
  await Promise.all(Array.from({length:concurrency},async()=>{while(queue.length){const id=queue.shift();try{await fn(id)}catch(e){failures.push(id+': '+e.message)}}}));
  assert.deepEqual(failures,[],'All recipe print routes');
}
try {
  if(process.argv.includes('--shopping-only')) {
    for(const mode of ['standard','large']) {await menuPrint('shop',mode);await menuPrint('shop',mode,true);}
  } else {
  const files=(await readdir(recipesRoot,{recursive:true})).filter(file=>/\.(json|md)$/i.test(file));
  const ids=[...new Set(files.map(file=>basename(file).replace(/\.(json|md)$/i,'')))].sort();
  for(const mode of ['standard','large']){
    await batch(ids,id=>recipe(id,mode));
    await menuPrint('menu',mode);await menuPrint('shop',mode);await menuPrint('shop',mode,true);
    for(const file of (await readdir(fileURLToPath(new URL('../src/content/menus/',import.meta.url)))).filter(f=>f.endsWith('.json')))await published(file.replace(/\.json$/,''),mode);
  }
  await recipe('apple-crumble-pie','standard',['photo','notes','nutrition','tips']);
  await recipe('shrimp-sausage-jambalaya','standard',['photo','nutrition']);
  await recipe('apple-crumble-pie','large',['photo','notes','nutrition']);
  await menuPrint('menu','standard',false,true);
  await nativeRecipe();await mobileDialog();
  console.log('PASS',ids.length,'recipes × 2 formats; generated',saved,'PDFs in',output);
  }
} finally {await browser.close();server.close();}
