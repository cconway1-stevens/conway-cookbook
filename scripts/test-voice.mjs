// Mock browser speech APIs and exercise the actual recognizer and session controller.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMicSession } from '../src/scripts/mic-session.mjs';
let count = 0;
globalThis.Audio = class {};
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null}});
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
async function load(mode) {
  const instances=[];
  class Recognition {
    constructor(){instances.push(this)}
    starts=0; aborts=0;
    start(){this.starts++;this.onstart?.()}
    audioStart(){this.onaudiostart?.()}
    audioEnd(){this.onaudioend?.()}
    abort(){this.aborts++;this.onaudioend?.();this.onend?.()}
    heard(text){this.onresult?.({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:true})]})}
  }
  if(mode==='local'){Recognition.prototype.processLocally=false;Recognition.available=async()=> 'available'}
  globalThis.window=mode==='unavailable'?{}:{webkitSpeechRecognition:Recognition};
  const voice=await import(`../src/scripts/voice.ts?test=${count++}`);
  return {...voice,instances};
}
test('Safari recognition distinguishes request, actual capture, processing and end; bounded restart only after a recognized phrase',async()=>{
  const voice=await load('browser'), heard=[], states=[];
  let wanted=true;
  assert.equal(await voice.micStatus(),'browser');
  const pending=voice.listen('browser',text=>heard.push(text),assert.fail,(phase)=>states.push(phase),()=>wanted);
  const rec=voice.instances[0];
  assert.equal(rec.starts,1);
  assert.equal(rec.processLocally,undefined);
  const stop=await pending;
  assert.equal(states.at(-1),'starting');
  rec.audioStart();assert.equal(states.at(-1),'listening');
  rec.heard('next');assert.deepEqual(heard,['next']);
  rec.audioEnd();assert.equal(states.at(-1),'processing');
  rec.onend();assert.equal(states.at(-1),'starting');
  await delay(450);assert.equal(rec.starts,2);
  rec.audioStart();rec.onend();assert.equal(states.at(-1),'paused');
  await delay(450);assert.equal(rec.starts,2);
  wanted=false;stop();assert.equal(rec.aborts,1);
  rec.heard('back');assert.deepEqual(heard,['next']);
});
test('a remembered local mode never silently falls back to browser recognition',async()=>{
  const voice=await load('local');
  assert.equal(await voice.micStatus(),'local');
  const stop=await voice.listen('local',assert.fail,assert.fail,()=>{},()=>true);
  assert.equal(voice.instances[0].processLocally,true);stop();
  const browser=await load('browser'), errors=[];
  await browser.listen('local',assert.fail,e=>errors.push(e),()=>{},()=>true);
  assert.match(errors[0],/On-device/);assert.equal(browser.instances.length,0);
});
test('permission denial aborts and never claims capture',async()=>{
  const voice=await load('browser'), errors=[];
  await voice.listen('browser',assert.fail,e=>errors.push(e),()=>{},()=>true);
  const rec=voice.instances[0];rec.onerror({error:'not-allowed'});
  assert.match(errors[0],/permission/);assert.equal(rec.aborts,1);
  await delay(450);assert.equal(rec.starts,1);
});
test('unavailable recognizer never starts',async()=>{
  const voice=await load('unavailable'),errors=[];
  assert.equal(await voice.micStatus(),'unavailable');
  await voice.listen('unavailable',assert.fail,e=>errors.push(e),assert.fail,()=>true);
  assert.equal(voice.instances.length,0);assert.match(errors[0],/unavailable/);
});
test('armed tab preference is not capture; close, hidden tab, disarm and navigation stop the active engine',async()=>{
  const voice=await load('browser'), saved=[], commands=[];
  let visible=true,open=false;
  const session=createMicSession({initialMode:'browser',save:m=>saved.push(m),visible:()=>visible});
  const scope={listen:voice.listen,command:t=>commands.push(t),isOpen:()=>open};
  assert.equal(session.state().phase,'ready');assert.equal(voice.instances.length,0);
  session.resume();assert.equal(voice.instances.length,0);
  open=true;session.enter(scope);
  const a=voice.instances[0];assert.equal(session.state().phase,'starting');
  a.audioStart();assert.equal(session.state().phase,'listening');
  a.heard('next');assert.deepEqual(commands,['next']);
  visible=false;session.pause();assert.equal(a.aborts,1);assert.equal(session.state().phase,'paused');
  visible=true;await delay(450);assert.equal(voice.instances.length,1);
  session.resume();const b=voice.instances[1];b.audioStart();assert.equal(session.state().phase,'listening');
  open=false;session.leave();assert.equal(b.aborts,1);assert.equal(session.state().phase,'ready');
  open=true;session.enter(scope);const c=voice.instances[2];c.audioStart();
  session.disarm();assert.equal(c.aborts,1);assert.equal(session.state().phase,'off');assert.deepEqual(saved,[null]);
  session.resume();assert.equal(voice.instances.length,3);
  session.arm('browser');const d=voice.instances[3];d.audioStart();
  session.restoreMode(null);assert.equal(d.aborts,1);assert.equal(session.state().phase,'off');
  session.leave();
});
test('closing before the asynchronous engine registers cancels pending capture and drops commands',async()=>{
  let open=true,register,resolve,commands=0,stops=0;
  const session=createMicSession({initialMode:'local'});
  session.enter({isOpen:()=>open,command:()=>commands++,listen:(_mode,onHeard,_fail,_state,_wanted,stopHandle)=>{
    register=()=>{stopHandle(()=>stops++);onHeard('next')};
    return new Promise(r=>resolve=r);
  }});
  open=false;session.leave();register();resolve();await delay(0);
  assert.equal(stops,1);assert.equal(commands,0);assert.equal(session.state().phase,'ready');
});
