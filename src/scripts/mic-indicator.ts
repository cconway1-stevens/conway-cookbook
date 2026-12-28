import { micSession } from './mic-client';
const indicators = [...document.querySelectorAll<HTMLElement>('[data-mic-indicator]')];
const labels: Record<string,string> = {
  ready:'Voice ready · mic off', starting:'Mic starting…', listening:'Mic on · listening',
  processing:'Mic off · processing', paused:'Mic off · paused', error:'Mic off · voice paused', off:'Mic off',
};
function render() {
  const { mode, phase, message, inCook } = micSession.state();
  for (const indicator of indicators) {
    const isCook = indicator.dataset.micIndicator === 'cook';
    indicator.hidden = !mode || isCook !== inCook;
    indicator.dataset.phase = phase;
    const label = indicator.querySelector<HTMLElement>('[data-mic-label]')!;
    const detail = indicator.querySelector<HTMLElement>('[data-mic-detail]')!;
    const resume = indicator.querySelector<HTMLButtonElement>('[data-mic-resume]')!;
    const text = labels[phase] ?? labels.off;
    if (label.textContent !== text) label.textContent = text;
    const showDetail = isCook && (phase === 'paused' || phase === 'error') && !!message;
    detail.hidden = !showDetail;
    if (detail.textContent !== (showDetail ? message : '')) detail.textContent = showDetail ? message : '';
    resume.hidden = !(isCook && (phase === 'paused' || phase === 'error'));
  }
}
for (const indicator of indicators) {
  indicator.querySelector('[data-mic-resume]')?.addEventListener('click', () => micSession.resume());
  indicator.querySelector('[data-mic-off]')?.addEventListener('click', () => {
    micSession.disarm();
    const fallback = indicator.dataset.micIndicator === 'cook'
      ? document.getElementById('cook-voice-open') : document.querySelector<HTMLElement>('.wordmark');
    fallback?.focus({ preventScroll: true });
  });
}
document.addEventListener('mic:state',render);
render();
