// Run with Node 22.18+ or 24+: node --experimental-strip-types --test scripts/test-voice.mjs
// Mock only browser speech APIs; exercise the same voice controller used by Cook Mode.
import { test } from 'node:test';
import assert from 'node:assert/strict';

let count = 0;
globalThis.Audio = class {};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });

async function load(mode) {
  const instances = [];
  class Recognition {
    constructor() { instances.push(this); }
    starts = 0; aborts = 0;
    start() { this.starts++; this.onstart?.(); }
    abort() { this.aborts++; this.onend?.(); }
    heard(text) { this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] }); }
  }
  if (mode === 'local') {
    Recognition.prototype.processLocally = false;
    Recognition.available = async () => 'available';
  }
  globalThis.window = mode === 'unavailable' ? {} : { webkitSpeechRecognition: Recognition };
  const voice = await import(`../src/scripts/voice.ts?test=${count++}`);
  return { ...voice, instances };
}

test('Safari-style prefixed recognition starts only by explicit request and reports results', async () => {
  const voice = await load('browser');
  const heard = [], states = [];
  let wanted = true;
  assert.equal(await voice.micStatus(), 'browser');
  assert.equal(voice.instances.length, 0);
  const pending = voice.listen('browser', text => heard.push(text), assert.fail, state => states.push(state), () => wanted);
  // No asynchronous permission probe delays the initial Safari gesture.
  const rec = voice.instances[0];
  assert.equal(rec.starts, 1);
  assert.equal(rec.processLocally, undefined);
  const stop = await pending;
  assert.match(states.at(-1), /Listening/);
  rec.heard('next'); assert.deepEqual(heard, ['next']);
  rec.onend(); // single-phrase engine can finish naturally and resume
  await new Promise(resolve => setTimeout(resolve, 450));
  assert.equal(rec.starts, 2);
  wanted = false;
  stop();
  assert.equal(rec.aborts, 1);
  rec.heard('back'); assert.deepEqual(heard, ['next']);
  await new Promise(resolve => setTimeout(resolve, 450));
  assert.equal(rec.starts, 2);
});

test('local recognition remains strictly local', async () => {
  const voice = await load('local');
  assert.equal(await voice.micStatus(), 'local');
  const stop = await voice.listen('local', assert.fail, assert.fail, () => {}, () => true);
  assert.equal(voice.instances[0].processLocally, true);
  stop();
});

test('permission denial stops recognition instead of claiming to listen', async () => {
  const voice = await load('browser');
  const failures = [];
  await voice.listen('browser', assert.fail, error => failures.push(error), () => {}, () => true);
  const rec = voice.instances[0];
  rec.onerror({ error: 'not-allowed' });
  assert.match(failures[0], /Allow microphone access/);
  assert.equal(rec.aborts, 1);
  await new Promise(resolve => setTimeout(resolve, 450));
  assert.equal(rec.starts, 1);
});

test('no API leaves microphone disabled', async () => {
  const voice = await load('unavailable');
  assert.equal(await voice.micStatus(), 'unavailable');
  assert.equal(await voice.listen('unavailable', assert.fail, assert.fail, assert.fail, () => true), undefined);
  assert.equal(voice.instances.length, 0);
});
