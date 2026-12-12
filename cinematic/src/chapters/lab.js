import * as THREE from 'three';
import { instanceGLB } from '../core/assets.js';
import { haze, roughTex } from '../core/kit.js';
import { makeHall, mirrorFloor, FLOOR_Y } from './env_hall.js';
import { dressProps, LAB_LAYOUT } from './dressing.js';

/* The Lab: the one physical world of chapters 1-3. The downloaded Sci-Fi Hallway (CC BY, decimated in
   Blender, see ASSETS.md) is re-surfaced as a night-time facility: anodised gunmetal, graphite paint, and
   the emissive strips as the only practical light (with real PointLights at the strips). A walnut + steel
   console desk stands in it, on a planar-reflection resin floor. Chapters 1, 2 and 3 all use THIS set and
   the same desk position, so the title hall, the laptop reveal and the speaking scene are one continuous
   place. Returns handles for chapters to animate. */
export const DESK_AT = new THREE.Vector3(0.5, 0, -1.2);
export function makeLab(scene, ctx, { deskAt = DESK_AT, desk = true, mirror = true } = {}) {
  const kit = makeHall(scene, ctx);
  const lab = { hall: null, kit, strips: kit.strips, desk: new THREE.Group(), ready: false, floor: null };
  lab.floor = mirror ? mirrorFloor(scene, ctx, { y: FLOOR_Y, blur: 0.0035 }) : null;
  kit.ready0.then(() => { lab.hall = kit.group; lab.ready = true; });
  lab.setLit = (v) => kit.setLit(v);
  if (desk) {
    // console desk: walnut top with steel frame, a recessed light lip and a cable tray
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.8), new THREE.MeshPhysicalMaterial({ color: '#1c120c', roughness: 0.92, envMapIntensity: 0.06 }));
    top.position.y = 0.5; top.castShadow = top.receiveShadow = true; lab.desk.add(top);
    const steel = new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 1, roughness: 0.32 });
    [[-0.74, -0.34], [0.74, -0.34], [-0.74, 0.34], [0.74, 0.34]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.76, 0.035), steel); l.position.set(x, 0.1, z); l.castShadow = true; lab.desk.add(l); });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.03), steel); rail.position.set(0, -0.2, 0.34); lab.desk.add(rail);
    const rail2 = rail.clone(); rail2.position.z = -0.34; lab.desk.add(rail2);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.004, 0.006), new THREE.MeshBasicMaterial({ color: '#92aaff', toneMapped: false })); lip.position.set(0, 0.48, 0.401); lab.desk.add(lip);
    lab.lip = lip;
    lab.desk.position.copy(deskAt); lab.desk.position.y = FLOOR_Y; scene.add(lab.desk);
    // Production desk: Poly Haven CC0 metal office desk with the darkened PBR grade from the Blender hero
    // (assets-src/blender/hero_laptop.py). Replaces the placeholder box desk once loaded; top kept at 0.52.
    instanceGLB('hero_desk_set').then(({ scene: s }) => {
      const fl = s.getObjectByName('floor'); if (fl) fl.removeFromParent();
      const b = new THREE.Box3().setFromObject(s), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const k = Math.min(1, 1.6 / Math.max(sz.x, sz.z)), ky = 0.52 / sz.y;
      s.scale.set(k, ky, k); s.position.set(-c.x * k, -b.min.y * ky, -c.z * k);
      s.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.envMapIntensity = 0.35; o.material.color.multiply(new THREE.Color(0.22, 0.23, 0.25)); o.material.roughness = Math.max(0.6, o.material.roughness); } }); // Blender MULTIPLY/MapRange grade does not survive glTF export
      lab.desk.children.forEach((ch) => { if (ch !== lab.lip) ch.visible = false; });
      lab.lip.position.y = 0.5; lab.desk.add(s); lab.prodDesk = s;
    }).catch(() => {});
  }
  // Facility dressing: CC0 Poly Haven lab equipment, furniture, machinery and services (dressing.js)
  if (desk) lab.props = dressProps(scene, ctx, LAB_LAYOUT, { anchor: deskAt, y: FLOOR_Y });
  lab.deskTop = new THREE.Vector3(deskAt.x, FLOOR_Y + 0.52, deskAt.z);
  const hz = haze(ctx.quality() === 'high' ? 380 : 140, [4, 2.8, 6], '#a9b8ff', 0.012, 0.25, 8); hz.position.set(deskAt.x, FLOOR_Y, deskAt.z); scene.add(hz); lab.haze = hz;
  return lab;
}

/* The real MacBook model (CC BY, timblewee) with its Apple logo removed and an original Thozha mark (Tamil
   letter zha) inlaid (blender/build_laptop.py). Normalised to 30 cm wide, screen material swapped for the HUD. */
export async function makeLaptopModel(hud) {
  const { scene: m, animations } = await instanceGLB('laptop');
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
  const s = 0.304 / Math.max(size.x, size.z); m.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(m), c = box2.getCenter(new THREE.Vector3());
  m.position.set(-c.x, -box2.min.y, -c.z);
  const wrap = new THREE.Group(); wrap.add(m);
  let screen = null, mark = null;
  m.traverse((o) => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((mt) => {
      if (mt.name === 'Material.002') { screen = o; return new THREE.MeshBasicMaterial({ map: hud.tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); } // screen quad is coplanar with the bezel
      const c2 = mt.clone(); c2.envMapIntensity = 1.1;
      if (mt.name === 'ThozhaMark') { c2.metalness = 1; c2.roughness = 0.2; c2.color.set('#0a0c12'); c2.emissive = new THREE.Color('#92aaff'); c2.emissiveIntensity = 0; mark = c2; }
      // keycap material: broad, low-contrast specular (the scan's glossy keycaps shimmered under point lights)
      if (mt.name === 'PaletteMaterial004') { c2.roughness = 0.62; c2.metalness = 0.05; c2.envMapIntensity = 0.4; if ('specularIntensity' in c2) c2.specularIntensity = 0.5; }
      return c2;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  // Screen UVs are V-up. Flip via the UV transform, NOT tex.flipY: UNPACK_FLIP_Y on a 30 Hz canvas upload forces
  // Chrome's CPU flip path (profiled: ch1-3 p95 30 ms -> ~8 ms with the laptop hidden).
  hud.tex.flipY = false; hud.tex.repeat.set(1, -1); hud.tex.offset.set(0, 1); hud.tex.needsUpdate = true;
  const mixer = new THREE.AnimationMixer(m); const action = mixer.clipAction(animations[0]); action.play(); action.paused = true;
  return { group: wrap, model: m, mixer, action, screen, mark, setMark(v) { if (mark) mark.emissiveIntensity = v; }, setOpen(f) { action.time = 0.05 + f * 4.4; mixer.update(0); } };
}
