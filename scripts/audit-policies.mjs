import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const files = (await readdir('dist', { recursive: true, withFileTypes: true })).filter(entry => entry.isFile() && entry.name.endsWith('.html'));
assert.ok(files.length > 20, 'A full cookbook build must be audited');
const problems = [];
const remote = /^(?:https?:)?\/\//i;
const attr = (tag, name) => tag.match(new RegExp('\\s' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'))?.slice(1).find(value => value !== undefined) ?? '';
for (const file of files) {
  const path = join(file.parentPath ?? file.path, file.name), html = await readFile(path, 'utf8');
  const anchors = [...html.matchAll(/<a\b[^>]*>/gi)].map(([tag]) => attr(tag, 'href'));
  // The historical sausage-balls URL is only a local immediate redirect,
  // not an interactive cookbook page. Verify its known destination.
  const alias = /[\\/]recipes[\\/]ryan-seacrest-sausage-balls[\\/]index\.html$/.test(path);
  const refresh = [...html.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => attr(tag, 'http-equiv').toLowerCase() === 'refresh' ? attr(tag, 'content') : '').find(Boolean);
  if (alias) {
    if (!/^0;url=\/(?:conway-cookbook\/)?recipes\/sausage-balls\/$/.test(refresh ?? '') || !anchors.some(href => href === (refresh ?? '').slice(6))) problems.push(path + ': historical alias is not the expected local redirect');
  } else for (const target of ['privacy/', 'terms/', 'nutrition/']) {
    if (!anchors.some(href => href.endsWith('/' + target) || href === target)) problems.push(path + ': no link to ' + target);
  }
  // Check markup requests, not ordinary outbound links, JSON-LD, or click-to-load data-src.
  for (const [tag, kind] of html.matchAll(/<(script|iframe|img|video|audio|source|object|embed|link|form)\b[^>]*>/gi)) {
    const type = kind.toLowerCase();
    const attrs = type === 'form' ? ['action'] : type === 'object' ? ['data'] : type === 'link' ? ['href'] : ['src', 'poster'];
    if (type === 'link' && !/stylesheet|icon|preload|prefetch|preconnect|dns-prefetch/i.test(attr(tag, 'rel'))) continue;
    for (const name of attrs) if (remote.test(attr(tag, name))) problems.push(path + ': third-party ' + type + ' ' + name + ' ' + attr(tag, name));
    if (attr(tag, 'srcset').split(',').some(item => remote.test(item.trim()))) problems.push(path + ': external srcset');
  }
}
const licenses = await readFile('dist/licenses/third-party-notices.txt', 'utf8');
assert.match(licenses, /accessible-web-widget/);
assert.match(licenses, /@fontsource\//);
assert.equal(problems.length, 0, problems.join('\n'));
console.log('Static policy links and automatic resource URL audit passed for ' + files.length + ' HTML pages. Dynamic behavior and legal compliance still require manual review.');
