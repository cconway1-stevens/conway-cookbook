// Actual production-build mobile UI using Chromium CDP. Speech is mocked: no physical microphone.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, extname, sep } from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const root = resolve('dist');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const server = http.createServer(async (req,res) => {
  try {
    let path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(path!==root&&!path.startsWith(root+sep)) throw Error('outside');
    if((await stat(path)).isDirectory()) path=join(path,'index.html');
    res.writeHead(200,{'content-type':types[extname(path)]??'application/octet-stream'});
    res.end(await readFile(path));
  } catch {res.writeHead(404);res.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const profile=await mkdtemp(join(tmpdir(),'cook-mic-browser-'));
const chrome=process.env.CHROME_PATH || ['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(bin=>spawnSync('which',[bin]).status===0);
assert.ok(chrome,'A Chromium/Chrome binary is required for this smoke test');
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let ws;
async function until(fn,label,timeout=12000){
  const end=Date.now()+timeout;let last;
  while(Date.now()<end){try{const v=await fn();if(v)return v;}catch(e){last=e;}await delay(75);}
  throw Error(label+(last?' — '+last.message:''));
}
try {
  const port=await until(async()=>Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]),'Chrome debugging port');
  const tab=await until(async()=>(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page'),'Chrome tab');
  ws=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
  let seq=0;const pending=new Map();
  ws.addEventListener('message',event=>{const data=JSON.parse(event.data);if(data.id&&pending.has(data.id)){const {resolve,reject}=pending.get(data.id);pending.delete(data.id);data.error?reject(Error(data.error.message)):resolve(data.result)}});
  function cdp(method,params={}) {return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));})}
  async function evaluate(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value}
  async function page(path,selector){await cdp('Page.navigate',{url:origin+path});await until(()=>evaluate(`location.pathname===${JSON.stringify(path)} && !!document.querySelector(${JSON.stringify(selector)}) && document.readyState!=='loading'`),'Loaded '+path)}
  async function click(selector){await until(()=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.hidden||e.disabled||!e.getClientRects().length)return false;e.click();return true})()`),'Click '+selector)}
  async function check(expression,label){
    try { await until(()=>evaluate(expression),label); }
    catch(error) {
      console.error('Mic UI diagnostic:',await evaluate(`JSON.stringify({url:location.pathname,dialog:document.querySelector('#cook')?.open,hidden:document.hidden,armed:sessionStorage.getItem('conway-hands-free-mode'),started:sessionStorage.getItem('__testMicStarts'),aborted:sessionStorage.getItem('__testMicAborts'),indicators:[...document.querySelectorAll('[data-mic-indicator]')].map(e=>({scope:e.dataset.micIndicator,phase:e.dataset.phase,hidden:e.hidden,label:e.querySelector('[data-mic-label]')?.textContent,detail:e.querySelector('[data-mic-detail]')?.textContent}))})`).catch(()=>'(page inaccessible)'));
      throw error;
    }
  }
  const starts=()=>evaluate("Number(sessionStorage.getItem('__testMicStarts')||0)");
  const aborts=()=>evaluate("Number(sessionStorage.getItem('__testMicAborts')||0)");
  const armed=()=>evaluate("sessionStorage.getItem('conway-hands-free-mode')");
  const phase=scope=>`document.querySelector('[data-mic-indicator="${scope}"]').dataset.phase`;
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    localStorage.setItem('conway-voice',JSON.stringify({auto:false}));
    const inc=key=>sessionStorage.setItem(key,String(Number(sessionStorage.getItem(key)||0)+1));
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],cancel(){},addEventListener(){}}});
    Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:undefined});
    class MockRecognition{
      constructor(){window.__recognizer=this}
      start(){inc('__testMicStarts');this.onstart?.();this.timer=setTimeout(()=>this.onaudiostart?.(),25)}
      abort(){clearTimeout(this.timer);inc('__testMicAborts');this.onaudioend?.();this.onend?.()}
      heard(text){this.onresult?.({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:true})]})}
      end(){this.onaudioend?.();this.onend?.()}
      denied(){this.onerror?.({error:'not-allowed'})}
    }
    Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:MockRecognition});
    window.__hidden=false;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__hidden});
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.__hidden?'hidden':'visible'});
    window.__visibility=value=>{window.__hidden=value;document.dispatchEvent(new Event('visibilitychange'))};
  `});
  await page('/settings/','#v-mic');
  await check("!document.querySelector('#v-mic').disabled",'Voice setting available');
  assert.equal(await starts(),0);assert.equal(await armed(),null);
  await check("document.querySelector('#v-mic-note').innerText.includes('online')",'Browser consent disclosure');
  await click('#v-mic');
  await check(phase('page')+"==='ready'",'Armed but mic off on Settings');
  assert.equal(await starts(),0);assert.equal(await armed(),'browser');
  await page('/recipes/moms-french-toast/','[data-cook]');
  await check(phase('page')+"==='ready'",'Ready survives navigation');
  assert.equal(await starts(),0);
  await click('[data-cook]');
  await check(phase('cook')+"==='listening'",'Actual capture status');
  assert.equal(await starts(),1);
  for(const width of [320,390,430]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
    await check(`(()=>{const e=document.querySelector('[data-mic-indicator="cook"]'),b=e.querySelector('[data-mic-off]'),r=e.getBoundingClientRect(),q=b.getBoundingClientRect();return !e.hidden&&r.left>=0&&r.right<=innerWidth+1&&q.height>=44&&q.right<=innerWidth+1})()`,'Indicator fits '+width+'px');
  }
  await evaluate("window.__recognizer.heard('next')");
  await check("document.querySelector('#cook-count').textContent.includes('Step 1')",'Voice next');
  await evaluate("window.__recognizer.heard('back')");
  await check("document.querySelector('#cook-count').textContent.includes('Before you start')",'Voice back');
  await click('#cook-close');
  await check(phase('page')+"==='ready'",'Close returns to mic off');
  assert.equal(await aborts(),1);
  await click('[data-cook]');await check(phase('cook')+"==='listening'",'Explicit re-entry');
  await evaluate('window.__visibility(true)');
  await check(phase('cook')+"==='paused'",'Hidden page pauses');
  assert.equal(await aborts(),2);
  await evaluate('window.__visibility(false)');await delay(500);assert.equal(await starts(),2);
  await click('[data-mic-indicator="cook"] [data-mic-resume]');
  await check(phase('cook')+"==='listening'",'Explicit resume');
  await evaluate('window.__recognizer.denied()');
  await check(phase('cook')+"==='error'",'Permission error status');
  assert.equal(await aborts(),3);
  await click('[data-mic-indicator="cook"] [data-mic-resume]');
  await check(phase('cook')+"==='listening'",'Resume after error');
  await evaluate('window.__recognizer.end()');
  await check(phase('cook')+"==='paused'",'Natural end without phrase pauses');
  await delay(500);assert.equal(await starts(),4);
  await click('[data-mic-indicator="cook"] [data-mic-resume]');
  await check(phase('cook')+"==='listening'",'Resume for navigation check');
  const prior=await aborts();
  await page('/recipes/apple-crumble-pie/','[data-cook]');
  await check(phase('page')+"==='ready'",'Navigation retains ready only');
  assert.ok(await aborts()>prior,'Pagehide aborts active recognition');
  assert.equal(await starts(),5);
  await click('[data-mic-indicator="page"] [data-mic-off]');
  await check("document.querySelector('[data-mic-indicator=page]').hidden",'Disarm hides ready indicator');
  assert.equal(await armed(),null);
  await click('[data-cook]');await delay(300);assert.equal(await starts(),5);
  await click('#cook-close');
  await page('/settings/','#v-mic');
  await check("!document.querySelector('#v-mic').disabled",'Settings available after navigation');
  assert.equal(await evaluate("document.querySelector('#v-mic').checked"),false);
  console.log('PASS: mobile mic consent, ready/off, capture, commands, close, hide, explicit resume, error, navigation abort, disarm and 320/390/430px layout');
} finally {
  ws?.close();browser.kill('SIGTERM');server.close();
  await new Promise(resolve=>{if(browser.exitCode!==null)return resolve();browser.once('exit',resolve);setTimeout(resolve,2000).unref()});
  await rm(profile,{recursive:true,force:true}).catch(()=>{});
}
