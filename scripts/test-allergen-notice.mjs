// QA-only browser test, run after npm run build. Optional Playwright/Chrome.
// PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROME_PATH=/path/to/chrome PRINT_NO_SANDBOX=1 node scripts/test-allergen-notice.mjs
import { mkdir, mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import audit from '../src/data/allergen-audit.json' with {type:'json'};
import {allergenName} from '../src/lib/allergens.mjs';
const root=fileURLToPath(new URL('../dist/',import.meta.url)).replace(/[\\/]$/,'');
const output=process.env.ALLERGY_OUTPUT_DIR || await mkdtemp(resolve(tmpdir(),'cookbook-allergen-test-'));
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
  try{
    let path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(path!==root&&!path.startsWith(root+sep))throw Error('outside');
    if((await stat(path)).isDirectory())path=resolve(path,'index.html');
    const bytes=await readFile(path);res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'});res.end(bytes);
  }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),...(process.env.PRINT_NO_SANDBOX==='1'?{args:['--no-sandbox']}: {})});
const page=await browser.newPage({viewport:{width:390,height:844}});
await page.addInitScript(()=>{
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],cancel(){},addEventListener(){}}});
  Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:undefined});
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:undefined});
});
const normalize=s=>s.replace(/\s+/g,' ').trim();
const words=s=>normalize(s).replace(/\s+/g,'').toLowerCase();
const url='http://127.0.0.1:'+server.address().port;
const ids=process.env.ALLERGY_RECIPE ? [process.env.ALLERGY_RECIPE] : Object.keys(audit);
const representative=['shrimp-sausage-jambalaya','apple-crumble-pie','classic-daiquiri','marry-me-chicken-pasta'];
let screenChecks=0,pdfChecks=0;
try{
  for(const id of ids){
    const response=await page.goto(url+'/recipes/'+id+'/',{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200,id);
    const alert=page.locator('#recipe .allergy-notice.compact');
    await alert.waitFor();
    const summary=alert.locator('summary');
    const collapsed=alert.locator('details');
    const evidence=alert.locator('.allergy-evidence');
    assert.equal(await collapsed.getAttribute('open'),null,id);
    assert.equal(await evidence.isVisible(),false,id);
    const summaryText=normalize(await alert.locator('.allergy-summary').innerText());
    for(const key of [...Object.keys(audit[id].present),...audit[id].possible])assert.ok(summaryText.includes(allergenName(key)),id+' visible '+key);
    assert.match(await alert.locator('.allergy-caveat').innerText(),/Cross-contact is unknown; other allergens are possible/);
    assert.equal(await alert.locator('.allergy-print-evidence').isVisible(),false,id);
    assert.equal(await alert.locator('.measure-row').count(),0,id+' no ingredient converter in evidence');
    for(const width of [320,390,430,1280]){
      await page.setViewportSize({width,height:844});
      const bounds=await alert.boundingBox(), tap=await summary.boundingBox();
      assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1,id+' alert overflow '+width);
      assert.ok(tap.x>=0&&tap.x+tap.width<=width+1&&tap.height>=43.99,id+' control geometry '+width);
      const geometry=await page.locator('.ingredients-heading').evaluate(el=>{
        const h=el.querySelector('h2'),s=el.querySelector('summary');
        const r=document.createRange();r.selectNodeContents(h);
        const title=[...r.getClientRects()].map(b=>({left:b.left,right:b.right,top:b.top,bottom:b.bottom}));
        const b=s.getBoundingClientRect();
        return {title,button:{left:b.left,right:b.right,top:b.top,bottom:b.bottom},scroll:el.scrollWidth,width:el.clientWidth};
      });
      assert.ok(geometry.title.length<=1,id+' heading wraps at '+width);
      for(const box of geometry.title)assert.ok(box.right<=geometry.button.left+1||box.bottom<=geometry.button.top||box.top>=geometry.button.bottom,id+' title/control overlap '+width);
      assert.ok(geometry.scroll<=geometry.width+1,id+' horizontal clipping '+width);
      if(representative.includes(id)&&[320,390].includes(width)){await alert.scrollIntoViewIfNeeded();await page.locator('.ingredients-heading').screenshot({path:resolve(output,id+'-collapsed-'+width+'.png')});}
      screenChecks++;
    }
    await page.setViewportSize({width:390,height:844});
    await summary.focus();await page.keyboard.press('Enter');
    assert.equal(await collapsed.getAttribute('open'),'');
    assert.ok(await evidence.isVisible(),id+' opens via keyboard');
    const detail=normalize(await evidence.innerText());
    for(const note of audit[id].check)assert.ok(detail.includes(normalize(note)),id+' evidence '+note);
    for(const [key,foods] of Object.entries(audit[id].present))assert.ok(detail.includes(allergenName(key)+' ('+foods+')'),id+' contains evidence '+key);
    if(representative.includes(id))await page.locator('.ingredients-heading').screenshot({path:resolve(output,id+'-expanded.png')});
    await summary.focus();await page.keyboard.press('Space');
    assert.equal(await collapsed.getAttribute('open'),null,id+' closes via keyboard');
    await page.locator('#tab-nutrition').click();
    const nut=page.locator('#nutrition .allergy-notice');
    await nut.waitFor({state:'visible',timeout:5000});
    assert.ok(await nut.locator('.allergy-summary').isVisible());
    await nut.locator('summary').click();
    assert.ok(await nut.locator('.allergy-evidence').isVisible(),id+' nutrition disclosure');
    await nut.locator('summary').click();
    await page.locator('#tab-recipe').click();
    await alert.waitFor({state:'visible'});
    if(representative.includes(id))for(const mode of ['standard','large'])for(const expanded of [false,true]){
      await page.evaluate(([mode,expanded])=>{
        sessionStorage.setItem('conway-print-format',mode);
        document.querySelector('#recipe .allergy-disclosure').open=expanded;
      },[mode,expanded]);
      await page.evaluate(()=>document.fonts.ready);
      const name=resolve(output,id+'-'+mode+(expanded?'-expanded':'-collapsed')+'.pdf');
      await page.pdf({path:name,format:'Letter',preferCSSPageSize:true,tagged:true,outline:true,printBackground:true});
      const text=words(execFileSync('pdftotext',['-layout',name,'-'],{encoding:'utf8'}));
      assert.ok(text.includes(words('Cross-contact is unknown; other allergens are possible')),id+' PDF caveat');
      assert.ok(text.includes(words('Check exact packages, substitutions and preparation')),id+' PDF label methodology');
      for(const [key,foods] of Object.entries(audit[id].present))assert.ok(text.includes(words(allergenName(key)+' ('+foods+')')),id+' PDF evidence '+key);
      for(const note of audit[id].check)assert.ok(text.includes(words(note)),id+' PDF check '+note);
      for(const key of audit[id].possible)assert.ok(text.includes(words(allergenName(key))),id+' PDF possible '+key);
      assert.equal(await collapsed.getAttribute('open'),expanded?'':null,id+' print preserved disclosure');
      assert.match(execFileSync('pdfinfo',[name],{encoding:'utf8'}),/Tagged:\s+yes/i);
      pdfChecks++;
    }
    console.log('PASS',id);
  }
  console.log('PASS',ids.length,'recipes,',screenChecks,'viewport checks,',pdfChecks,'tagged PDFs. Artifacts:',output);
} finally {await browser.close();server.close();}
