import { micSession } from './mic-client';
import { chosen, micStatus, onVoices, prefs, preview, quiet, savePrefs, voices, type Line, type Voice, type MicMode } from './voice';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const sample: Line = JSON.parse($('voice-sample').textContent!);
const list = $('v-list'), more = $('v-more'), auto = $<HTMLInputElement>('v-auto'), mic = $<HTMLInputElement>('v-mic');
const changed = (what: string) => { savePrefs(); document.dispatchEvent(new CustomEvent('voice:change', { detail: what })); };
let all = false, playing = 0;

function row(name: string, from: string, grade: string, value: string, checked: boolean, pick: Voice | 'recorded') {
  const box = document.createElement('div'), label = document.createElement('label'), input = document.createElement('input');
  const b = document.createElement('b'), small = document.createElement('small'), tag = document.createElement('span'), play = document.createElement('button');
  box.className = 'voice-row'; input.type = 'radio'; input.name = 'v-voice'; input.value = value; input.checked = checked;
  b.textContent = name; small.textContent = from; tag.className = 'grade'; tag.textContent = grade;
  play.type = 'button'; play.textContent = 'Listen'; play.setAttribute('aria-label', `Listen to ${name}`);
  input.addEventListener('change', () => { prefs.voice = value; changed('voice'); });
  play.addEventListener('click', async () => {
    const mine = ++playing, stop = play.textContent === 'Stop';
    list.querySelectorAll('button').forEach((other) => { other.textContent = 'Listen'; other.classList.remove('playing'); });
    document.dispatchEvent(new CustomEvent('voice:preview')); // cook mode stops reading
    if (stop) return quiet();
    play.textContent = 'Stop'; play.classList.add('playing');
    await preview(sample, pick);
    if (mine === playing) { play.textContent = 'Listen'; play.classList.remove('playing'); }
  });
  label.append(input, b, small, tag); box.append(label, play);
  return box;
}
function draw() {
  const found = voices(), mine = chosen();
  const rows: HTMLElement[] = [];
  const own = !!sample.audio && $('voice-panel').dataset.recorded === 'true';
  if (own) rows.push(row('The cookbook’s voice', 'Recorded', 'Most natural', '', !prefs.voice || !found.some((v) => v.voice.voiceURI === prefs.voice), 'recorded'));
  const shown = all ? found : found.filter((v, i) => i < 4 || (v === mine && prefs.voice));
  rows.push(...shown.map((v) => row(v.name, v.from, v.grade, v.voice.voiceURI, own ? prefs.voice === v.voice.voiceURI : v.voice.voiceURI === mine?.voice.voiceURI, v)));
  if (rows.length) list.replaceChildren(...rows);
  else { const p = document.createElement('p'); p.textContent = 'This browser has no on-device voice, so there’s nothing to read with yet.'; list.replaceChildren(p); }
  more.hidden = found.length <= 4;
  more.textContent = all ? 'Show fewer voices' : `Show all ${found.length} voices`;
  $('v-tip').hidden = own || !found.length || found[0].score >= 3;
}
more.addEventListener('click', () => { all = !all; draw(); });
onVoices(draw);

auto.checked = prefs.auto;
auto.addEventListener('change', () => { prefs.auto = auto.checked; changed('auto'); });
document.querySelectorAll<HTMLInputElement>('[name=v-rate]').forEach((r) => {
  r.checked = Number(r.value) === prefs.rate;
  r.addEventListener('change', () => { prefs.rate = Number(r.value); changed('rate'); });
});
let mode: MicMode = 'unavailable';
let checked = false;
const note = $('v-mic-note');
const browserButton = $<HTMLButtonElement>('v-browser-mic');
function renderMic() {
  const state = micSession.state();
  mic.checked = !!state.mode;
  browserButton.hidden = !checked || mode !== 'local' || state.mode === 'browser';
  // Disarming always works, even if this page can't probe the speech API.
  mic.disabled = !state.mode && (!checked || mode === 'unavailable');
  $('v-commands').hidden = mode === 'unavailable' && !state.mode;
  if (state.mode) {
    note.textContent = (state.mode === 'local' ? 'On-device voice is armed.' : 'Browser voice is armed; audio may be processed online.') +
      ' The microphone only starts inside visible Cook Mode. Turn off here or from the voice badge.';
  } else if (!checked) note.textContent = 'Checking this browser…';
  else if (mode === 'unavailable') note.textContent = 'Speech recognition is unavailable. Try Safari or use the step buttons.';
  else if (mode === 'local') note.textContent = 'On-device listening, limited to visible Cook Mode. Enable for this tab; no audio is captured while browsing.';
  else note.textContent = 'Your browser’s speech service may process audio online. The cookbook does not record or store audio. Enable only if you agree; listening stays in visible Cook Mode. On iPhone, use Safari with Siri or Dictation enabled.';
}
micStatus().then(status => { mode = status; checked = true; renderMic(); });
mic.addEventListener('change', () => {
  if (!mic.checked) micSession.disarm();
  else if (checked && mode !== 'unavailable') micSession.arm(mode);
  else renderMic();
});
browserButton.addEventListener('click', () => { if (!browserButton.hidden) micSession.arm('browser'); });
document.addEventListener('mic:state',renderMic);
renderMic();
