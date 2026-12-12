import * as THREE from 'three';
import { ease, easeIO, seg, lerp, glowSprite, Spring } from '../core/kit.js';
import { makeLab, makeLaptopModel, DESK_AT } from './lab.js';
import { makeHud } from './hud.js';

/* 02 — Your computer comes alive
   The filament of light from the title (chapter 1 is the same hall) arrives as a single point in the dark
   facility. It lands on the closed laptop and wakes the Thozha mark on the lid; the hallway's light strips
   and practical lights ignite as a wavefront travelling outward from the desk (the room is revealed BY the
   event, not before it), the lid opens on its real hinge animation, and the Thozha HUD boots on screen.
   Pointer: the camera is a handheld rig on springs; the laptop lid has a little physical give. */
export const LAP_ROT = 0.6; // shared with chapter 3 so the laptop does not change pose between chapters
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020305'); scene.fog = new THREE.FogExp2('#04060c', 0.1);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.22;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 60);
  const lab = makeLab(scene, ctx); const D = lab.deskTop; lab.kit.origin.copy(D); lab.setLit(0);
  const hud = makeHud(); ctx.shared = ctx.shared || {}; ctx.shared.hud = hud;
  let lap = null; makeLaptopModel(hud).then((l) => { lap = l; l.group.position.copy(D); l.group.rotation.y = LAP_ROT; scene.add(l.group); });
  // lighting: one warm overhead softbox on the desk + cool screen spill; the hall's own practicals do the rest
  const key = new THREE.SpotLight('#ffe2c4', 0, 6, 0.5, 0.9, 1.5); key.position.set(D.x + 0.5, D.y + 1.8, D.z + 0.6); key.target.position.copy(D); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4; scene.add(key, key.target);
  const spill = new THREE.PointLight('#92aaff', 0, 1.4, 2); spill.position.set(D.x, D.y + 0.3, D.z + 0.25); scene.add(spill);
  const fill = new THREE.HemisphereLight('#3a4a7a', '#0a0806', 0); scene.add(fill);
  const rim = new THREE.SpotLight('#7f98ff', 0, 8, 0.6, 0.8, 1.4); rim.position.set(D.x - 1.2, D.y + 1.6, D.z - 1.5); rim.target.position.copy(D); scene.add(rim, rim.target);
  const spark = glowSprite('#cfdcff', 0.2, 1); scene.add(spark);
  const hz = new Spring(40, 10), hy = new Spring(40, 10);
  let booted = false, hinged = false;
  const V = { p: new THREE.Vector3(), l: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
  return {
    steps: 3, goals: [0.32, 0.66, 1], scene, camera, assets: ['laptop', 'hall'], kRate: 1.25,
    post: { grade: { sh: [0.92, 0.97, 1.1], hi: [1.05, 1.0, 0.94], sat: 0.95, haze: [0.2, 0.3, 0.6] }, bloom: 0.7, threshold: 0.75, radius: 0.6 },
    isReady: () => !!lap && lab.ready,
    dispose: () => lab.floor?.dispose(),
    copy: [
      { title: 'Your computer comes alive.', text: 'Thozha lives on your own machine. It hears you through the microphone and answers through the speakers.', pos: 'left' },
      { title: 'Open it, and it is already listening.', text: 'No app to launch, no window to find. The assistant is part of the desktop.', pos: 'left' },
      { title: 'The Thozha HUD.', text: 'A voice interface with live tasks, system status and a conversation log.', pos: 'left', badge: 'Laptop: 3D scan-quality model, Thozha mark in place of the original badge. Screen: illustrative recreation of the real desktop HUD.' },
    ],
    enter({ fromEnd }) { booted = fromEnd; hinged = fromEnd; },
    update({ t, dt, k, pointer, exit, enter }) {
      // phase A (k 0..0.32): spark descends onto the mark; the room ignites as a wavefront out from the desk
      const land = ctx.reduced ? 1 : ease(seg(t, 0, 2.2));
      const lit = Math.max(seg(k, 0.05, 0.34), ctx.reduced ? 1 : seg(t, 2.0, 5.4) * 0.999);
      const open = ease(seg(k, 0.36, 0.64)), boot = seg(k, 0.6, 1);
      if (open > 0.05 && !hinged) { hinged = true; ctx.audio.play('hinge'); }
      if (boot > 0.15 && !booted) { booted = true; ctx.audio.play('boot'); }
      spark.position.set(lerp(D.x + 0.05, D.x + Math.sin(LAP_ROT) * 0.0, land), lerp(D.y + 1.1, D.y + 0.016, land), lerp(D.z + 0.4, D.z, land));
      spark.scale.setScalar(lerp(0.4, 0.05, land) * (1 - open)); spark.material.opacity = 0.55 * (1 - open);
      lab.setLit(ease(lit)); lab.haze.userData.tick(t);
      key.intensity = 3 * ease(lit); rim.intensity = 6 * ease(lit); fill.intensity = 0.12 * lit;
      scene.fog.density = lerp(0.3, 0.09, lit);
      spill.intensity = 0.35 * boot;
      if (lap) {
        const give = pointer.vy * 2; lap.setOpen(Math.min(1, open * 0.98 + Math.max(0, give) * 0.02));
        lap.setMark(land * (1 - open * 0.7) * (0.8 + 0.2 * Math.sin(t * 3)) * 0.9);
        hud.st.power = ease(seg(boot, 0, 0.3)); hud.st.boot = seg(boot, 0.05, 1); hud.st.state = boot > 0.7 ? 'LISTENING' : 'INITIALISING';
        hud.st.level = 0.15 + 0.1 * Math.sin(t * 2); hud.st.transcript = ''; hud.st.reply = boot > 0.9 ? 'Ready when you are.' : ''; hud.st.tasks = [];
        hud.draw(t);
      }
      // camera: wide in the hall (continuing chapter 1) -> low 3/4 product angle -> hero front, whole laptop in frame
      hz.t = pointer.x; hy.t = pointer.y; const px = hz.step(dt), py = hy.step(dt);
      const a = easeIO(seg(k, 0, 0.5)), b = easeIO(seg(k, 0.5, 1));
      const portrait = camera.aspect < 1, narrow = portrait ? 2.1 : 1;
      V.a.set(D.x + 0.45, D.y + 0.5, D.z + 2.2); V.b.set(D.x + 0.5, D.y + 0.2, D.z + 0.8); V.c.set(D.x + 0.14, D.y + 0.26, D.z + 0.8);
      const pos = V.p.copy(V.a).lerp(V.b, a).lerp(V.c, b);
      if (portrait) pos.sub(D).multiplyScalar(lerp(1, narrow, a)).add(D);
      pos.x += px * 0.06; pos.y += py * 0.03 + Math.sin(t * 0.6) * 0.003; pos.z -= Math.max(0, exit) * 0.7 + Math.max(0, -enter) * 0.2;
      camera.position.copy(pos);
      const look = V.l.set(D.x, D.y + lerp(0.2, 0.1, a), D.z).add(new THREE.Vector3(lerp(0, -0.02, b), 0, 0));
      // compose the laptop right of centre on wide screens (caption sits bottom-left)
      if (!portrait) look.x -= 0.1 * ease(seg(k, 0.1, 0.6));
      camera.lookAt(look); camera.fov = lerp(42, 32, a) - b * 2 + Math.max(0, exit) * 20; camera.updateProjectionMatrix();
      if (window.__cam) { camera.position.fromArray(window.__cam); camera.lookAt(...window.__cam.slice(3, 6)); camera.fov = window.__cam[6] || 40; camera.updateProjectionMatrix(); } // DBG
    },
  };
}
