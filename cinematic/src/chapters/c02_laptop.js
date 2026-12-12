import * as THREE from 'three';
import { ease, easeIO, seg, lerp, glowSprite, Spring } from '../core/kit.js';
import { makeLab, makeLaptopModel } from './lab.js';
import { makeHud } from './hud.js';

/* 02 — Your computer comes alive
   The filament of light from the title arrives as a single point in a dark workshop. It lands on the
   laptop's power key; the hallway's light strips ignite in sequence away from the desk (the room is
   revealed BY the event), the lid opens on its real hinge animation, and the Thozha HUD boots on screen.
   Pointer: the camera is a handheld rig on springs; the laptop lid has a little physical give. */
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020305'); scene.fog = new THREE.FogExp2('#03050a', 0.16);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.25;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 60);
  const lab = makeLab(scene, ctx); const D = lab.deskTop;
  const hud = makeHud(); ctx.shared = ctx.shared || {}; ctx.shared.hud = hud;
  let lap = null; makeLaptopModel(hud).then((l) => { lap = l; l.group.position.copy(D); l.group.rotation.y = 0; scene.add(l.group); });
  // lighting: a single overhead softbox (warm) + cool screen spill + strip practicals
  const key = new THREE.SpotLight('#ffe2c4', 0, 6, 0.55, 0.9, 1.5); key.position.set(D.x + 0.5, D.y + 1.8, D.z + 0.6); key.target.position.copy(D); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4; scene.add(key, key.target);
  const spill = new THREE.PointLight('#92aaff', 0, 1.6, 1.8); spill.position.set(D.x, D.y + 0.15, D.z + 0.1); scene.add(spill);
  const fill = new THREE.HemisphereLight('#3a4a7a', '#0a0806', 0); scene.add(fill);
  const rim = new THREE.SpotLight('#7f98ff', 0, 8, 0.6, 0.8, 1.4); rim.position.set(D.x - 1.2, D.y + 1.6, D.z - 1.5); rim.target.position.copy(D); scene.add(rim, rim.target);
  const spark = glowSprite('#cfdcff', 0.2, 1); scene.add(spark);
  const hz = new Spring(40, 10), hy = new Spring(40, 10);
  let booted = false, hinged = false;
  return {
    steps: 3, goals: [0.32, 0.66, 1], scene, camera, assets: ['laptop', 'hall'], kRate: 1.25,
    post: { bloom: 0.7, threshold: 0.75, radius: 0.6 },
    isReady: () => !!lap && lab.ready,
    copy: [
      { title: 'Your computer comes alive.', text: 'Thozha lives on your own machine. It hears you through the microphone and answers through the speakers.', pos: 'left' },
      { title: 'Open it, and it is already listening.', text: 'No app to launch, no window to find. The assistant is part of the desktop.', pos: 'left' },
      { title: 'The Thozha HUD.', text: 'A voice interface with live tasks, system status and a conversation log.', pos: 'left', badge: 'Laptop: 3D scan-quality model. Screen: illustrative recreation of the real desktop HUD.' },
    ],
    enter({ fromEnd }) { booted = fromEnd; hinged = fromEnd; },
    update({ t, dt, k, pointer, exit, enter }) {
      // phase A (k 0..0.32): spark descends, lands on the key; room ignites outward
      const land = ctx.reduced ? 1 : ease(seg(t, 0, 2.2));
      const lit = Math.max(seg(k, 0.05, 0.32), ctx.reduced ? 1 : seg(t, 1.6, 4.2) * 0.999);
      const open = ease(seg(k, 0.36, 0.64)), boot = seg(k, 0.6, 1);
      if (open > 0.05 && !hinged) { hinged = true; ctx.audio.play('hinge'); }
      if (boot > 0.15 && !booted) { booted = true; ctx.audio.play('boot'); }
      spark.position.set(lerp(D.x, D.x + 0.06, land), lerp(D.y + 1.2, D.y + 0.03, land), lerp(D.z + 0.6, D.z + 0.02, land));
      spark.scale.setScalar(lerp(0.4, 0.05, land) * (1 - open)); spark.material.opacity = 0.55 * (1 - open);
      lab.strips.forEach((m, i) => { m.emissiveIntensity = 1.1 * ease(seg(lit, 0.0, 1)); });
      key.intensity = 3 * ease(lit); rim.intensity = 6 * ease(lit); fill.intensity = 0.15 * lit;
      scene.fog.density = lerp(0.3, 0.14, lit);
      spill.intensity = 1.2 * boot;
      if (lap) {
        const give = pointer.vy * 2; lap.setOpen(Math.min(1, open * 0.98 + Math.max(0, give) * 0.02));
        hud.st.power = ease(seg(boot, 0, 0.3)); hud.st.boot = seg(boot, 0.05, 1); hud.st.state = boot > 0.7 ? 'LISTENING' : 'INITIALISING';
        hud.st.level = 0.15 + 0.1 * Math.sin(t * 2); hud.st.transcript = ''; hud.st.reply = boot > 0.9 ? 'Ready when you are.' : ''; hud.st.tasks = [];
        hud.draw(t);
      }
      lab.haze.userData.tick(t);
      // camera: from above the spark (title continuity) -> low 3/4 product angle -> hero front
      hz.t = pointer.x; hy.t = pointer.y; const px = hz.step(dt), py = hy.step(dt);
      const a = easeIO(seg(k, 0, 0.5)), b = easeIO(seg(k, 0.5, 1));
      const narrow = camera.aspect < 1 ? 1.7 : 1;
      const p0 = new THREE.Vector3(D.x + 0.05, D.y + 0.9, D.z + 0.25), p1 = new THREE.Vector3(D.x + 0.42, D.y + 0.16, D.z + 0.42), p2 = new THREE.Vector3(D.x + 0.14, D.y + 0.24, D.z + 0.62);
      const pos = p0.clone().lerp(p1, a).lerp(p2, b);
      pos.sub(D).multiplyScalar(narrow).add(D);
      pos.x += px * 0.06; pos.y += py * 0.03 + Math.sin(t * 0.6) * 0.003; pos.z -= Math.max(0, exit) * 0.4 + Math.max(0, -enter) * 0.2;
      camera.position.copy(pos);
      const look = new THREE.Vector3(D.x + lerp(0.0, -0.04, b), D.y + lerp(0.0, 0.1, b), D.z - lerp(0, 0.05, b));
      // compose the laptop to the right third on wide screens (caption sits left)
      if (camera.aspect > 1.2) look.x -= 0.1 * (0.5 + 0.5 * a);
      camera.lookAt(look); camera.fov = 34 - b * 4 + Math.max(0, exit) * 20; camera.updateProjectionMatrix();
    },
  };
}
