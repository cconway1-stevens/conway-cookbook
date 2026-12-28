import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { resolve, basename } from 'node:path';

// Provide the actual installed license notices alongside the generated site.
// Include installed production dependencies (font files and reading widget
// specifically ship to visitors), not downloaded user information.
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
const sections = ['The Conway Cookbook — third-party notices', 'Generated from installed production dependencies. A listed dependency is not necessarily shipped as browser code. License terms belong to their authors.'];
const missing = [];
for (const [path, meta] of Object.entries(lock.packages ?? {})) {
  if (!path.startsWith('node_modules/') || meta.dev) continue;
  const dir = resolve(path);
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
  const notices = entries.filter(entry => entry.isFile() && /^(?:licen[cs]e|copying|notice|ofl)(?:[._ -]|$)/i.test(entry.name)).map(entry => entry.name).sort();
  sections.push('\n' + '-'.repeat(72), path.replace(/^node_modules\//, '') + ' ' + (meta.version ?? ''), 'Declared license: ' + (meta.license ?? 'not listed'));
  if (!notices.length) {
    missing.push(path);
    sections.push('No top-level license text found in the installed package; refer to its upstream distribution.');
  }
  for (const name of notices) {
    try { sections.push('--- ' + basename(name) + ' ---', await readFile(resolve(dir, name), 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}
await mkdir('dist/licenses', { recursive: true });
await writeFile('dist/licenses/third-party-notices.txt', sections.join('\n') + '\n');
console.log('Installed dependency notices written to dist/licenses/third-party-notices.txt; ' + missing.length + ' package folders need manual license-text checks.');
if (missing.length) console.warn('Missing top-level notices: ' + missing.join(', '));
