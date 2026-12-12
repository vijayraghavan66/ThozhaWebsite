import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/* Final image chain. Each chapter is rendered through its own chain (scene -> restrained bloom -> tone map)
   into a texture. A single grade/composite pass then either shows one texture (normal playback) or
   composites the EARLY chapter (tA) and the LATE chapter (tB) with an authored transition (uType).
   uU is always forward progress of the pair (0 = early chapter, 1 = late chapter); backward navigation simply
   plays the same transition in reverse (uU runs 1 -> 0), so the signal/aperture/shutter genuinely rewind.
   Transition types: 0 crossfade (reduced motion) 1 aperture match-cut 2 light sweep 3 rack focus 4 whip pan
   5 luminance key 6 hex shutter 7 glitch scan 8 round iris/lens 9 dolly dissolve. */
const FRAG = /* glsl */`
  uniform sampler2D tA, tB; uniform float uTime, uU, uType, uVig; uniform vec2 uCenter, uRes, uTravel; uniform vec3 uLift, uShadowTint, uHiTint, uHaze; uniform float uSat; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  vec3 a1(vec2 uv){ return texture2D(tA, uv).rgb; }
  vec3 b1(vec2 uv){ return texture2D(tB, uv).rgb; }
  float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
  vec3 S(int w, vec2 uv){ return w == 0 ? a1(uv) : b1(uv); }
  float inside(vec2 uv){ vec2 s = step(vec2(0.), uv) * step(uv, vec2(1.)); return s.x * s.y; }
  // disc blur with highlight weighting (bokeh-ish)
  vec3 disc(int w, vec2 uv, float rad){
    vec3 acc = vec3(0.); float tot = 0.;
    for (int i = 0; i < 20; i++) { float fi = float(i); float r = sqrt((fi + 0.5) / 20.); float a = fi * 2.39996;
      vec2 o = vec2(cos(a), sin(a)) * r * rad * vec2(uRes.y / uRes.x, 1.);
      vec3 s = S(w, uv + o); float wt = 1. + 3. * smoothstep(0.55, 1., lum(s)); acc += s * wt; tot += wt; }
    return acc / tot;
  }
  vec3 motion(int w, vec2 uv, vec2 dir, float len){
    vec3 acc = vec3(0.);
    for (int i = 0; i < 16; i++) { float f = float(i) / 15. - 0.5; vec2 o = dir * f * len;
      acc.r += S(w, uv + o * 1.08).r; acc.g += S(w, uv + o).g; acc.b += S(w, uv + o * 0.92).b; }
    return acc / 16.;
  }
  vec3 radial(int w, vec2 uv, vec2 c, float zoom, float amt){
    vec3 acc = vec3(0.);
    for (int i = 0; i < 10; i++) { float f = float(i) / 9.; float s = 1. - amt * f; acc += S(w, c + (uv - c) / zoom * s); }
    return acc / 10.;
  }
  vec3 hexd(vec2 p, float rot){ float a = atan(p.y, p.x) + rot; float seg = 6.2831853 / 6.; float m = mod(a, seg) - seg * 0.5; return vec3(length(p) * cos(m)); }
  void main(){
    vec2 uv = vUv; vec2 ar = vec2(uRes.x / uRes.y, 1.); vec2 d0 = uv - 0.5; float r0 = length(d0);
    float u = uU; vec3 col;
    if (uType < -0.5) {
      float ca = 0.0012 * r0 * r0 * 4.;
      col = vec3(texture2D(tA, uv - d0 * ca).r, a1(uv).g, texture2D(tA, uv + d0 * ca).b);
    }
    else if (uType < 0.5) { col = mix(a1(uv), b1(uv), smoothstep(0., 1., u)); }
    else if (uType < 1.5) { // ---- 1 aperture match-cut: fly through a bright aperture, the lens of the next shot opens inside it
      vec2 c = uCenter; float sA = 1. + 4.5 * u * u; vec3 A = radial(0, uv, c, sA, 0.10 * u);
      vec2 pivot = mix(c, vec2(0.5), smoothstep(0., 1., u)); float sB = mix(0.3, 1., pow(u, 0.8));
      vec2 uvB = 0.5 + (uv - pivot) / sB; vec3 B = mix(b1(uvB), radial(1, uvB, vec2(0.5), 1., 0.06 * (1. - u)), 0.6);
      float d = length((uv - c) * ar); float R = 0.02 + 2.4 * pow(u, 2.2);
      float m = smoothstep(R + 0.008, R - 0.008, d);
      vec2 ef = smoothstep(vec2(0.), vec2(0.07), uvB) * smoothstep(vec2(0.), vec2(0.07), 1. - uvB); B *= ef.x * ef.y;
      col = mix(A * (1. - 0.3 * smoothstep(R * 2.5, R, d) * 0.0), B, m);
      float rim = exp(-pow((d - R) / 0.014, 2.)); float glow = exp(-d * d * 30.) * (1. - u) * smoothstep(0., 0.12, u);
      col += vec3(0.5, 0.74, 1.) * (rim * 0.5 * (1. - 0.5 * u) + glow * 0.35);
    }
    else if (uType < 2.5) { // ---- 2 light sweep wipe following the signal direction
      vec2 tv = normalize(uTravel); float ext = abs(tv.x) * ar.x * 0.5 + abs(tv.y) * 0.5; float pos = dot(d0 * ar, tv) / ext;
      float f = mix(-1.4, 1.4, u); float m = smoothstep(f + 0.12, f - 0.12, pos); float g = exp(-pow((pos - f) / 0.07, 2.));
      vec2 disp = tv / ar * g * 0.03;
      vec3 c3; c3.r = mix(a1(uv + disp * 1.6).r, b1(uv + disp * 1.6).r, m); c3.g = mix(a1(uv + disp).g, b1(uv + disp).g, m); c3.b = mix(a1(uv + disp * 0.4).b, b1(uv + disp * 0.4).b, m);
      float trail = exp(-max(0., f - pos) * 3.2) * step(pos, f);
      col = c3 + g * vec3(0.5, 0.72, 1.) * 0.5 + trail * vec3(0.06, 0.13, 0.26) * 0.7 + exp(-pow((pos - f - 0.25) / 0.2, 2.)) * 0.04;
    }
    else if (uType < 3.5) { // ---- 3 rack focus dissolve: defocus out, bokeh crossfade, refocus in
      float ba = smoothstep(0., 0.5, u), bb = 1. - smoothstep(0.5, 1., u); float x = smoothstep(0.38, 0.62, u);
      vec3 A = u < 0.62 ? disc(0, uv, 0.045 * ba) : vec3(0.); vec3 B = u > 0.38 ? disc(1, uv, 0.045 * bb) : vec3(0.);
      col = mix(A, B, x); col *= 1. - 0.12 * sin(3.14159 * u);
    }
    else if (uType < 4.5) { // ---- 4 whip pan: directional motion blur, content slides along the travel direction
      vec2 tv = normalize(uTravel); float s = u < 0.5 ? 16. * u * u * u * u * u : 1. - pow(-2. * u + 2., 5.) / 2.;
      float len = sin(3.14159 * u) * 0.34; vec2 dir = tv / ar * ar.y;
      float ext = abs(tv.x) * ar.x * 0.5 + abs(tv.y) * 0.5; float pos = (dot(d0 * ar, tv) / ext) * 0.5 + 0.5;
      float seam = 1. - s; float m = smoothstep(seam - 0.03, seam + 0.03, pos);
      vec2 sh = tv / ar * 2. * ext;
      vec3 A = motion(0, uv + sh * s, dir, len * 0.5), B = motion(1, uv - sh * (1. - s), dir, len * 0.5);
      col = mix(A, B, m);
      col += vec3(0.5, 0.7, 1.) * exp(-pow((pos - seam) / 0.05, 2.)) * 0.08 * sin(3.14159 * u);
    }
    else if (uType < 5.5) { // ---- 5 luminance key wipe (dark to dark: bright structure of B grows out of the black, A dies from its dark parts)
      vec3 A = a1(uv), B = b1(uv); vec2 tv = normalize(uTravel); float bias = dot(d0, tv) * 0.5;
      float la = sqrt(lum(A)) * 1.4, lb = sqrt(lum(B)) * 1.4;
      float tA2 = u * 1.5 - 0.3 + bias, tB2 = 1.2 - u * 1.5 - bias;
      float vA = smoothstep(tA2 - 0.08, tA2 + 0.08, la), vB = smoothstep(tB2 - 0.08, tB2 + 0.08, lb);
      col = A * vA + B * vB * (1. - 0.4 * vA);
      float edge = exp(-pow((la - tA2) / 0.06, 2.)) + exp(-pow((lb - tB2) / 0.06, 2.)); col += vec3(0.1, 0.25, 0.45) * edge * 0.12;
    }
    else if (uType < 6.5) { // ---- 6 hex shutter: blades close on A, reopen onto B (dark dip, no flash)
      vec2 p = (uv - uCenter) * ar; float rot = u * 1.3; float hd = hexd(p, rot).x;
      bool first = u < 0.5; float e = first ? smoothstep(0., 1., u * 2.) : smoothstep(0., 1., (u - 0.5) * 2.);
      float R = first ? mix(1.6, 0.0, e) : mix(0.0, 1.6, e); float m = smoothstep(R + 0.006, R - 0.006, hd);
      vec3 img = first ? a1(uv) : b1(uv);
      col = img * m + vec3(0.004, 0.006, 0.01) * (1. - m);
      col += vec3(0.45, 0.68, 1.) * exp(-pow((hd - R) / 0.01, 2.)) * 0.35 * smoothstep(0.02, 0.1, R);
    }
    else if (uType < 7.5) { // ---- 7 glitch scan for HUD scenes: row blocks tear, RGB split, a scan line carries the cut
      float rows = 28.; float row = floor(uv.y * rows); float tk = floor(u * 22.); float rn = h(vec2(row, tk));
      float act = sin(3.14159 * u); float front = u * 1.35 - 0.18 + (h(vec2(row, 3.)) - 0.5) * 0.32;
      float tear = (rn - 0.5) * 0.10 * act * step(0.55, h(vec2(row + 7., tk)));
      vec2 g = vec2(uv.x + tear, uv.y); float m = step(g.x, front);
      float sp = act * 0.012 + 0.0015; vec3 A, B;
      A = vec3(a1(g + vec2(sp, 0.)).r, a1(g).g, a1(g - vec2(sp, 0.)).b); B = vec3(b1(g + vec2(sp, 0.)).r, b1(g).g, b1(g - vec2(sp, 0.)).b);
      col = mix(A, B, m);
      float line = exp(-pow((g.x - front) / 0.006, 2.)); col += vec3(0.3, 0.9, 1.) * line * 0.45 * act;
      col *= 1. - 0.12 * act * step(0.5, fract(uv.y * uRes.y * 0.5));
      col += vec3(0., 0.15, 0.2) * step(0.93, h(vec2(row, tk + 11.))) * act * 0.5;
    }
    else if (uType < 8.5) { // ---- 8 round iris lens: a refracting circle opens from the story focus, A pushes away, B settles
      vec2 c = uCenter; vec2 p = (uv - c) * ar; float d = length(p); float R = 0.01 + 1.9 * pow(u, 1.6);
      float edge = smoothstep(R - 0.09, R, d) * smoothstep(R + 0.02, R - 0.01, d);
      vec2 dir = normalize(p + 1e-5) / ar; vec2 rf = dir * edge * 0.03;
      vec2 uvA = c + (uv - c) / (1. + 0.18 * u) ; vec2 uvB = c + (uv - c) / mix(0.8, 1., smoothstep(0., 1., u));
      float m = smoothstep(R + 0.006, R - 0.006, d);
      vec3 A = vec3(a1(uvA - rf * 1.4).r, a1(uvA - rf).g, a1(uvA - rf * 0.6).b), B = vec3(b1(uvB + rf * 1.4).r, b1(uvB + rf).g, b1(uvB + rf * 0.6).b);
      col = mix(A, B, m) + vec3(0.5, 0.74, 1.) * exp(-pow((d - R) / 0.012, 2.)) * 0.35 * (1. - u * 0.6);
    }
    else { // ---- 9 dolly dissolve: push through A (radial blur), pull up out of B
      vec2 c = uCenter; float e = smoothstep(0., 1., u);
      vec3 A = radial(0, uv, c, 1. + 0.9 * e, 0.12 * sin(3.14159 * u)), B = radial(1, uv, c, mix(0.7, 1., e), 0.14 * (1. - u));
      col = mix(A, B, smoothstep(0.3, 0.7, u));
    }
    // grade: lifted cool shadows, gentle warm highlights, filmic shoulder, vignette, fine grain
    float l = lum(col);
    float sh = max(0., l - 0.72); col *= 1. - 0.55 * (sh / (sh + 0.35));
    l = lum(col);
    col += uLift * (1. - smoothstep(0., 0.35, l)) + vec3(-0.004, 0.008, 0.014) * (1. - smoothstep(0., 0.25, l));
    col = mix(col, col * vec3(1.05, 1.0, 0.93), smoothstep(0.4, 0.95, l));
    // per-environment split-tone (lerped across hand-offs so the whole film shares one continuous grade)
    l = lum(col);
    col *= mix(uShadowTint, uHiTint, smoothstep(0.05, 0.6, l));
    col = mix(vec3(lum(col)), col, uSat);
    col += uHaze * (1. - exp(-r0 * 1.2)) * 0.04;
    col = mix(col, col * col * (3. - 2. * col), 0.35);
    col += vec3(0.5, 0.7, 1.) * 0.35 * smoothstep(0.78, 1., (a1(uv + vec2(0.012, 0.)).g + a1(uv - vec2(0.012, 0.)).g) * 0.5) * 0.12 * (uType < -0.5 ? 1. : 0.);
    col *= 1. - uVig * smoothstep(0.35, 0.95, r0 * 1.25);
    col += (h(uv * uRes + fract(uTime) * 91.) - 0.5) * 0.012;
    gl_FragColor = vec4(col, 1.);
  }`;

export function createPost(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const makeChain = () => {
    const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 2 }));
    composer.renderToScreen = false;
    const rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.55, 0.6, 0.88);
    composer.addPass(rp); composer.addPass(bloom); composer.addPass(new OutputPass());
    return { composer, rp, bloom };
  };
  const chains = [makeChain()]; let W = size.x, H = size.y, DPR = 1;
  const sizeChain = (c) => { c.composer.setPixelRatio(DPR); c.composer.setSize(W, H); c.bloom.resolution.set(W * DPR / 2, H * DPR / 2); };
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tA: { value: null }, tB: { value: null }, uTime: { value: 0 }, uU: { value: 0 }, uType: { value: -1 }, uVig: { value: 0.32 },
      uTravel: { value: new THREE.Vector2(1, 0) }, uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uRes: { value: new THREE.Vector2(1, 1) }, uLift: { value: new THREE.Vector3(0.0, 0.004, 0.012) },
      uShadowTint: { value: new THREE.Vector3(1, 1, 1) }, uHiTint: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uHaze: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: FRAG,
  });
  const quad = new FullScreenQuad(material); const U = material.uniforms;
  const draw = (c, scene, camera, opts = {}) => {
    c.rp.scene = scene; c.rp.camera = camera;
    c.bloom.strength = (opts.bloom ?? 0.55) * 0.7; c.bloom.threshold = Math.min(0.97, (opts.threshold ?? 0.88) + 0.06); c.bloom.radius = opts.radius ?? 0.6; c.bloom.enabled = opts.bloom !== 0;
    c.composer.render();
  };
  const present = () => { renderer.setRenderTarget(null); quad.render(renderer); };
  /* opts.grade = { sh:[r,g,b], hi:[r,g,b], sat, haze:[r,g,b] } per environment; pairs blend by u so hand-offs carry the grade */
  const G0 = { sh: [1, 1, 1], hi: [1, 1, 1], sat: 1, haze: [0, 0, 0] };
  const setGrade = (a = G0, b = a, u = 0) => {
    a = { ...G0, ...a }; b = { ...G0, ...b }; const L = (x, y) => x + (y - x) * u;
    U.uShadowTint.value.set(L(a.sh[0], b.sh[0]), L(a.sh[1], b.sh[1]), L(a.sh[2], b.sh[2]));
    U.uHiTint.value.set(L(a.hi[0], b.hi[0]), L(a.hi[1], b.hi[1]), L(a.hi[2], b.hi[2]));
    U.uHaze.value.set(L(a.haze[0], b.haze[0]), L(a.haze[1], b.haze[1]), L(a.haze[2], b.haze[2])); U.uSat.value = L(a.sat, b.sat);
  };
  return {
    U, bloom: chains[0].bloom,
    setSize(w, h, dpr) { W = w; H = h; DPR = dpr; chains.forEach(sizeChain); U.uRes.value.set(w * dpr, h * dpr); },
    render(scene, camera, opts) {
      U.uType.value = -1; setGrade(opts?.grade); draw(chains[0], scene, camera, opts); U.tA.value = chains[0].composer.readBuffer.texture; present();
    },
    /* early/late = { scene, camera, opts } for the earlier / later chapter of the pair; u = forward progress */
    renderPair(early, late, type, u) {
      if (!chains[1]) { chains[1] = makeChain(); sizeChain(chains[1]); }
      draw(chains[0], early.scene, early.camera, early.opts); draw(chains[1], late.scene, late.camera, late.opts);
      U.tA.value = chains[0].composer.readBuffer.texture; U.tB.value = chains[1].composer.readBuffer.texture;
      setGrade(early.opts?.grade, late.opts?.grade, u); U.uType.value = type; U.uU.value = u; present();
    },
  };
}
