// Deterministic Poly Haven (CC0) fetcher with md5 verification.
// Usage: node scripts/fetch-polyhaven.mjs
import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const OUT = 'assets-src/polyhaven';
// Extra model ids may be passed on the command line: node scripts/fetch-polyhaven.mjs id1 id2 ...
const LAB_PROPS = ['industrial_microscope', 'circuit_board', 'desk_lamp_arm_01', 'drawer_cabinet', 'steel_frame_shelves_02',
  'metal_tool_chest', 'retro_multimeter', 'tool_cart', 'modular_industrial_pipes_01', 'mounted_fluorescent_lights',
  'power_box_01', 'modular_airduct_rectangular_01', 'security_camera_01', 'chemistry_set', 'portable_welding_cart',
  'drill_press_01', 'bench_vice_01', 'industrial_storage_cart', 'modular_electric_cables', 'utility_box_02'];
const ASSETS = [
  { id: 'metal_office_desk', kind: 'gltf', res: '1k' },
  { id: 'concrete_floor_painted', kind: 'gltf', res: '1k' },
  { id: 'studio_small_08', kind: 'hdri', res: '2k' },
  ...LAB_PROPS.map((id) => ({ id, kind: 'gltf', res: '1k' })),
  ...process.argv.slice(2).map((id) => ({ id, kind: 'gltf', res: '1k' })),
];

const md5 = (b) => createHash('md5').update(b).digest('hex');

async function get(url, path, sum) {
  try { if (md5(await readFile(path)) === sum) return 'cached'; } catch {}
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const b = Buffer.from(await r.arrayBuffer());
  if (sum && md5(b) !== sum) throw new Error(`md5 mismatch ${url}`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, b);
  return 'ok';
}

const manifest = [];
for (const a of ASSETS) {
  const files = await (await fetch(`https://api.polyhaven.com/files/${a.id}`)).json();
  const dir = join(OUT, a.id);
  if (a.kind === 'hdri') {
    const f = files.hdri[a.res].hdr;
    console.log(a.id, await get(f.url, join(dir, `${a.id}_${a.res}.hdr`), f.md5));
    manifest.push({ id: a.id, file: `${a.id}_${a.res}.hdr`, md5: f.md5 });
    continue;
  }
  const g = files.gltf[a.res].gltf;
  const name = g.url.split('/').pop();
  console.log(a.id, await get(g.url, join(dir, name), g.md5));
  manifest.push({ id: a.id, file: name, md5: g.md5 });
  for (const [rel, f] of Object.entries(g.include)) {
    console.log('  ', rel, await get(f.url, join(dir, rel), f.md5));
    manifest.push({ id: a.id, file: rel, md5: f.md5 });
  }
}
await writeFile(join(OUT, 'MANIFEST.json'), JSON.stringify({
  source: 'https://polyhaven.com', license: 'CC0 1.0', fetched: new Date().toISOString(), files: manifest,
}, null, 2));
