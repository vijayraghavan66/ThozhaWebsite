// Prints a compact structural summary of GLB files (nodes, meshes, morphs, skins, animations, materials).
// Usage: node scripts/inspect-glb.mjs public/models/*.glb
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f), len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len).toString());
  const acc = j.accessors || [];
  let tris = 0;
  (j.meshes || []).forEach((m) => m.primitives.forEach((p) => { const n = p.indices != null ? acc[p.indices].count : acc[p.attributes.POSITION].count; tris += n / 3; }));
  console.log(`\n== ${f}  ${(b.length / 1e6).toFixed(2)} MB  tris≈${Math.round(tris)}`);
  console.log(' meshes:', (j.meshes || []).map((m) => `${m.name}[${m.primitives.length}${m.primitives[0].targets ? ' morph' + m.primitives[0].targets.length : ''}]`).join(', '));
  console.log(' materials:', (j.materials || []).map((m) => m.name).join(', '));
  (j.skins || []).forEach((s, i) => console.log(` skin${i}: ${s.joints.length} joints:`, s.joints.map((k) => j.nodes[k].name).join(',').slice(0, 900)));
  (j.animations || []).forEach((a) => console.log(' anim:', a.name, a.channels.length, 'ch; targets', [...new Set(a.channels.map((c) => j.nodes[c.target.node].name))].slice(0, 12).join(',')));
  const meshNodes = j.nodes.filter((n) => n.mesh != null).map((n) => n.name);
  console.log(' meshNodes:', meshNodes.slice(0, 40).join(', '));
}
