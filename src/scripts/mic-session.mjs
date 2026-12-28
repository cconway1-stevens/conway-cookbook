// Single page controller. Only the explicit cook-session entry supplies a recognition engine.
// "armed" is a preference, not permission or capture. No audio is used outside active scope.
export const MIC_PREFERENCE_KEY = 'conway-hands-free-mode';
const validMode = mode => mode === 'local' || mode === 'browser';
/** @param {{initialMode?:string|null,save?:(mode:string|null)=>void,visible?:()=>boolean,changed?:(state:unknown)=>void}} [options] */
export function createMicSession({ initialMode, save, visible = () => true, changed = () => {} } = {}) {
  let mode = validMode(initialMode) ? initialMode : null;
  let phase = mode ? 'ready' : 'off', message = '', scope = null, generation = 0, stopCapture = null;
  const state = () => ({ mode, phase, message, inCook: !!scope });
  const publish = () => changed(state());
  const status = (next, detail = '') => {
    if (phase === next && message === detail) return;
    phase = next; message = detail; publish();
  };
  const cancelCapture = () => {
    generation++;
    const stop = stopCapture;
    stopCapture = null;
    stop?.();
  };
  const start = () => {
    if (!mode || !scope || !visible() || !scope.isOpen()) return;
    cancelCapture();
    const request = generation, active = scope;
    const wanted = () => request === generation && mode && scope === active && visible() && active.isOpen();
    status('starting','Starting microphone…');
    const register = stop => { if (wanted()) stopCapture = stop; else stop?.(); };
    const failure = reason => {
      if (!wanted()) return;
      cancelCapture(); status('error',reason);
    };
    try {
      Promise.resolve(active.listen(mode, text => { if (wanted()) active.command(text); }, failure,
        (next, detail) => { if (wanted()) status(next,detail); }, wanted, register))
        .then(stop => { if (stop && !stopCapture) register(stop); })
        .catch(() => failure('Listening could not start. Tap Resume or use the step buttons.'));
    } catch { failure('Listening could not start. Tap Resume or use the step buttons.'); }
  };
  return {
    state,
    // Only from an explicit user gesture. A previous local mode does not fall back to browser mode.
    arm(next) {
      if (!validMode(next)) return;
      cancelCapture(); mode = next; save?.(mode); phase = 'ready'; message = ''; publish();
      if (scope && visible() && scope.isOpen()) start();
    },
    disarm() {
      cancelCapture(); mode = null; save?.(null); phase = 'off'; message = ''; publish();
    },
    enter(nextScope) {
      cancelCapture(); scope = nextScope; phase = mode ? 'ready' : 'off'; message = ''; publish();
      if (mode && visible() && scope.isOpen()) start();
    },
    leave() {
      cancelCapture(); scope = null; phase = mode ? 'ready' : 'off'; message = ''; publish();
    },
    pause(message = 'Microphone off. Tap Resume to listen again.') {
      if (!scope || !mode) return;
      cancelCapture(); status('paused',message);
    },
    restoreMode(next) {
      // sessionStorage may have changed in another page in the same tab while this page was cached.
      cancelCapture(); mode = validMode(next) ? next : null;
      phase = !mode ? 'off' : scope ? 'paused' : 'ready';
      message = scope && mode ? 'Microphone off while away. Tap Resume to listen again.' : '';
      publish();
    },
    resume() { if (scope && mode && visible() && scope.isOpen()) start(); },
  };
}
