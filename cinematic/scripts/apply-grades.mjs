// One-shot: inject per-environment colour grades into each chapter's post opts (idempotent).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const G = {
  c01: '{ sh: [0.92, 0.97, 1.1], hi: [1.04, 1.0, 0.95], sat: 0.92, haze: [0.2, 0.3, 0.6] }', // night lab, cool fill / warm practicals
  c02: '{ sh: [0.92, 0.97, 1.1], hi: [1.05, 1.0, 0.94], sat: 0.95, haze: [0.2, 0.3, 0.6] }',
  c03: '{ sh: [0.93, 0.98, 1.08], hi: [1.05, 1.0, 0.94], sat: 0.95, haze: [0.2, 0.3, 0.6] }',
  c04: '{ sh: [0.98, 0.92, 1.12], hi: [0.98, 1.02, 1.06], sat: 1.05, haze: [0.35, 0.2, 0.7] }', // neural: violet depths
  c05: '{ sh: [0.9, 1.0, 1.04], hi: [1.06, 1.0, 0.9], sat: 0.9, haze: [0.2, 0.35, 0.4] }', // industrial teal / sodium amber
  c06: '{ sh: [0.95, 0.97, 1.02], hi: [1.08, 1.0, 0.88], sat: 0.9, haze: [0.4, 0.3, 0.2] }', // warm planning corner
  c07: '{ sh: [0.9, 1.0, 1.05], hi: [1.04, 1.0, 0.93], sat: 0.9, haze: [0.15, 0.35, 0.45] }',
  c08: '{ sh: [0.96, 0.97, 1.03], hi: [1.07, 1.0, 0.9], sat: 0.95, haze: [0.35, 0.28, 0.2] }',
  c09: '{ sh: [0.9, 0.99, 1.08], hi: [1.0, 1.01, 1.02], sat: 0.92, haze: [0.15, 0.3, 0.55] }', // ops room cyan
  c10: '{ sh: [0.92, 0.97, 1.1], hi: [1.04, 1.0, 0.95], sat: 0.95, haze: [0.2, 0.3, 0.6] }',
  c11: '{ sh: [0.95, 0.95, 1.05], hi: [1.08, 0.99, 0.88], sat: 0.95, haze: [0.4, 0.25, 0.25] }', // dusk
  c12: '{ sh: [0.9, 1.01, 1.03], hi: [1.0, 1.02, 0.98], sat: 0.88, haze: [0.15, 0.35, 0.35] }', // clinical
  c13: '{ sh: [0.95, 0.97, 1.02], hi: [1.08, 1.0, 0.88], sat: 0.92, haze: [0.4, 0.3, 0.2] }', // workshop tungsten
  c14: '{ sh: [0.94, 0.98, 1.05], hi: [1.03, 1.0, 0.97], sat: 0.9, haze: [0.25, 0.3, 0.4] }',
  c15: '{ sh: [0.94, 0.96, 1.06], hi: [1.09, 1.01, 0.88], sat: 1.0, haze: [0.5, 0.35, 0.2] }', // golden finale
};
for (const f of readdirSync('src/chapters').filter((f) => /^c\d\d_/.test(f))) {
  const p = `src/chapters/${f}`; let s = readFileSync(p, 'utf8'); const k = f.slice(0, 3);
  if (s.includes('post: { grade:')) continue;
  s = s.replace('post: { bloom', `post: { grade: ${G[k]}, bloom`); writeFileSync(p, s); console.log(f);
}
