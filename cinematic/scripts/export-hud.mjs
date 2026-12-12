// Renders the live HUD canvas (fully booted) from the dev server to a PNG for offline Blender shots.
// node scripts/export-hud.mjs [out.png]
import { chromium } from 'playwright';
import fs from 'node:fs';
const out = process.argv[2] || 'assets-src/blender/hud_screen.png';
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage();
await p.goto('http://127.0.0.1:5190/');
const url = await p.evaluate(async () => {
  const { makeHud } = await import('/src/chapters/hud.js');
  const h = makeHud();
  Object.assign(h.st, { power: 1, boot: 1, level: 3, state: 'LISTENING',
    transcript: 'Thozha, build me a portfolio website.', reply: 'On it. Planning the build now.' });
  h.draw(8);
  return h.cv.toDataURL('image/png');
});
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
console.log('HUD_OK', out);
await b.close();
