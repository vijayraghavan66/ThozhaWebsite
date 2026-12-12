// Pack fetched Poly Haven glTFs into web GLBs (meshopt + WebP 1k + simplify) in public/models/props.
// Usage: node scripts/optimize-props.mjs [--force] [--ratio=0.5] [id ...]   (no ids = every fetched model missing an output)
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'assets-src/polyhaven', OUT = 'public/models/props';
const args = process.argv.slice(2);
const force = args.includes('--force');
const ratio = (args.find((a) => a.startsWith('--ratio=')) || '--ratio=0.5').split('=')[1];
let ids = args.filter((a) => !a.startsWith('--'));
if (!ids.length) ids = readdirSync(SRC).filter((d) => existsSync(join(SRC, d, `${d}_1k.gltf`)));
const G = 'npx.cmd -y @gltf-transform/cli@4';
for (const id of ids) {
  const src = join(SRC, id, `${id}_1k.gltf`), dst = join(OUT, `${id}.glb`);
  if (!existsSync(src) || (!force && existsSync(dst))) continue;
  // simplify keeps silhouettes (error 0.001) while halving dense scan topology; textures capped at 1k WebP.
  execSync(`${G} optimize "${src}" "${dst}" --compress meshopt --texture-compress webp --texture-size 1024 --simplify true --simplify-ratio ${ratio} --simplify-error 0.001`, { stdio: 'inherit' });
  console.log(id, (statSync(dst).size / 1024).toFixed(0), 'KB');
}
