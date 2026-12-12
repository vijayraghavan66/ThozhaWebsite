import * as THREE from 'three';
import { instanceGLB, preload } from '../core/assets.js';
import { surface } from '../core/kit.js';

/* Shared helpers for the chapter 5-7 sets (modelled in Blender, see blender/c567/*.py).
   - loadSet: instance a baked GLB, give each anim-tagged node its own material, expose nodes by name.
   - bindScreen: a canvas surface mapped on a modelled screen quad.
   - lightPipe: physical light conduit = dark glass sheath + inner core with travelling packets (dithered, no additive blow-out).
   - veil: soft layered membrane with a real dithered shader (replaces the old additive orb sprite). */

export const DITHER = /* glsl */ `
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 dither3(vec3 c, vec2 fc){ float n = ign(fc) + ign(fc + 17.3) - 1.0; return c + n / 255.0; }`;

export async function loadSet(name, { aniso = 8, envBoost = 1, clone = [] } = {}) {
  const { scene } = await instanceGLB(name);
  const nodes = {};
  scene.traverse((o) => {
    if (o.name) nodes[o.name] = o;
    if (!o.isMesh) return;
    o.frustumCulled = true;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    ms.forEach((m) => {
      if (m.map) m.map.anisotropy = aniso; if (m.normalMap) m.normalMap.anisotropy = aniso; if (m.roughnessMap) m.roughnessMap.anisotropy = aniso;
      m.envMapIntensity = envBoost; m.side = THREE.FrontSide;
    });
    if (clone.some((p) => o.name.startsWith(p))) o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
  return { root: scene, nodes, get: (n) => nodes[n] };
}

/* Replace the (placeholder) material of a modelled screen quad with a canvas surface. */
export function bindScreen(mesh, px, aspect, draw, gain = 1) {
  const s = surface(px, Math.round(px / aspect), draw); s.tex.flipY = false; s.tex.needsUpdate = true;
  mesh.material = new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false }); mesh.material.color.setScalar(gain); return s;
}

export function lightPipe(curve, color, { r = 0.034, core = 0.011, segs = 120, speed = 0.4, gain = 1.0 } = {}) {
  const g = new THREE.Group();
  const sheath = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, r, 14, false), new THREE.MeshPhysicalMaterial({ color: '#0a0d12', roughness: 0.08, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.3, envMapIntensity: 1.0 }));
  const u = { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uOn: { value: 0.4 }, uFlow: { value: 1 }, uSpeed: { value: speed }, uGain: { value: gain } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    vertexShader: 'varying float vU; varying vec3 vN; varying vec3 vV; void main(){ vU=uv.x; vec4 w=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
    fragmentShader: DITHER + 'uniform float uT,uOn,uFlow,uSpeed,uGain; uniform vec3 uC; varying float vU; varying vec3 vN; varying vec3 vV; void main(){ float p=fract(vU*7.-uT*uSpeed*3.); float pk=smoothstep(.0,.08,p)*exp(-p*7.)*uFlow; float f=pow(abs(dot(vN,vV)),.7); float a=clamp((.16+pk*1.0)*uOn*f,0.,1.); vec3 c=uC*(.55+pk*.9)*uGain; gl_FragColor=vec4(dither3(c,gl_FragCoord.xy),a); }',
  });
  const coreM = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, core, 8, false), m);
  g.add(sheath, coreM); g.userData.U = u; return g;
}

/* Soft membrane: stacked translucent discs, edge-weighted, rippling; alpha-blended + dithered so it never bands or clips. */
export function veil(radius, color, { layers = 4, ring = true } = {}) {
  const g = new THREE.Group(); const U = { uT: { value: 0 }, uAmp: { value: 0 }, uPass: { value: 0 }, uC: { value: new THREE.Color(color) }, uK: { value: 1 } };
  const geo = new THREE.CircleGeometry(radius, 96);
  for (let i = 0; i < layers; i++) {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uL: { value: i }, uOp: { value: 1 / (1 + i * 0.6) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: DITHER + `uniform float uT,uAmp,uPass,uL,uOp,uK; uniform vec3 uC; varying vec2 vP;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){
          float R=${radius.toFixed(3)}; float r=length(vP)/R; float a=atan(vP.y,vP.x);
          float wave=sin(r*(14.+uL*3.)-uT*(1.6+uL*.4)-uPass*8.)*.5+.5; float n=vn(vP*3.2+vec2(uT*.12*(1.+uL*.3),uL*7.))+.5*vn(vP*7.-uT*.1);
          float edge=smoothstep(.55,1.,r)*(1.-smoothstep(.985,1.,r));
          float body=(.012+.035*n)*(1.-r*.5)+edge*.22+wave*uAmp*.07*(1.-r);
          float pass=exp(-pow((r-fract(uPass*.55))*7.,2.))*step(uPass,1.8)*smoothstep(0.,.1,uPass)*.5;
          float al=clamp((body+pass)*uOp*uK,0.,.8)*(1.-smoothstep(.97,1.,r));
          vec3 col=uC*(.45+.35*n+pass*1.0);
          gl_FragColor=vec4(dither3(col,gl_FragCoord.xy),al);
        }`,
    });
    const d = new THREE.Mesh(geo, m); d.position.z = (i - (layers - 1) / 2) * 0.035; d.renderOrder = 3; g.add(d);
  }
  g.userData.setU = (k, v) => g.children.forEach((c) => (c.material.uniforms[k].value = v));
  return g;
}

/* Catmull-Rom path from the shared JSON used by both Blender (stanchions) and the browser (pipe). */
export const pathCurve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
export { preload };
