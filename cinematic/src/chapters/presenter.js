import * as THREE from 'three';
import { instanceGLB } from '../core/assets.js';
import { damp } from '../core/kit.js';

/* Renderpeople Carla / Eric (CC BY via Sketchfab, see ASSETS.md) driven procedurally.
   The scans ship without facial blendshapes. If the loaded GLB carries authored morph targets (names
   jawOpen, mouthWide, mouthNarrow, lipsClosed, blinkL/R; made by blender/make_visemes.py) they are driven
   directly; otherwise lip sync falls back to bones. The skeleton has jaw, mouth corner, eyelid and eyebrow
   joints, so the bone fallback drives: jaw rotation from the low-band speech envelope (open vowels)
   and mouth-corner spread from the high-band envelope (fricatives / "ee"), both pre-analysed offline from
   the actual audio (scripts/make-visemes.mjs). On top: breathing, blinking, saccades, weight shift, head
   follow and talking gestures, all layered as small rotations relative to the bind pose. */
const B = (name) => (o) => o.isBone && o.name.replace(/_\d+$/, '') === name;
export async function makePresenter(which = 'm', { height = 1.75 } = {}) {
  const { scene: root } = await instanceGLB(which === 'f' ? 'presenter_f' : 'presenter_m');
  const bones = {}; const find = (n) => { let r = null; root.traverse((o) => { if (!r && B(n)(o)) r = o; }); return r; };
  ['hip', 'spine_01', 'spine_02', 'spine_03', 'neck', 'head', 'jaw', 'mouth_l', 'mouth_r', 'eyelid_l', 'eyelid_r', 'eyebrow_l', 'eyebrow_r', 'eye_l', 'eye_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'shoulder_l', 'shoulder_r'].forEach((n) => (bones[n] = find(n)));
  const bind = {}; for (const k in bones) if (bones[k]) bind[k] = { q: bones[k].quaternion.clone(), p: bones[k].position.clone() };
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const m = o.material; m.envMapIntensity = 0.7; m.roughness = Math.max(0.55, m.roughness ?? 0.6); m.metalness = 0; } });
  root.updateMatrixWorld(true);
  // skin: physical material with sheen (peach fuzz), faint clearcoat oil and a warm subsurface wrap at the terminator
  root.traverse((o) => {
    if (!o.isMesh || !/skin|body|face|head/i.test(o.material.name || o.name)) return;
    const s = o.material, p = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(p, s); p.defines = { STANDARD: '', PHYSICAL: '' };
    Object.assign(p, { sheen: 0.35, sheenRoughness: 0.6, clearcoat: 0.06, clearcoatRoughness: 0.45, roughness: 0.58, envMapIntensity: 0.6 });
    p.sheenColor = new THREE.Color('#ffd2bd');
    p.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.11,.035,.02) * (1. - saturate(dot(normal, normalize(vViewPosition))));'); };
    p.customProgramCacheKey = () => 'thozha-skin'; o.material = p;
  });
  // authored visemes (shape keys exported as morph targets), if present
  const morph = { meshes: [] }; root.traverse((o) => { if (o.isMesh && o.morphTargetDictionary) { const d = o.morphTargetDictionary; if (d.jawOpen !== undefined) morph.meshes.push(o); } });
  const hasMorph = morph.meshes.length > 0;
  const setMorph = (name, v) => { for (const m of morph.meshes) { const i = m.morphTargetDictionary[name]; if (i !== undefined) m.morphTargetInfluences[i] = v; } };
  const box = new THREE.Box3().setFromObject(root), h = box.max.y - box.min.y; const s = height / h; root.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(root); const c = box2.getCenter(new THREE.Vector3()); root.position.set(-c.x, -box2.min.y, -c.z);
  const group = new THREE.Group(); group.add(root);
  root.updateMatrixWorld(true);
  /* Arm relax: the scans are in A-pose. Compute, per arm, the local rotation that swings the upper arm
     from its bind direction to a relaxed direction (down, slightly forward/out) in world space. */
  const relax = {};
  for (const side of ['l', 'r']) {
    const ua = bones['upperarm_' + side], la = bones['lowerarm_' + side]; if (!ua || !la) continue;
    const a = ua.getWorldPosition(new THREE.Vector3()), b = la.getWorldPosition(new THREE.Vector3());
    const cur = b.clone().sub(a).normalize(); const tgt = new THREE.Vector3(Math.sign(cur.x) * 0.16, -1, 0.06).normalize();
    const qW = new THREE.Quaternion().setFromUnitVectors(cur, tgt);
    const pq = ua.parent.getWorldQuaternion(new THREE.Quaternion()), uq = ua.getWorldQuaternion(new THREE.Quaternion());
    // local delta d such that parent * (bind * d) = qW * parent * bind
    const d = uq.clone().invert().multiply(qW).multiply(uq); relax[side] = d; void pq;
  }
  const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  const st = { lips: 0, wide: 0, narrow: 0, blink: 0, nextBlink: 1.5, jaw: 0, spread: 0, gaze: new THREE.Vector2(), nextSac: 0.5, look: new THREE.Vector2(), gesture: 0 };
  const rot = (k, x = 0, y = 0, z = 0) => { const b = bones[k]; if (!b) return; tmpE.set(x, y, z); tmpQ.setFromEuler(tmpE); b.quaternion.copy(bind[k].q).multiply(tmpQ); };
  const api = {
    group, root, bones, height, hasMorph,
    mouthWorld(out) { const a = bones.mouth_l, b = bones.mouth_r; if (a && b) { a.getWorldPosition(out); const t2 = new THREE.Vector3(); b.getWorldPosition(t2); out.add(t2).multiplyScalar(0.5); } else bones.head?.getWorldPosition(out); return out; },
    // calibration of arm-down pose (scan rest pose is an A-pose): angle about each upper arm's local axis
    armDown: { axis: 'z', l: 0, r: 0 },
    update(t, dt, { open = 0, spread = 0, talk = 0, lookAt = null, energy = 1 } = {}) {
      // blink: fast close (70 ms), slower open (150 ms), random interval 2-5 s, double blinks sometimes
      st.nextBlink -= dt; if (st.nextBlink <= 0) { st.blink = 1; st.nextBlink = 2 + Math.random() * 3.2; if (Math.random() < 0.15) st.nextBlink = 0.25; }
      st.blink = Math.max(0, st.blink - dt / 0.22); const lid = st.blink > 0.68 ? (1 - st.blink) / 0.32 : st.blink / 0.68;
      st.jaw = damp(st.jaw, open, 28, dt); st.spread = damp(st.spread, spread, 22, dt);
      st.nextSac -= dt; if (st.nextSac <= 0) { st.nextSac = 0.4 + Math.random() * 1.8; st.gaze.set((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.06); }
      const br = Math.sin(t * 1.6) * 0.5 + 0.5; // breathing ~15 bpm
      const sway = Math.sin(t * 0.37) * 0.012 + Math.sin(t * 0.21) * 0.008;
      rot('hip', 0, sway * 0.6, sway * 0.5);
      rot('spine_01', -0.012 * br, -sway * 0.4, -sway * 0.3);
      rot('spine_02', -0.016 * br, 0, 0);
      rot('spine_03', -0.02 * br + 0.01 * talk * Math.sin(t * 2.3), 0, 0);
      st.look.x = damp(st.look.x, lookAt ? lookAt.x : 0, 3, dt); st.look.y = damp(st.look.y, lookAt ? lookAt.y : 0, 3, dt);
      const nod = talk * (Math.sin(t * 3.1) * 0.025 + Math.sin(t * 5.3) * 0.012) * energy;
      rot('neck', st.look.y * 0.3 + nod * 0.5, st.look.x * 0.3, 0);
      rot('head', st.look.y * 0.5 + nod + 0.012 * Math.sin(t * 0.8), st.look.x * 0.5 + 0.02 * Math.sin(t * 0.53), 0.015 * Math.sin(t * 0.41) + talk * 0.02 * Math.sin(t * 1.7));
      if (hasMorph) {
        // viseme blend from the two analysed speech bands: open vowels (lo) vs fricatives / "ee" (hi)
        const wide = st.spread * (1 - st.jaw * 0.35), narrow = Math.max(0, st.jaw - st.spread * 1.4) * 0.55;
        const closed = talk > 0 && st.jaw < 0.12 ? 1 : 0; st.lips = damp(st.lips, closed, 30, dt);
        st.wide = damp(st.wide, wide, 24, dt); st.narrow = damp(st.narrow, narrow, 24, dt);
        setMorph('jawOpen', Math.min(1, st.jaw * 1.15 * energy)); setMorph('mouthWide', Math.min(1, st.wide * 1.2)); setMorph('mouthNarrow', Math.min(1, st.narrow)); setMorph('lipsClosed', st.lips * 0.9);
        setMorph('blinkL', lid); setMorph('blinkR', lid);
        rot('jaw', 0, 0, -st.jaw * 0.05 * energy);
      } else {
        rot('jaw', 0, 0, -st.jaw * 0.2 * energy);
        ['mouth_l', 'mouth_r'].forEach((k, i) => { const b = bones[k]; if (!b) return; b.position.copy(bind[k].p); b.position.x += (i ? -1 : 1) * st.spread * 0.6; });
      }
      rot('eyelid_l', 0, 0, lid * 0.5); rot('eyelid_r', 0, 0, lid * 0.5);
      rot('eye_l', st.gaze.y, st.gaze.x, 0); rot('eye_r', st.gaze.y, st.gaze.x, 0);
      rot('eyebrow_l', 0, 0, talk * 0.04 * Math.sin(t * 2.1)); rot('eyebrow_r', 0, 0, talk * 0.04 * Math.sin(t * 2.1 + 0.4));
      // arms: bring A-pose down to relaxed sides; talking adds a forearm gesture on the dominant hand
      const g = talk * energy * (0.5 + 0.5 * Math.sin(t * 1.3));
      for (const side of ['l', 'r']) { const ua = bones['upperarm_' + side]; if (!ua || !relax[side]) continue; ua.quaternion.copy(bind['upperarm_' + side].q).multiply(relax[side]); }
      // forearm bend about the elbow: measured hinge axis is local X/Z depending on rig; small values keep it safe
      const bend = (k, v) => { const b = bones[k]; if (!b) return; tmpE.set(0, 0, v); tmpQ.setFromEuler(tmpE); b.quaternion.copy(bind[k].q).multiply(tmpQ); };
      bend('lowerarm_r', -(0.18 + g * 0.5 + 0.02 * br)); bend('lowerarm_l', 0.12 + 0.02 * br + g * 0.15);
    },
  };
  return api;
}
