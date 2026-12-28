import { calm } from './motion';

const key = 'conway-to-cook';
let saved = new Set<string>();

function load() {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '[]');
    return new Set<string>(Array.isArray(value) ? value.filter(entry => typeof entry === 'string') : []);
  } catch {
    return saved;
  }
}

export const toCook = (id: string) => saved.has(id);

const svgNS = 'http://www.w3.org/2000/svg';
const heartPath = 'M12 21s-9-5.5-9-12a5 5 0 0 1 9-3.1A5 5 0 0 1 21 9c0 6.5-9 12-9 12Z';
function addHeart(button: HTMLButtonElement) {
  if (button.querySelector('.craft-heart')) return;
  const icon = document.createElementNS(svgNS, 'svg');
  icon.setAttribute('class', 'craft-heart');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  for (const className of ['craft-heart-fill', 'craft-heart-outline']) {
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('class', className); path.setAttribute('d', heartPath);
    icon.append(path);
  }
  const text = document.createElement('span'); text.textContent = 'To cook';
  button.replaceChildren(icon, text);
}

function sync() {
  document.querySelectorAll<HTMLButtonElement>('[data-to-cook]').forEach(button => {
    const selected = toCook(button.dataset.toCook!);
    button.hidden = false;
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute('aria-label', `To cook: ${button.dataset.title}`);
    addHeart(button);
  });
}

saved = load();
sync();
document.addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-to-cook]');
  if (!button) return;
  const id = button.dataset.toCook!;
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try { localStorage.setItem(key, JSON.stringify([...saved])); } catch { /* Keep the selection in this tab. */ }
  sync();
  const fill = button.querySelector('.craft-heart-fill');
  if (saved.has(id) && fill && !calm()) {
    fill.classList.remove('fill-slosh');
    void fill.getBoundingClientRect();
    fill.classList.add('fill-slosh');
  } else fill?.classList.remove('fill-slosh');
  document.dispatchEvent(new Event('to-cook:change'));
});
window.addEventListener('storage', event => {
  if (event.key !== key && event.key !== null) return;
  saved = load();
  sync();
  document.dispatchEvent(new Event('to-cook:change'));
});
