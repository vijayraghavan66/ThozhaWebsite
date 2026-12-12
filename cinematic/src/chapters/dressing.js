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
      // Only desk-level hero props cast real-time shadows; background dressing relies on the baked set lighting.
      m.castShadow = shadows && !low && o.hero !== false && (o.y || 0) > 0; m.receiveShadow = !low;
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
  ['circuit_board', -0.45, -0.25, 0.2, { y: 0.52, s: 0.45 }], // was foreground-filling in the ch2 close-up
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
/* Authored Blender sets are in real metres with the floor at y=0 (their static bbox includes sky/ground
   shells, so it must NOT be used as an anchor — that was the c12/c13 "props underground" bug). Kits below
   are authored in set coordinates directly. */
export function dressSet(scene, ctx, root, kit, { anchor = new THREE.Vector3(), floor = 0 } = {}) {
  return dressProps(scene, ctx, kit, { anchor, y: floor, scale: 1 });
}

/* Per-chapter kits in set metres (floor y=0). Sculta-authored mechanical parts are prefixed sc_
   (assets-src/sculta/*.sculta; exported GLBs are Y-up, front +z). Each kit is a purpose-built composition:
   it frames the hero action, keeps the camera corridor clear, and puts depth layers behind the subject. */
export const KITS = {
  // c09 parallel bench: four build stations against the wall (z -4.6), wall screen centre. Racks flank
  // the screen like a server room; cable trays overhead tie the stations together.
  bench: [
    ['sc_server_rack', -6.9, -4.0, 0, { hero: false }], ['sc_server_rack', -6.2, -4.0, 0, { hero: false }],
    ['sc_server_rack', 6.2, -4.0, 0, { hero: false }], ['sc_server_rack', 6.9, -4.0, 0, { hero: false }],
    ['sc_cable_tray', -3.0, -3.2, 0, { y: 3.1, hero: false }], ['sc_cable_tray', 3.0, -3.2, 0, { y: 3.1, hero: false }],
    ['circuit_board', -3.3, -1.0, 0.3, { y: 0.93 }], ['retro_multimeter', -1.0, -1.1, -0.4, { y: 0.93 }],
    ['desk_lamp_arm_01', 4.1, -1.5, -2.2, { y: 0.84 }], ['industrial_microscope', 2.4, -1.4, 0.3, { y: 0.84 }],
    ['industrial_storage_cart', -5.4, -1.2, 0.5, { hero: false }], ['drawer_cabinet', 5.3, -1.6, -0.4, { hero: false }],
  ],
  // c12 inspection bay: test bench between two scanner gantries (x -1.75, 3.5). A Sculta robot arm services
  // the bench, instrumentation rack and power distribution at the back, security camera watching.
  verify: [
    ['sc_robot_arm', 1.0, -1.6, Math.PI - 0.5], ['sc_server_rack', -3.4, -2.6, 0.25, { hero: false }],
    ['steel_frame_shelves_02', 5.0, -2.4, -0.3, { hero: false }], ['retro_multimeter', 5.0, -2.3, -0.3, { y: 0.95, hero: false }],
    ['power_box_01', -0.2, -3.2, 0, { y: 1.1, hero: false }], ['modular_electric_cables', 0.6, -3.3, 0, { y: 1.6, hero: false }],
    ['security_camera_01', 4.6, -2.9, -0.8, { y: 2.6, hero: false }], ['sc_cable_tray', 0.9, -1.6, 0, { y: 2.8, hero: false }],
  ],
  // c13 workshop: the recorder desk (x -1.5..1.3, y ~0.95). Craft bench left, tool wall behind, drill press right.
  workshop: [
    ['metal_tool_chest', -3.1, -1.4, 0.5, { hero: false }], ['bench_vice_01', -3.1, -1.4, 0.5, { y: 0.95, hero: false }],
    ['steel_frame_shelves_02', -0.2, -2.6, 0, { hero: false }], ['chemistry_set', -0.2, -2.5, 0, { y: 0.62, hero: false }],
    ['drill_press_01', 3.0, -1.6, -0.6, { hero: false }], ['tool_cart', 2.3, 0.9, -1.0, { hero: false }],
    ['desk_lamp_arm_01', 1.6, -0.3, -2.4, { y: 0.92 }], ['mounted_fluorescent_lights', 0, -0.6, 0, { y: 3.0, hero: false }],
  ],
};
