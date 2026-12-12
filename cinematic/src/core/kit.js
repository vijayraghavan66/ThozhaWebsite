import * as THREE from 'three';

/* Shared art-direction kit: palette, easing, studio set pieces and canvas UI surfaces.
   Palette is the real Thozha HUD palette (gui/theme.py in MarkThozha) so every screen inside the film
   reads as the same product. */
export const PAL = { bg: '#101216', panel: '#171a20', panel2: '#1d2129', border: '#292e37', pri: '#92aaff', priDim: '#6e83c2', amber: '#e8bd83', green: '#73d4aa', red: '#e47e8c', text: '#d7dbe4', dim: '#7c8492', white: '#f2f3f6' };
export const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const seg = (x, a, b) => clamp01((x - a) / (b - a));
export const lerp = THREE.MathUtils.lerp;
export const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
export function rng(seed = 1) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* critically damped spring for physical secondary motion */
export class Spring { constructor(k = 120, c = 16, v = 0) { this.k = k; this.c = c; this.x = v; this.v = 0; this.t = v; }
  step(dt) { const n = Math.ceil(dt / 0.008); const h = dt / n; for (let i = 0; i < n; i++) { const a = -this.k * (this.x - this.t) - this.c * this.v; this.v += a * h; this.x += this.v * h; } return this.x; } }

export function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.45)'); r.addColorStop(0.5, 'rgba(255,255,255,.08)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const _glow = { t: null }; export const sharedGlow = () => { if (!_glow.t) { _glow.t = glowTex(); _glow.t.userData.shared = true; } return _glow.t; };
export function glowSprite(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sharedGlow(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.setScalar(size); return s;
}

/* Brushed / micro-scratched roughness map generated once, gives metals and floors believable breakup */
let _rough = null;
export function roughTex() {
  if (_rough) return _rough;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const R = rng(9);
  g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = 90 + R() * 80 | 0; g.strokeStyle = `rgba(${v},${v},${v},${0.05 + R() * 0.12})`; g.lineWidth = R() * 1.4; const x = R() * 512, y = R() * 512, l = 6 + R() * 60, a = R() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (let i = 0; i < 80; i++) { const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); const x = R() * 512, y = R() * 512, s = 20 + R() * 90; g.save(); g.translate(x, y); g.scale(s, s); r.addColorStop(0, `rgba(40,40,40,${0.12 + R() * 0.12})`); r.addColorStop(1, 'rgba(40,40,40,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
  _rough = new THREE.CanvasTexture(c); _rough.wrapS = _rough.wrapT = THREE.RepeatWrapping; _rough.userData.shared = true; return _rough;
}

/* CC0 PBR sets in public/textures/<id>/ (scripts/fetch-textures.mjs). Cached per id+repeat; maps load async so a
   material is usable immediately. Uses world-scale tiling via repeat; ao needs uv1 (copied from uv when absent). */
const _pbrTex = new Map(); const _texL = new THREE.TextureLoader();
const PBR_MAPS = { albedo: 'map', normal: 'normalMap', rough: 'roughnessMap', metal: 'metalnessMap', ao: 'aoMap' };
export const PBR_HAS = {
  concrete_floor_02: 'albedo normal rough ao', painted_concrete: 'albedo normal rough ao', metal_plate: 'albedo normal rough ao metal',
  rusty_metal_02: 'albedo normal rough ao', corrugated_iron_02: 'albedo normal rough ao metal', blue_metal_plate: 'albedo normal rough ao',
  MetalPlates006: 'albedo normal rough metal', Metal032: 'albedo normal rough metal', Tiles074: 'albedo normal rough', Concrete034: 'albedo normal rough', DiamondPlate001: 'albedo normal rough metal',
};
function pbrTex(id, k, repeat) {
  const key = `${id}/${k}/${repeat}`; if (_pbrTex.has(key)) return _pbrTex.get(key);
  const t = _texL.load(`${import.meta.env.BASE_URL}textures/${id}/${k}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; t.userData.shared = true;
  if (k === 'albedo') t.colorSpace = THREE.SRGBColorSpace;
  _pbrTex.set(key, t); return t;
}
/* Apply a PBR set to an existing MeshStandard/Physical material. tint multiplies albedo (keeps the night grade). */
export function applyPBR(mat, id, { repeat = 2, tint, normal = 1, rough, metal, ao = 1, skip = '' } = {}) {
  const has = (PBR_HAS[id] || '').split(' ');
  for (const k of has) { if (skip.includes(k)) continue; mat[PBR_MAPS[k]] = pbrTex(id, k, repeat); }
  if (tint) mat.color.set(tint);
  mat.normalScale?.set(normal, normal); mat.aoMapIntensity = ao;
  if (rough !== undefined) mat.roughness = rough; else if (has.includes('rough')) mat.roughness = 1;
  if (metal !== undefined) mat.metalness = metal; else if (has.includes('metal')) mat.metalness = 1;
  mat.needsUpdate = true; return mat;
}
export function ensureUV1(geo) { if (geo.attributes.uv && !geo.attributes.uv1) geo.setAttribute('uv1', geo.attributes.uv); return geo; }
export function pbrMaterial(id, opts = {}) { return applyPBR(new THREE.MeshStandardMaterial(), id, opts); }

/* Dark polished studio floor with smudged roughness so reflections break up like real stone/resin */
export function studioFloor(y = 0, size = 40, color = '#0a0c10', rough = 0.38, repeat = 6) {
  const t = roughTex().clone(); t.repeat.set(repeat, repeat); t.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.CircleGeometry(size, 64), new THREE.MeshPhysicalMaterial({ color, metalness: 0.1, roughness: Math.max(rough, 0.55), roughnessMap: t, clearcoat: 0.08, clearcoatRoughness: 0.5, envMapIntensity: 0.04, specularIntensity: 0.35 }));
  // grazing-angle clearcoat reflected the studio HDRI as a flat grey band; keep the floor dark resin with soft local sheen only
  // CC0 polished concrete: real albedo/normal/roughness/AO breakup, tinted down to the chapter's floor colour (~1.3 m tiles)
  applyPBR(m.material, 'concrete_floor_02', { repeat: Math.round(size * 1.5), tint: new THREE.Color(color).multiplyScalar(3.2), normal: 0.6, ao: 0.8, skip: 'rough' });
  m.material.roughness = Math.max(rough, 0.55); ensureUV1(m.geometry);
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m;
}

/* Volumetric light cone: additive shell with soft falloff, used for practical beams through haze */
export function beam(color = '#9fb4ff', len = 6, r0 = 0.05, r1 = 1.4, opacity = 0.16) {
  const geo = new THREE.CylinderGeometry(r0, r1, len, 48, 1, true); geo.translate(0, -len / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uO: { value: opacity }, uL: { value: len } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; uniform float uL; void main(){ vY=-position.y/uL; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
    fragmentShader: 'uniform vec3 uC; uniform float uO; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(abs(dot(vN,vV)),1.6); float a=uO*f*(1.-vY)*(1.-vY)*smoothstep(0.,.06,vY); gl_FragColor=vec4(uC*a,a); }',
  });
  return new THREE.Mesh(geo, mat);
}

/* Drifting haze particles lit only near light sources (kept sparse and slow: atmosphere, not confetti) */
export function haze(count = 400, box = [12, 6, 10], color = '#a9b8ff', size = 0.03, opacity = 0.35, seed = 5) {
  const R = rng(seed), p = new Float32Array(count * 3), ph = new Float32Array(count);
  for (let i = 0; i < count; i++) { p.set([(R() - 0.5) * box[0], R() * box[1], (R() - 0.5) * box[2]], i * 3); ph[i] = R() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uS: { value: size * 600 }, uO: { value: opacity } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uT,uS; attribute float aPh; varying float vA; void main(){ vec3 p=position; p.x+=sin(uT*.07+aPh)*.4; p.y+=sin(uT*.05+aPh*1.3)*.3; p.z+=cos(uT*.06+aPh)*.4; vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=uS/-mv.z; vA=.5+.5*sin(uT*.4+aPh); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uO; varying float vA; void main(){ vec2 d=gl_PointCoord-.5; float a=smoothstep(.5,0.,length(d))*uO*vA; gl_FragColor=vec4(uC*a,a); }',
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.userData.tick = (t) => (m.uniforms.uT.value = t); return pts;
}

/* Animated canvas textures: an SRGB8_ALPHA8 internal format makes Chrome/ANGLE convert every 30 Hz canvas upload
   on the CPU (profiled ch1: p95 29 ms vs 7 ms). Three's video-texture path uploads RGBA8 and decodes sRGB in the
   shader instead — same colours, no stall. update() is the per-frame hook the video path calls. */
export function fastCanvasTex(tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.isVideoTexture = true; tex.update = () => {}; return tex; }

/* Canvas-backed UI surface (screens, phone, panels). draw(g, w, h, t) is supplied by the chapter. */
export function surface(w = 1280, h = 800, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  const tex = fastCanvasTex(new THREE.CanvasTexture(cv)); tex.anisotropy = 4; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  // UI surfaces refresh at 30 Hz: texture upload is the dominant cost, and UI motion reads fine at 30
  let last = -1;
  return { cv, g, tex, w, h, draw(t, ...a) { if (t - last < 1 / 30 && t >= last) return; last = t; draw(g, w, h, t, ...a); tex.needsUpdate = true; } };
}
export function screenMat(tex, intensity = 1.0) { const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); m.color.setScalar(intensity); return m; }

/* ---- 2D drawing helpers for UI surfaces ---- */
export const UI = {
  font: (g, px, w = 400, mono = false) => (g.font = `${w} ${px}px ${mono ? "'JetBrains Mono Variable', monospace" : "'Hanken Grotesk Variable', system-ui, sans-serif"}`),
  rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); },
  panel(g, x, y, w, h, title, a = 1) {
    g.save(); g.globalAlpha *= a; g.fillStyle = PAL.panel; UI.rr(g, x, y, w, h, 10); g.fill(); g.strokeStyle = 'rgba(146,170,255,.22)'; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = PAL.pri; g.lineWidth = 2; const c = 14; [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, sx, sy]) => { g.beginPath(); g.moveTo(cx, cy + sy * c); g.lineTo(cx, cy); g.lineTo(cx + sx * c, cy); g.stroke(); });
    if (title) { UI.font(g, 15, 500, true); g.fillStyle = PAL.pri; g.fillText(title, x + 16, y + 26); }
    g.restore();
  },
  wrap(g, text, x, y, w, lh, max = 99) { const words = (text || '').split(' '); let line = '', yy = y, n = 0; for (const wd of words) { const tt = line + wd + ' '; if (g.measureText(tt).width > w && line) { g.fillText(line, x, yy); line = wd + ' '; yy += lh; if (++n >= max) return yy; } else line = tt; } g.fillText(line, x, yy); return yy + lh; },
  bar(g, x, y, w, h, p, col = PAL.pri) { g.fillStyle = 'rgba(255,255,255,.07)'; UI.rr(g, x, y, w, h, h / 2); g.fill(); g.fillStyle = col; UI.rr(g, x, y, Math.max(h, w * clamp01(p)), h, h / 2); g.fill(); },
  cursor(g, x, y, s = 1, col = '#fff', halo = null) {
    if (halo) { const r = g.createRadialGradient(x, y, 0, x, y, 34 * s); r.addColorStop(0, halo); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.beginPath(); g.arc(x, y, 34 * s, 0, 7); g.fill(); }
    g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 26); g.lineTo(7, 20); g.lineTo(12, 31); g.lineTo(17, 29); g.lineTo(12, 18); g.lineTo(21, 18); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5; g.stroke(); g.restore();
  },
};

/* The real Thozha HUD "Arc Core" recreated (illustrative): bearing scale, segmented rings, voice line */
export function drawArcCore(g, cx, cy, R, t, state = 'LISTENING', level = 0) {
  const col = state === 'SPEAKING' ? PAL.amber : state === 'LISTENING' ? PAL.green : PAL.pri;
  g.save(); g.translate(cx, cy);
  g.strokeStyle = 'rgba(146,170,255,.25)'; g.lineWidth = 1; for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, l = i % 6 ? 6 : 14; g.beginPath(); g.moveTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a) * (R - l), Math.sin(a) * (R - l)); g.stroke(); }
  const spin = state === 'THINKING' ? 2.6 : 1;
  [[0.82, 8, 0.4, 3], [0.68, 12, -0.6, 2], [0.54, 5, 0.9, 4]].forEach(([rr, n, sp, w], k) => { g.strokeStyle = k === 1 ? PAL.pri : 'rgba(146,170,255,.6)'; g.lineWidth = w; for (let i = 0; i < n; i++) { const a0 = t * sp * spin + i / n * Math.PI * 2; g.beginPath(); g.arc(0, 0, R * rr, a0, a0 + Math.PI * 2 / n * 0.62); g.stroke(); } });
  g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath();
  for (let i = 0; i <= 120; i++) { const x = (i / 120 - 0.5) * R * 0.8, env = Math.sin(i / 120 * Math.PI); const y = Math.sin(i * 0.5 + t * 9) * env * (3 + level * R * 0.16) * Math.sin(i * 0.13 + t * 3); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  UI.font(g, Math.round(R * 0.11), 500, true); g.fillStyle = col; g.textAlign = 'center'; g.fillText(state, 0, R * 0.36); g.textAlign = 'left';
  g.restore();
}
