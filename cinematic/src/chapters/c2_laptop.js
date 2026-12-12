import * as THREE from 'three';
import { ease, seg, lerp } from '../common.js';
import { loadGLB } from '../assets.js';

/* Real laptop (CC BY, timblewee) inside the real sci-fi hallway (CC BY, Seesha). The lid animation in the file is scrubbed by scroll. */
export function build({ env, shared }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070b'); scene.fog = new THREE.FogExp2('#070a10', 0.035); scene.environment = env; scene.environmentIntensity = 0.1;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
  const S = { laptop: null, hall: null, mixer: null, action: null, dur: 1, box: null };
  const rig = new THREE.Group(); rig.position.set(0.5, 0.56, -1.2); scene.add(rig);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.82, 0.85), new THREE.MeshPhysicalMaterial({ color: '#12151b', metalness: 0.8, roughness: 0.35, clearcoat: 0.6 })); desk.position.set(0.5, 0.15, -1.2); scene.add(desk);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: '#92aaff' })); edge.position.set(0.5, 0.565, -0.77); scene.add(edge);
  loadGLB('hall').then((g) => { S.hall = g.scene; scene.add(g.scene); S.box = new THREE.Box3().setFromObject(g.scene); window.__hallBox = S.box; console.log('hall bbox', JSON.stringify(S.box)); });
  loadGLB('laptop').then((g) => {
    const m = g.scene; S.laptop = m; rig.add(m); m.scale.setScalar(1.6); m.rotation.y = 0;
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material.name === 'Material.002') { o.material = new THREE.MeshBasicMaterial({ map: shared.screen.tex, toneMapped: false }); S.screenMesh = o; } } });
    shared.screen.tex.flipY = false;
    S.mixer = new THREE.AnimationMixer(m); S.action = S.mixer.clipAction(g.animations[0]); S.action.play(); S.action.paused = true; S.dur = g.animations[0].duration; window.__lap = S;
  });
  const key = new THREE.SpotLight('#cfdcff', 60, 30, 0.6, 0.8, 1.4); key.position.set(3, 6, 5); scene.add(key, key.target);
  const rim = new THREE.PointLight('#ffb36b', 30, 12, 1.6); rim.position.set(-3, 2, -2); scene.add(rim);
  return {
    steps: 2, goals: [0.1, 1], scene, camera, S,
    update(t, dt, P, k, pointer) {
      const open = ease(seg(k, 0.25, 0.8)), boot = ease(seg(k, 0.7, 1));
      if (S.mixer) { S.action.time = 0.05 + open * 4.4; S.mixer.update(0); }
      const sc = shared.screen.st; sc.power = boot; sc.status = boot > 0.8 ? 'LISTENING' : boot > 0.1 ? 'STARTING' : 'STANDBY'; sc.listen = boot; sc.transcript = boot > 0.9 ? 'Ready when you are.' : ''; sc.tasks = boot > 0.9 ? [{ label: 'nothing running', done: true }] : []; shared.screen.draw(t);
      const dolly = ease(seg(k, 0, 1)); rig.rotation.y = pointer.x * 0.1;
      camera.position.set(lerp(0.2, 0.62, dolly) + pointer.x * 0.12, lerp(1.25, 1.02, dolly) + pointer.y * 0.05, lerp(0.9, -0.15, dolly)); camera.lookAt(0.5, lerp(0.62, 0.84, dolly), -1.2);
    },
  };
}
