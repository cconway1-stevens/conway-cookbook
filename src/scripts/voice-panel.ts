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
const inCook = !!document.getElementById('cook');
const note = $('v-mic-note');
const describe = () => {
  if (mode === 'unavailable') return 'Speech recognition is unavailable in this browser. Try Safari or use the step buttons.';
  if (!inCook) return 'Start cooking, open Voice, then switch on listening to use commands.';
  return mode === 'local'
    ? 'On-device listening. Your voice stays on this device.'
    : 'Uses your browser’s speech recognition, which may process audio online. The cookbook does not record or store it. Switch on only if you agree. On iPhone, use Safari with Siri or Dictation enabled.';
};
micStatus().then((status) => {
  mode = status;
  mic.disabled = !inCook || mode === 'unavailable';
  mic.checked = false;
  $('v-commands').hidden = mode === 'unavailable';
  note.textContent = describe();
});
mic.addEventListener('change', () => {
  document.dispatchEvent(new CustomEvent('voice:mic', { detail: { on: mic.checked, mode } }));
});
document.addEventListener('mic:state', (event) => {
  const { on, message } = (event as CustomEvent).detail;
  mic.checked = on;
  note.textContent = message || describe();
});
