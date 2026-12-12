// CC0 PBR texture-set fetcher (Poly Haven + ambientCG) -> public/textures/<id>/{albedo,normal,rough,metal,ao}.jpg
// Usage: node scripts/fetch-textures.mjs   (idempotent; skips sets already present)
import { mkdir, writeFile, access, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const OUT = 'public/textures';
const PH = ['concrete_floor_02', 'painted_concrete', 'metal_plate', 'rusty_metal_02', 'corrugated_iron_02', 'blue_metal_plate'];
const ACG = ['MetalPlates006', 'Metal032', 'Tiles074', 'Concrete034', 'DiamondPlate001'];
const have = async (p) => access(p).then(() => true, () => false);
const dl = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return Buffer.from(await r.arrayBuffer()); };
const credits = [];

for (const id of PH) {
  const dir = join(OUT, id);
  if (await have(join(dir, 'albedo.jpg'))) { console.log(id, 'cached'); credits.push(`${id} — Poly Haven (CC0)`); continue; }
  const f = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
  if (!f.Diffuse) { console.log(id, 'missing'); continue; }
  await mkdir(dir, { recursive: true });
  const pick = (k) => f[k]?.['1k']?.jpg?.url;
  const map = { albedo: pick('Diffuse'), normal: pick('nor_gl'), rough: pick('Rough'), ao: pick('AO'), metal: pick('Metal') };
  for (const [k, u] of Object.entries(map)) if (u) await writeFile(join(dir, `${k}.jpg`), await dl(u));
  console.log(id, 'ok', Object.keys(map).filter((k) => map[k]).join(','));
  credits.push(`${id} — Poly Haven (CC0)`);
}

for (const id of ACG) {
  const dir = join(OUT, id);
  if (await have(join(dir, 'albedo.jpg'))) { console.log(id, 'cached'); credits.push(`${id} — ambientCG (CC0)`); continue; }
  await mkdir(dir, { recursive: true });
  const zip = join(dir, 'src.zip');
  try { await writeFile(zip, await dl(`https://ambientcg.com/get?file=${id}_1K-JPG.zip`)); } catch (e) { console.log(id, 'fail', e.message); continue; }
  execFileSync('tar', ['-xf', 'src.zip'], { cwd: dir });
  const ren = { _Color: 'albedo', _NormalGL: 'normal', _Roughness: 'rough', _Metalness: 'metal', _AmbientOcclusion: 'ao' };
  for (const f of await readdir(dir)) {
    const k = Object.keys(ren).find((s) => f.endsWith(`${s}.jpg`));
    if (k) await rename(join(dir, f), join(dir, `${ren[k]}.jpg`)); else await rm(join(dir, f), { recursive: true });
  }
  console.log(id, 'ok', (await readdir(dir)).join(','));
  credits.push(`${id} — ambientCG (CC0)`);
}
await writeFile(join(OUT, 'CREDITS.md'), `# PBR textures (CC0 1.0)\n\n${credits.map((c) => `- ${c}`).join('\n')}\n`);
