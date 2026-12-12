import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const seg = (x, a, b) => clamp01((x - a) / (b - a));
export const lerp = THREE.MathUtils.lerp;
export function rng(seed = 1) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function makeEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); return t;
}

/* soft radial sprite texture for glows */
export function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

export function wetFloor(y, size = 60, rough = 0.28) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshPhysicalMaterial({ color: '#0b0d12', metalness: 0.6, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.12 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; return m;
}

/* ---------- the Thozha desktop HUD, redrawn on a 2D canvas (illustrative recreation) ---------- */
export function makeScreen() {
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 800;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const g = cv.getContext('2d');
  const st = { power: 0, status: 'STANDBY', transcript: '', tasks: [], listen: 0 };
  function draw(t) {
    const W = 1280, H = 800; g.clearRect(0, 0, W, H);
    g.fillStyle = '#101216'; g.fillRect(0, 0, W, H);
    if (st.power < 0.02) { tex.needsUpdate = true; return; }
    g.globalAlpha = st.power;
    const grd = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 520); grd.addColorStop(0, 'rgba(146,170,255,.12)'); grd.addColorStop(1, 'rgba(16,18,22,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // arc core
    const cx = W / 2, cy = H / 2 - 20;
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = `rgba(146,170,255,${0.75 - i * 0.14})`; g.lineWidth = 3 - i * 0.5; const r = 70 + i * 34;
      g.beginPath(); for (let a = 0; a < 6.3; a += 0.02) { const k = 1 + st.listen * 0.06 * Math.sin(a * (3 + i) + t * (1.6 + i * 0.4)); const x = cx + Math.cos(a) * r * k, y = cy + Math.sin(a) * r * k; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
    }
    g.strokeStyle = '#e8bd83'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 58, t * 1.2, t * 1.2 + 2.2); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 10 + st.listen * 4, 0, 7); g.fill();
    // panels
    const panel = (x, y, w, h, title) => { g.fillStyle = '#171a20'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(146,170,255,.28)'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); g.fillStyle = '#92aaff'; g.font = '500 17px JetBrains Mono Variable, monospace'; g.fillText(title, x + 16, y + 28); };
    panel(40, 60, 300, 250, 'TASKS'); panel(W - 340, 60, 300, 250, 'SYSTEMS'); panel(40, H - 300, 380, 220, 'TRANSCRIPT');
    g.font = '400 16px JetBrains Mono Variable, monospace';
    st.tasks.slice(0, 5).forEach((tk, i) => { g.fillStyle = tk.done ? '#73d4aa' : '#e8bd83'; g.fillText((tk.done ? '✓ ' : '• ') + tk.label, 56, 68 + 44 + i * 36); });
    ['VOICE LINK  ONLINE', 'MEMORY  READY', 'SCREEN  IDLE', 'PLUGINS  3'].forEach((s, i) => { g.fillStyle = '#9aa4b4'; g.fillText(s, W - 324, 68 + 44 + i * 36); });
    g.fillStyle = '#eef1f6'; g.font = '400 20px Hanken Grotesk Variable, sans-serif';
    wrap(g, st.transcript, 56, H - 300 + 70, 340, 28);
    g.fillStyle = '#92aaff'; g.font = '500 22px JetBrains Mono Variable, monospace'; g.textAlign = 'center'; g.fillText(st.status, cx, cy + 200); g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '400 12px JetBrains Mono Variable, monospace'; g.fillText('illustrative recreation of the desktop HUD', W - 330, H - 20);
    g.globalAlpha = 1; tex.needsUpdate = true;
  }
  return { cv, tex, st, draw };
}
function wrap(g, text, x, y, w, lh) { const words = (text || '').split(' '); let line = '', yy = y; for (const wd of words) { const tt = line + wd + ' '; if (g.measureText(tt).width > w && line) { g.fillText(line, x, yy); line = wd + ' '; yy += lh; } else line = tt; } g.fillText(line, x, yy); }

/* ---------- laptop: rounded aluminium body, backlit keys, hinged lid, live screen ---------- */
export function makeLaptop(screen) {
  const G = new THREE.Group(), parts = [];
  const alu = new THREE.MeshPhysicalMaterial({ color: '#8c929d', metalness: 1, roughness: 0.32, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: '#07080b', metalness: 0.2, roughness: 0.6 });
  const add = (m, home, name) => { m.userData.home = home.clone(); m.position.copy(home); G.add(m); parts.push(m); m.name = name; return m; };
  const W = 3.3, D = 2.25, Hh = 0.11;
  const base = add(new THREE.Mesh(new RoundedBoxGeometry(W, Hh, D, 5, 0.05), alu), new THREE.Vector3(0, 0, 0), 'base');
  // keyboard well + keys
  const well = add(new THREE.Mesh(new RoundedBoxGeometry(2.86, 0.02, 1.0, 3, 0.01), dark), new THREE.Vector3(0, Hh / 2 + 0.002, -0.32), 'well');
  const keyGeo = new RoundedBoxGeometry(0.17, 0.05, 0.17, 3, 0.02), rows = 5, cols = 14;
  const keyMat = new THREE.MeshStandardMaterial({ color: '#0c0d11', roughness: 0.55, metalness: 0.1, emissive: '#6b6f7a', emissiveIntensity: 0.05 });
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, rows * cols); keys.userData.home = new THREE.Vector3(0, Hh / 2 + 0.03, -0.32);
  const kp = []; const o = new THREE.Object3D();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) kp.push([(c - (cols - 1) / 2) * 0.195, -0.32 + (r - 2) * 0.19 - 0.0]);
  kp.forEach(([x, z], i) => { o.position.set(x, 0, z); o.updateMatrix(); keys.setMatrixAt(i, o.matrix); });
  keys.position.set(0, Hh / 2 + 0.035, 0); G.add(keys);
  const pad = add(new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.012, 0.72, 3, 0.006), new THREE.MeshPhysicalMaterial({ color: '#7d838e', metalness: 1, roughness: 0.2 })), new THREE.Vector3(0, Hh / 2 + 0.003, 0.74), 'trackpad');
  // lid on a hinge at the back edge
  const hinge = new THREE.Group(); hinge.position.set(0, Hh / 2, -D / 2 + 0.02); G.add(hinge);
  const LW = W, LH = 2.2, LT = 0.07;
  const lid = new THREE.Mesh(new RoundedBoxGeometry(LW, LH, LT, 5, 0.04), alu); lid.position.set(0, LH / 2, 0); hinge.add(lid);
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(LW - 0.1, LH - 0.1, 0.01, 3, 0.02), dark); bezel.position.set(0, LH / 2, LT / 2 + 0.002); hinge.add(bezel);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.24, (LW - 0.24) * 0.625), new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false }));
  scr.scale.y = Math.min(1, (LH - 0.24) / ((LW - 0.24) * 0.625)); scr.position.set(0, LH / 2, LT / 2 + 0.009); hinge.add(scr);
  const glow = new THREE.PointLight('#92aaff', 0, 4, 1.6); glow.position.set(0, LH / 2, 0.6); hinge.add(glow);
  const mark = new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), new THREE.MeshBasicMaterial({ color: '#cfd6e4', transparent: true, opacity: 0.55 })); mark.position.set(0, LH / 2, -LT / 2 - 0.002); mark.rotation.y = Math.PI; hinge.add(mark);
  const api = {
    group: G, hinge, glow, keys, parts, kp,
    setOpen(k) { hinge.rotation.x = lerp(Math.PI / 2 - 0.02, -0.28, k); },
    // explode: k=0 parts scattered, k=1 assembled
    assemble(k, seed = 4) {
      const R = rng(seed);
      [...parts, keys, hinge].forEach((p, i) => {
        const home = p === hinge ? new THREE.Vector3(0, Hh / 2, -D / 2 + 0.02) : (p.userData.home || new THREE.Vector3(0, Hh / 2 + 0.035, 0));
        const a = R() * 6.28, rr = 2 + R() * 3, off = new THREE.Vector3(Math.cos(a) * rr, 1 + R() * 4, Math.sin(a) * rr);
        const kk = ease(seg(k, i * 0.07, 0.45 + i * 0.07)); p.position.copy(home).addScaledVector(off, 1 - kk);
        p.rotation.z = (1 - kk) * (R() - 0.5) * 2; if (p !== hinge) p.rotation.x = (1 - kk) * (R() - 0.5) * 2;
      });
    },
    pressKeys(px, pz, amt) { // physical interaction: keys near a point dip and glow
      const o = new THREE.Object3D(); kp.forEach(([x, z], i) => { const d = Math.hypot(x - px, z - pz), dip = Math.max(0, 1 - d / 0.7) ** 2 * amt; o.position.set(x, -0.03 * dip, z); o.updateMatrix(); keys.setMatrixAt(i, o.matrix); });
      keys.instanceMatrix.needsUpdate = true; keyMat.emissiveIntensity = 0.05 + amt * 0.25;
    },
  };
  api.hinge.userData.home = new THREE.Vector3(0, Hh / 2, -D / 2 + 0.02);
  return api;
}
