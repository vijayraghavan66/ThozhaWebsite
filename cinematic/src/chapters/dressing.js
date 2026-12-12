import * as THREE from 'three';
import { instanceGLB, preload } from '../core/assets.js';

/* Asset-driven set dressing. Poly Haven CC0 props (scripts/fetch-polyhaven.mjs -> gltf-transform meshopt/webp,
   public/models/props/*.glb) are real-world metres; the lab is built at WORLD scale (desk top 0.52 = 0.76 m real).
   Each layout entry: [prop, x, z, rotY, opts]. Coordinates are relative to an anchor (usually the desk).
   Props get a cool darkening grade so they sit in the night-time facility instead of reading as catalogue renders. */
export const WORLD = 0.68;
const GRADE = new THREE.Color(0.62, 0.66, 0.74);

export function dressProps(scene, ctx, layout, { anchor = new THREE.Vector3(), y = 0, scale = WORLD, grade = GRADE, env = 0.5, shadows = true } = {}) {
  const group = new THREE.Group(); group.position.copy(anchor); group.position.y = y; scene.add(group);
  const low = ctx && ctx.quality && ctx.quality() !== 'high';
  const list = low ? layout.filter((e) => !(e[4] && e[4].hero === false)) : layout;
  preload([...new Set(list.map((e) => `props/${e[0]}`))]);
  const ready = Promise.all(list.map(([name, x, z, r = 0, o = {}]) => instanceGLB(`props/${name}`).then(({ scene: s }) => {
    const k = scale * (o.s || 1);
    s.scale.setScalar(k); s.rotation.y = r;
    if (o.rx) s.rotation.x = o.rx;
    s.position.set(x, o.y || 0, z);
    s.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = shadows && !low; m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mt) => { if (mt.userData.graded) return; mt.userData.graded = true; mt.color && mt.color.multiply(grade); mt.envMapIntensity = env; });
    });
    group.add(s); return s;
  }).catch(() => null)));
  return { group, ready };
}

/* The facility layout around the console desk (desk at origin, camera looks roughly toward -z from +z).
   Back wall: steel shelving with instruments, cabinets, pipe runs and ducting overhead. Flanks: tool cart,
   welding cart, drill press, storage cart. Desk top: microscope, multimeter, circuit board, arm lamp, vice. */
export const LAB_LAYOUT = [
  // on the desk (desk top at 0.52 world -> prop y = 0.52)
  ['industrial_microscope', -0.58, -0.12, 0.5, { y: 0.52 }],
  ['retro_multimeter', 0.5, 0.12, -0.4, { y: 0.52 }],
  ['circuit_board', -0.28, 0.18, 0.2, { y: 0.52 }],
  ['desk_lamp_arm_01', 0.66, -0.26, -2.2, { y: 0.52 }],
  // back wall
  ['steel_frame_shelves_02', -1.25, -1.15, 0],
  ['steel_frame_shelves_02', 1.45, -1.15, 0, { hero: false }],
  ['chemistry_set', -1.25, -1.05, 0, { y: 0.62 }],
  ['power_box_01', 0.15, -1.32, 0, { y: 0.9 }],
  ['utility_box_02', 0.6, -1.32, 0, { y: 0.55, hero: false }],
  ['drawer_cabinet', 0.15, -1.1, 0],
  ['modular_industrial_pipes_01', 0, -1.45, 0, { y: 1.6, hero: false }],
  ['modular_airduct_rectangular_01', 0, -0.4, Math.PI / 2, { y: 2.15, hero: false }],
  ['mounted_fluorescent_lights', 0, 0.1, 0, { y: 2.3, hero: false }],
  ['security_camera_01', 1.6, -1.2, -0.7, { y: 1.9, hero: false }],
  ['modular_electric_cables', -0.6, -1.4, 0, { y: 1.2, hero: false }],
  // flanks
  ['tool_cart', -1.55, 0.25, 1.2],
  ['metal_tool_chest', 1.7, -0.3, -1.4],
  ['bench_vice_01', 1.7, -0.3, -1.4, { y: 0.62, hero: false }],
  ['portable_welding_cart', -1.9, -0.6, 0.6, { hero: false }],
  ['drill_press_01', 2.05, 0.55, -1.9, { hero: false }],
  ['industrial_storage_cart', -2.0, 1.1, 1.6, { hero: false }],
];

/* Dress an authored Blender set: anchor the kit at the set's floor centre, push props toward its back half. */
export function dressSet(scene, ctx, root, kit, { scale = WORLD, back = 0.35 } = {}) {
  const b = new THREE.Box3().setFromObject(root), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
  const a = new THREE.Vector3(c.x, 0, c.z - sz.z * back * 0.5);
  return dressProps(scene, ctx, kit, { anchor: a, y: b.min.y, scale });
}

/* Smaller per-chapter kits reused by the other set builders. */
export const KITS = {
  workshop: [
    ['tool_cart', -1.4, -0.6, 0.8], ['drill_press_01', 1.6, -0.8, -0.6], ['metal_tool_chest', 1.2, 0.6, -1.6],
    ['steel_frame_shelves_02', -0.4, -1.6, 0], ['bench_vice_01', 1.2, 0.6, -1.6, { y: 0.62 }], ['portable_welding_cart', -1.8, 0.7, 1.4, { hero: false }],
  ],
  verify: [
    ['industrial_microscope', -0.5, -0.2, 0.4, { y: 0.52 }], ['retro_multimeter', 0.4, 0.1, -0.3, { y: 0.52 }],
    ['steel_frame_shelves_02', -1.6, -1.4, 0.3], ['power_box_01', 1.4, -1.5, -0.3, { y: 0.9 }], ['security_camera_01', 1.5, -1.4, -0.7, { y: 1.9, hero: false }],
  ],
  bench: [
    ['circuit_board', -0.2, 0.1, 0.3, { y: 0.52 }], ['desk_lamp_arm_01', 0.55, -0.2, -2.0, { y: 0.52 }],
    ['drawer_cabinet', -1.2, -0.9, 0.4], ['industrial_storage_cart', 1.5, -0.9, -0.5, { hero: false }],
  ],
};
