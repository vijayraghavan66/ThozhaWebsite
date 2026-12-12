import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/* Final image chain: scene -> restrained bloom (only very bright emitters) -> grade.
   The grade pass also performs the chapter transition: a radial optical warp (zoom streak + chromatic
   split + exposure lift) applied to the real rendered frame, so transitions travel *through* the image
   instead of cross-fading DOM layers. */
const Grade = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uWarp: { value: 0 }, uDir: { value: 1 }, uVig: { value: 0.32 }, uMode: { value: 0 }, uTravel: { value: new THREE.Vector2(1, 0) },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uRes: { value: new THREE.Vector2(1, 1) }, uLift: { value: new THREE.Vector3(0.0, 0.004, 0.012) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uWarp, uDir, uVig, uMode; uniform vec2 uCenter, uRes, uTravel; uniform vec3 uLift; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 d = vUv - uCenter; float r = length(d);
      vec3 col = vec3(0.);
      // authored hand-off modes: 0 dive (radial, toward a story focus point), 1 signal (streak along a travel
      // direction, used when we follow a signal/data packet), 2 iris (a focus point opens/closes like an aperture)
      vec2 dirv = uMode > 0.5 && uMode < 1.5 ? uTravel * 0.35 : d;
      float amt = uWarp * (uMode > 0.5 && uMode < 1.5 ? 0.6 : 0.22) * uDir; float tot = 0.;
      for (int i = 0; i < 12; i++) { float f = float(i) / 11.; float w = 1. - f * 0.6; vec2 o = dirv * amt * f;
        col.r += texture2D(tDiffuse, vUv - o * 1.06).r * w; col.g += texture2D(tDiffuse, vUv - o).g * w; col.b += texture2D(tDiffuse, vUv - o * 0.94).b * w; tot += w; }
      col /= tot;
      if (uMode > 1.5) { float ap = mix(1.2, 0.0, uWarp); col *= smoothstep(ap, ap - 0.08, r); col += uWarp * vec3(0.3, 0.55, 0.9) * smoothstep(0.02, 0.0, abs(r - ap)) * 0.8; }
      // subtle lens chromatic aberration at the frame edge
      float ca = 0.0012 * r * r * 4.;
      col.r = mix(col.r, texture2D(tDiffuse, vUv - d * ca).r, 0.5); col.b = mix(col.b, texture2D(tDiffuse, vUv + d * ca).b, 0.5);
      // transition energy: exposure lift with a cool core
      col += uWarp * uWarp * vec3(0.55, 0.62, 0.8) * smoothstep(0.75, 0.0, r) * (uMode > 1.5 ? 0.2 : 0.6);
      // grade: lifted cool shadows, gentle warm highlights, vignette, fine grain (kept below visibility as noise)
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      // filmic highlight shoulder: roll hot areas off instead of clipping to flat white
      float sh = max(0., l - 0.72); col *= 1. - 0.55 * (sh / (sh + 0.35));
      l = dot(col, vec3(0.299, 0.587, 0.114));
      // split-tone: teal shadows, warm highlights; gentle S-curve for contrast
      col += uLift * (1. - smoothstep(0., 0.35, l)) + vec3(-0.004, 0.008, 0.014) * (1. - smoothstep(0., 0.25, l));
      col = mix(col, col * vec3(1.05, 1.0, 0.93), smoothstep(0.4, 0.95, l));
      col = mix(col, col * col * (3. - 2. * col), 0.35);
      // fine anamorphic-style horizontal flare from bright areas
      col += vec3(0.5, 0.7, 1.) * 0.35 * smoothstep(0.78, 1., (texture2D(tDiffuse, vUv + vec2(0.012, 0.)).g + texture2D(tDiffuse, vUv - vec2(0.012, 0.)).g) * 0.5) * 0.12;
      col *= 1. - uVig * smoothstep(0.35, 0.95, r * 1.25);
      col += (h(vUv * uRes + fract(uTime) * 91.) - 0.5) * 0.012;
      gl_FragColor = vec4(col, 1.);
    }`,
};

export function createPost(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 2 }));
  const rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.55, 0.6, 0.88);
  const out = new OutputPass();
  const grade = new ShaderPass(Grade);
  composer.addPass(rp); composer.addPass(bloom); composer.addPass(out); composer.addPass(grade);
  return {
    composer, bloom, grade, U: grade.uniforms,
    setSize(w, h, dpr) { composer.setPixelRatio(dpr); composer.setSize(w, h); bloom.resolution.set(w * dpr / 2, h * dpr / 2); grade.uniforms.uRes.value.set(w * dpr, h * dpr); },
    render(scene, camera, opts = {}) {
      rp.scene = scene; rp.camera = camera;
      bloom.strength = (opts.bloom ?? 0.55) * 0.7; bloom.threshold = Math.min(0.97, (opts.threshold ?? 0.88) + 0.06); bloom.radius = opts.radius ?? 0.6; bloom.enabled = opts.bloom !== 0;
      composer.render();
    },
  };
}
