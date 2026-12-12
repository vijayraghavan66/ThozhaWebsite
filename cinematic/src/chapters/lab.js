import * as THREE from 'three';
import { instanceGLB } from '../core/assets.js';
import { studioFloor, haze, roughTex } from '../core/kit.js';

/* The Lab: the physical world of chapters 2-3. The downloaded Sci-Fi Hallway (CC BY, see ASSETS.md) is
   re-surfaced: its bright white panels become dark anodised gunmetal, painted parts become deep graphite,
   and its emissive strips become the only practical light sources (cool periwinkle), so the space reads
   as a night-time workshop rather than a white corridor. A desk of black walnut + brushed steel holds
   the laptop. Returns handles for chapters to animate. */
export function makeLab(scene, ctx, { deskAt = new THREE.Vector3(0.5, 0, -1.2) } = {}) {
  const lab = { hall: null, strips: [], desk: new THREE.Group(), ready: false };
  const floor = studioFloor(-0.262, 18, '#07080b', 0.42, 10); scene.add(floor);
  instanceGLB('hall').then(({ scene: h }) => {
    h.traverse((o) => {
      if (!o.isMesh) return; o.receiveShadow = false; o.castShadow = false;
      const n = o.material.name || '';
      const m = o.material.clone();
      if (n.startsWith('1emm')) { m.emissive = new THREE.Color('#7f98ff'); m.emissiveIntensity = 2.2; m.color.set('#000'); lab.strips.push(m); }
      else if (n.startsWith('1Metal.')) { m.color.set('#1b1f26'); m.metalness = 0.85; m.roughness = 0.42; m.roughnessMap = roughTex(); }
      else if (n.startsWith('1Metal_painted')) { m.color.set('#0e1116'); m.roughness = 0.6; }
      else if (n.startsWith('1Plastic')) { m.color.set('#2a2722'); m.roughness = 0.55; }
      else if (n.startsWith('1Glass')) { m.color.set('#0a1222'); m.roughness = 0.08; m.metalness = 0.9; }
      else if (n.startsWith('1Rubber')) { m.color.set('#050506'); }
      m.envMapIntensity = 0.35; o.material = m;
    });
    scene.add(h); lab.hall = h; lab.ready = true;
  });
  // desk: walnut top with steel frame
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.8), new THREE.MeshPhysicalMaterial({ color: '#1c120c', roughness: 0.55, roughnessMap: roughTex(), clearcoat: 0.2, clearcoatRoughness: 0.5, envMapIntensity: 0.12 }));
  top.position.y = 0.5; top.castShadow = top.receiveShadow = true; lab.desk.add(top);
  const steel = new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 1, roughness: 0.32 });
  [[-0.74, -0.34], [0.74, -0.34], [-0.74, 0.34], [0.74, 0.34]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.76, 0.035), steel); l.position.set(x, 0.1, z); l.castShadow = true; lab.desk.add(l); });
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.004, 0.006), new THREE.MeshBasicMaterial({ color: '#92aaff', toneMapped: false })); lip.position.set(0, 0.48, 0.401); lab.desk.add(lip);
  lab.desk.position.copy(deskAt); lab.desk.position.y = -0.262; scene.add(lab.desk);
  lab.deskTop = new THREE.Vector3(deskAt.x, -0.262 + 0.52, deskAt.z);
  const hz = haze(ctx.quality() === 'high' ? 380 : 140, [4, 2.8, 6], '#a9b8ff', 0.012, 0.25, 8); hz.position.set(deskAt.x, -0.26, deskAt.z); scene.add(hz); lab.haze = hz;
  return lab;
}

/* The real MacBook model (CC BY, timblewee). Normalised to 30 cm wide, screen material swapped for the HUD. */
export async function makeLaptopModel(hud) {
  const { scene: m, animations } = await instanceGLB('laptop');
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
  const s = 0.304 / Math.max(size.x, size.z); m.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(m), c = box2.getCenter(new THREE.Vector3());
  m.position.set(-c.x, -box2.min.y, -c.z);
  const wrap = new THREE.Group(); wrap.add(m);
  let screen = null;
  m.traverse((o) => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
    if (o.material.name === 'Material.002') { o.material = new THREE.MeshBasicMaterial({ map: hud.tex, toneMapped: false }); screen = o; }
    else { o.material = o.material.clone(); o.material.envMapIntensity = 1.1; }
  });
  hud.tex.flipY = false; hud.tex.needsUpdate = true;
  const mixer = new THREE.AnimationMixer(m); const action = mixer.clipAction(animations[0]); action.play(); action.paused = true;
  const glow = new THREE.RectAreaLight ? null : null;
  return { group: wrap, model: m, mixer, action, screen, setOpen(f) { action.time = 0.05 + f * 4.4; mixer.update(0); } };
}
