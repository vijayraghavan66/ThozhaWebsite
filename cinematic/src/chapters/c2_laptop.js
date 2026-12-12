import * as THREE from 'three';
import { ease, seg, wetFloor, makeLaptop, makeScreen, lerp } from '../common.js';

export function build({ env, shared }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#07090d'); scene.fog = new THREE.Fog('#07090d', 8, 26); scene.environment = env; scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const screen = shared.screen, lap = makeLaptop(screen); lap.group.position.y = 0.06; scene.add(lap.group);
  scene.add(wetFloor(0));
  // studio: large soft strips (cool + warm), top softbox
  const strip = (c, i, x, y, z) => { const l = new THREE.RectAreaLight(c, i, 1.2, 7); l.position.set(x, y, z); l.lookAt(0, 0.6, 0); scene.add(l); };
  strip('#9db4ff', 14, -4.5, 2.5, 1.5); strip('#ffd2a1', 9, 4.8, 2.2, 1); strip('#ffffff', 8, 0, 5, -2);
  const key = new THREE.SpotLight('#fff', 90, 20, 0.45, 0.8, 1.6); key.position.set(2, 6, 5); key.target.position.set(0, 0.5, 0); scene.add(key, key.target);
  return {
    steps: 2, goals: [0.42, 1], scene, camera, lap,
    enter() { screen.st.status = 'WAKING'; },
    update(t, dt, P, k, pointer) {
      const asm = ease(seg(k, 0, 0.42)), open = ease(seg(k, 0.4, 0.78)), boot = ease(seg(k, 0.74, 1));
      lap.assemble(asm); lap.setOpen(open);
      screen.st.power = boot; screen.st.status = boot > 0.8 ? 'LISTENING' : boot > 0.1 ? 'STARTING' : 'STANDBY'; screen.st.listen = boot;
      screen.st.tasks = boot > 0.9 ? [{ label: 'nothing running', done: true }] : []; screen.st.transcript = boot > 0.9 ? 'Ready when you are.' : '';
      screen.draw(t);
      lap.glow.intensity = boot * 7;
      // pointer presses keys under the cursor on the keyboard plane
      lap.pressKeys(pointer.x * 1.6, pointer.y * -0.6 + 0.2, asm * (0.4 + 0.6 * (Math.sin(t * 5) > 0.2 ? 1 : 0.4)) * (Math.abs(pointer.x) < 0.9 && open > 0.9 ? 1 : 0.0));
      lap.group.rotation.y = pointer.x * 0.22 - 0.28 + (1 - asm) * 0.9; lap.group.rotation.x = pointer.y * -0.03;
      camera.position.set(lerp(-2.2, 0.4, open), lerp(2.6, 2.1, open) + pointer.y * 0.2, lerp(7.5, 6.3, open + boot * 0.4)); camera.lookAt(camera.aspect > 1.2 ? -1.3 : 0, lerp(0.4, 1.0, open), 0);
    },
  };
}
