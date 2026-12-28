// Read with the selected recording or on-device voice.
export interface Part { s: string; e?: string[]; o?: string[]; g?: string; gm?: string; amount?: string }
export interface Line { text: string; say: string; audio?: string; parts?: (string | Part)[] }

export const prefs = { auto: true, rate: 1, voice: '' };
try {
  const { auto, rate, voice } = JSON.parse(localStorage.getItem('conway-voice') ?? '{}');
  if (typeof auto === 'boolean') prefs.auto = auto;
  if (typeof rate === 'number') prefs.rate = rate;
  if (typeof voice === 'string') prefs.voice = voice;
} catch { /* defaults */ }
export const savePrefs = () => { try { localStorage.setItem('conway-voice', JSON.stringify(prefs)); } catch { /* this page only */ } };

const synth = 'speechSynthesis' in window ? window.speechSynthesis : undefined;
// Joke voices and the old synthetic ones Apple still ships. Nobody wants a recipe read by Bubbles.
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox)\b/i;
const ROBOTIC = /^(eddy|flo|fred|grandma|grandpa|junior|kathy|ralph|reed|rocko|sandy|shelley|agnes|bruce|vicki|victoria|princess)\b/i;
export interface Voice { voice: SpeechSynthesisVoice; name: string; from: string; grade: 'Most natural' | 'Natural' | 'Standard' | 'Basic'; score: number }

const ACCENTS: Record<string, string> = { US: 'American', GB: 'British', AU: 'Australian', IE: 'Irish', IN: 'Indian', ZA: 'South African', CA: 'Canadian', NZ: 'New Zealand' };
// localService keeps the words on the device.
export const voices = (): Voice[] => (synth?.getVoices() ?? [])
  .filter((v) => v.localService && /^en\b/i.test(v.lang) && !NOVELTY.test(v.name))
  .map((voice) => {
    const score = /premium/i.test(voice.name) ? 4 : /enhanced|natural|neural/i.test(voice.name) ? 3 : ROBOTIC.test(voice.name) ? 1 : 2;
    const region = voice.lang.split(/[-_]/)[1]?.toUpperCase() ?? '';
    return {
      voice, score: score + (/samantha|ava|zoe|daniel|karen/i.test(voice.name) ? 0.2 : 0) + (region === 'US' ? 0.1 : 0),
      name: voice.name.replace(/\s*\(.*\)|^Microsoft |^Google /g, '').split(' - ')[0].trim(),
      from: ACCENTS[region] ?? voice.lang,
      grade: (['', 'Basic', 'Standard', 'Natural', 'Most natural'] as const)[score] as Voice['grade'],
    };
  })
  .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
export const onVoices = (fn: () => void) => { fn(); synth?.addEventListener?.('voiceschanged', fn); };
export const chosen = () => { const all = voices(); return all.find((v) => v.voice.voiceURI === prefs.voice) ?? all[0]; };

const player = new Audio();
export const quiet = () => { player.pause(); synth?.cancel(); };
const viaClip = (line: Line) => new Promise<boolean>((done) => {
  player.src = line.audio!; player.playbackRate = prefs.rate;
  player.onended = () => done(true); player.onerror = () => done(false); player.onpause = () => { if (!player.ended) done(true); };
  player.play().catch(() => done(false));
});
const viaDevice = (line: Line, pick: Voice) => new Promise<boolean>((done) => {
  if (!synth) return done(false);
  const { voice } = pick;
  const u = new SpeechSynthesisUtterance(line.say);
  u.voice = voice; u.lang = voice.lang; u.rate = prefs.rate;
  u.onend = () => done(true); u.onerror = () => done(false);
  synth.speak(u);
});
export type Narrator = Voice | 'recorded';
export const speak = (line: Line, narrator?: Narrator) => {
  if (narrator === 'recorded') return line.audio ? viaClip(line) : Promise.resolve(false);
  return narrator ? viaDevice(line, narrator) : Promise.resolve(false);
};
export const preview = (line: Line, pick: Narrator) => { quiet(); return speak(line, pick); };

/* ---------- Listening ---------- */
// Prefer strictly on-device recognition. Older Safari implements the normal
// Web Speech API but not the optional on-device controls. That mode is opt-in.
const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
const local = { langs: ['en-US'], processLocally: true };
export type MicMode = 'local' | 'browser' | 'unavailable';
export const micStatus = async (): Promise<MicMode> => {
  if (!SR) return 'unavailable';
  if ('processLocally' in SR.prototype && typeof SR.available === 'function') {
    try {
      const available = await SR.available(local);
      if (available === 'available' || ((available === 'downloadable' || available === 'downloading') && typeof SR.install === 'function')) return 'local';
    } catch { /* the optional local API is not usable */ }
  }
  return 'browser';
};
export type MicPhase = 'starting' | 'listening' | 'processing' | 'paused';
export async function listen(
  mode: MicMode, onHeard: (text: string) => void, onFail: (why: string) => void,
  onState: (phase: MicPhase, message: string) => void, wanted: () => boolean,
  registerStop?: (stop: () => void) => void,
) {
  if (!wanted()) return;
  if (mode === 'unavailable' || !SR) { onFail('Speech recognition is unavailable. Use step buttons or try Safari.'); return; }
  if (mode === 'local') {
    try {
      let status = await SR.available(local);
      if (!wanted()) return;
      if (status !== 'available' && typeof SR.install === 'function') {
        onState('starting', 'Preparing on-device listening…');
        await SR.install(local);
        status = await SR.available(local);
      }
      if (!wanted()) return;
      if (status !== 'available') throw Error('No local language pack');
    } catch {
      if (wanted()) onFail('On-device listening is unavailable. Try again or deliberately choose browser listening in Voice settings.');
      return;
    }
  }
  if (!wanted()) return;
  let rec: any;
  try { rec = new SR(); } catch { onFail('Speech recognition is not available here. Try Safari or use the step buttons.'); return; }
  rec.lang = 'en-US';
  if (mode === 'local') rec.processLocally = true;
  rec.continuous = true; rec.interimResults = false;
  let dead = false, captured = false, received = false;
  let retry: ReturnType<typeof setTimeout> | undefined, watchdog: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    if (dead) return;
    dead = true; clearTimeout(retry); clearTimeout(watchdog);
    // abort (unlike stop) drops pending recognition. Fall back to stop only if abort throws.
    try { rec.abort(); } catch { try { rec.stop(); } catch { /* already ended */ } }
  };
  // Expose stop synchronously before requesting permission or starting capture.
  registerStop?.(stop);
  const fail = (message: string) => {
    if (dead || !wanted()) return;
    stop(); onFail(message);
  };
  const active = () => !dead && wanted();
  rec.onresult = (e: any) => {
    if (active()) for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) { received = true; onHeard(e.results[i][0].transcript); }
    }
  };
  rec.onstart = () => { if (active() && !captured) onState('starting', 'Starting microphone…'); };
  rec.onaudiostart = () => {
    if (!active()) { stop(); return; }
    clearTimeout(watchdog); captured = true;
    onState('listening', 'Listening. Say “next”, “back” or “redo”.');
  };
  rec.onaudioend = () => {
    if (!active()) return;
    captured = false; onState('processing', 'Microphone off; finishing recognition…');
    clearTimeout(watchdog);
    watchdog = setTimeout(() => fail('Recognition did not finish. Tap Resume to try again.'), 10000);
  };
  rec.onerror = (e: any) => {
    if (!active()) return;
    fail(e.error === 'not-allowed' || e.error === 'service-not-allowed'
      ? 'Listening blocked. Check microphone permission and Siri or Dictation in iPhone Settings.'
      : e.error === 'audio-capture' ? 'No microphone is available. Check access and tap Resume.'
      : 'Listening paused. Tap Resume to try again, or use the step buttons.');
  };
  const start = () => {
    if (!active()) return;
    received = captured = false;
    onState('starting', 'Starting microphone…');
    clearTimeout(watchdog);
    watchdog = setTimeout(() => fail('No microphone capture was reported. Check permission and tap Resume.'), 30000);
    try { rec.start(); } catch { fail('Listening could not start. Check microphone permission, then tap Resume.'); }
  };
  rec.onend = () => {
    if (!active()) return;
    clearTimeout(watchdog); captured = false;
    // A successful phrase may end a Safari session. Reconnect only inside the same
    // active cook session; if no phrase arrived, do not loop or falsely claim capture.
    if (received) {
      onState('starting', 'Reconnecting microphone…');
      clearTimeout(retry); retry = setTimeout(start, 400);
    } else {
      stop();
      onState('paused', 'Listening paused. Tap Resume to continue.');
    }
  };
  start();
  return stop;
}
