// Print scene bounds + large / floor-like nodes of GLB sets (used to anchor set dressing).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const f2 = (a) => a.map((v) => v.toFixed(2)).join(',');
for (const f of process.argv.slice(2)) {
  const d = await io.read(f);
  const b = getBounds(d.getRoot().getDefaultScene());
  console.log(f, f2(b.min), '..', f2(b.max));
  for (const n of d.getRoot().listNodes()) {
    if (!n.getMesh()) continue;
    const bb = getBounds(n), sz = bb.max.map((v, i) => v - bb.min[i]);
    if (Math.max(...sz) > 1.5 || /desk|bench|table|floor|wall|cam/i.test(n.getName())) console.log('  ', n.getName(), f2(bb.min), '..', f2(bb.max));
  }
}
