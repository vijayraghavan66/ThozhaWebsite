// Verifies the production build is GitHub-Pages-safe: every local href/src
// in dist/*.html is prefixed with the repository base and resolves to a file.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BASE = '/ThozhaWebsite';
const dist = 'dist';
const banned = /three|webgl|\.glb\b/i;
let errors = 0;

function walk(d) {
  return readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk(dist);
for (const file of files.filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(file, 'utf8');
  for (const [, url] of html.matchAll(/(?:href|src)="([^"#]+)"/g)) {
    if (/^(https?:|mailto:|data:)/.test(url)) continue;
    if (!url.startsWith(BASE + '/')) { console.error(`✗ ${file}: not base-relative: ${url}`); errors++; continue; }
    let rel = url.slice(BASE.length).split('?')[0];
    if (rel.endsWith('/')) rel += 'index.html';
    if (!existsSync(join(dist, rel))) { console.error(`✗ ${file}: missing ${url}`); errors++; }
  }
}
for (const f of files.filter((f) => f.endsWith('.js'))) {
  if (banned.test(f)) { console.error(`✗ forbidden 3D asset: ${f}`); errors++; }
}
const kb = files.reduce((s, f) => s + statSync(f).size, 0) / 1024;
console.log(`${files.length} files, ${kb.toFixed(0)} KB total`);
if (errors) { console.error(`${errors} problem(s)`); process.exit(1); }
console.log('✓ dist is GitHub Pages compatible (base ' + BASE + ')');
