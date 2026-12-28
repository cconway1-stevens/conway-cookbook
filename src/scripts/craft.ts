// Purposeful, progressively enhanced micro-interactions.
// Native controls remain the source of truth; the animation is only decoration.
import { calm } from './motion';

const preference = matchMedia('(prefers-reduced-motion: reduce)');

// A tiny travelling accent, not the selected state itself. Selected controls keep
// their native text, fill and ARIA state even when the accent is disabled.
function glider(group: HTMLElement) {
  const indicator = document.createElement('span');
  indicator.className = 'craft-glider';
  indicator.setAttribute('aria-hidden', 'true');
  group.append(indicator);
  let frame = 0;
  let placed = false;
  const place = () => {
    frame = 0;
    const selected = group.querySelector<HTMLElement>('[aria-selected="true"], [aria-pressed="true"]');
    if (!selected || !group.getClientRects().length || !selected.getClientRects().length) {
      indicator.hidden = true;
      placed = false;
      return;
    }
    const parent = group.getBoundingClientRect();
    const rect = selected.getBoundingClientRect();
    const inset = Math.min(10, Math.max(3, rect.width * .12));
    indicator.classList.toggle('craft-glide-ready', placed && !calm());
    indicator.style.setProperty('--glide-x', (rect.left - parent.left - group.clientLeft + group.scrollLeft + inset) + 'px');
    indicator.style.setProperty('--glide-y', (rect.bottom - parent.top - group.clientTop + group.scrollTop - 5) + 'px');
    indicator.style.setProperty('--glide-width', Math.max(8, rect.width - 2 * inset) + 'px');
    indicator.hidden = false;
    placed = true;
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(place); };
  new MutationObserver(records => { if (records.some(record => record.target !== indicator)) schedule(); }).observe(group, {
    subtree: true, attributes: true, childList: true, attributeFilter: ['aria-selected', 'aria-pressed', 'hidden'],
  });
  const resize = new ResizeObserver(schedule);
  resize.observe(group);
  for (const control of group.querySelectorAll('[aria-selected], [aria-pressed]')) resize.observe(control);
  preference.addEventListener('change', schedule);
  new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  window.addEventListener('pageshow', schedule);
  document.fonts?.ready.then(schedule);
  schedule();
}

for (const group of document.querySelectorAll<HTMLElement>('.work-tabs, .shop-views, .reader-links, .rolodex-tabs')) glider(group);

// A panel originates at its actual trigger. On small screens the dropdown
// may be aligned to the whole nav, so compute the origin inside the panel.
for (const detail of document.querySelectorAll<HTMLDetailsElement>('.nav-group, .more-filters, .recipe-more')) {
  const summary = detail.querySelector<HTMLElement>(':scope > summary');
  const panel = detail.querySelector<HTMLElement>(':scope > .nav-dropdown, :scope > .filter-options, :scope > .recipe-tools');
  if (!summary || !panel) continue;
  let anim: Animation | undefined;
  detail.addEventListener('toggle', () => {
    anim?.cancel();
    if (!detail.open || calm() || !panel.animate) return;
    const trigger = summary.getBoundingClientRect();
    const target = panel.getBoundingClientRect();
    const x = Math.max(0, Math.min(target.width, trigger.left + trigger.width / 2 - target.left));
    panel.style.transformOrigin = `${x}px 0px`;
    anim = panel.animate([
      { opacity: .55, transform: 'translateY(-4px) scale(.98)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' },
    ], { duration: 180, easing: 'cubic-bezier(.2,.75,.25,1)' });
  });
  preference.addEventListener('change', () => { if (calm()) anim?.cancel(); });
  new MutationObserver(() => { if (calm()) anim?.cancel(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}

// The search icon has a restrained desktop-only magnetic affordance. The
// button itself never moves, and both touch and keyboard use the normal path.
const fine = matchMedia('(hover: hover) and (pointer: fine)');
for (const button of document.querySelectorAll<HTMLButtonElement>('.header-search button')) {
  const reset = () => { button.style.removeProperty('--mag-x'); button.style.removeProperty('--mag-y'); };
  button.addEventListener('pointermove', event => {
    if (!fine.matches || event.pointerType !== 'mouse' || calm()) return reset();
    const rect = button.getBoundingClientRect();
    button.style.setProperty('--mag-x', `${Math.max(-3, Math.min(3, (event.clientX - rect.left - rect.width / 2) * .16))}px`);
    button.style.setProperty('--mag-y', `${Math.max(-3, Math.min(3, (event.clientY - rect.top - rect.height / 2) * .16))}px`);
  }, { passive: true });
  for (const type of ['pointerleave', 'pointercancel', 'blur']) button.addEventListener(type, reset);
  fine.addEventListener('change', reset);
  preference.addEventListener('change', reset);
}
