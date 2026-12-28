import { createMicSession, MIC_PREFERENCE_KEY } from './mic-session.mjs';
let remembered: string | null = null;
try { remembered = sessionStorage.getItem(MIC_PREFERENCE_KEY); } catch { /* session only */ }
export const micSession = createMicSession({
  initialMode: remembered,
  visible: () => !document.hidden,
  save: (mode: string | null) => { try {
    if (mode) sessionStorage.setItem(MIC_PREFERENCE_KEY, mode);
    else sessionStorage.removeItem(MIC_PREFERENCE_KEY);
  } catch { /* no persistent preference */ } },
  changed: (state: unknown) => document.dispatchEvent(new CustomEvent('mic:state', { detail: state })),
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) micSession.pause('Microphone off while away. Tap Resume to listen again.');
});
window.addEventListener('pagehide', () => micSession.pause('Microphone off while away. Tap Resume to listen again.'));
// A bfcache restore never restarts the microphone; the user may Resume explicitly.
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    let remembered = micSession.state().mode;
    try { remembered = sessionStorage.getItem(MIC_PREFERENCE_KEY); } catch { /* session storage unavailable */ }
    micSession.restoreMode(remembered);
  }
});
