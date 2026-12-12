import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { instanceGLB } from '../core/assets.js';
import { roughTex, rng, applyPBR, ensureUV1 } from '../core/kit.js';

/* Shared environment kit for the Thozha facility (chapters 1-3 and the dark chamber of chapter 4).
   - makeHall: the downloaded Sci-Fi Hallway (CC BY, Seesha), decimated to 67k tris in Blender
     (blender/build_hall.py) and re-surfaced: anodised gunmetal, deep graphite paint, emissive strips as
     the only practical light. Real PointLights are placed at the strip clusters so the light the strips
     emit actually falls on walls, desk and people.
   - mirrorFloor: a planar-reflection floor (three Reflector) with a roughness-broken, blurred, Fresnel
     weighted reflection over a dark resin base, so a bright wordmark or screen has a believable reflection.
   - dustInBeams: motes that only become visible inside the volume of the light shafts. */
export const FLOOR_Y = -0.262;

export function makeHall(scene, ctx, { lights = 7, lightIntensity = 1.5, lightColor = '#8aa2ff', stripI = 0.5 } = {}) {
  const hall = { group: null, strips: [], practicals: [], ready: false, box: new THREE.Box3(), origin: new THREE.Vector3(0.5, 0, -1.2), U: { uFront: { value: 100 }, uOrigin: { value: new THREE.Vector3(0.5, 0, -1.2) } } };
  hall.ready0 = instanceGLB('hall').then(({ scene: h }) => {
    const stripPts = [];
    h.traverse((o) => {
      if (!o.isMesh) return; o.receiveShadow = false; o.castShadow = false;
      const n = o.material.name || ''; const m = o.material.clone();
      if (n.startsWith('1emm')) {
        m.emissive = new THREE.Color('#7f98ff'); m.emissiveIntensity = stripI; m.color.set('#000'); hall.strips.push(m);
        // ignition wavefront: strips emit only inside a radius that grows from the desk outward (setLit)
        m.onBeforeCompile = (sh) => {
          sh.uniforms.uFront = hall.U.uFront; sh.uniforms.uOrigin = hall.U.uOrigin;
          sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
          sh.fragmentShader = 'varying vec3 vWP; uniform float uFront; uniform vec3 uOrigin;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(uFront, uFront - 1.4, length(vWP - uOrigin));');
        }; m.customProgramCacheKey = () => 'thozha-hall-strip';
        const p = o.geometry.attributes.position, v = new THREE.Vector3(); o.updateWorldMatrix(true, false);
        for (let i = 0; i < p.count; i += 3) stripPts.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).clone());
      } else if (n.startsWith('1Metal.')) { m.color.set('#232831'); m.metalness = 0.8; m.roughness = 0.62; if (o.geometry.attributes.uv) applyPBR(m, 'MetalPlates006', { repeat: 3, tint: '#5a6270', normal: 0.8, skip: 'rough' }); else m.roughnessMap = roughTex(); }
      else if (n.startsWith('1Metal_painted')) { m.color.set('#12151b'); m.roughness = 0.58; if (o.geometry.attributes.uv) applyPBR(m, 'painted_concrete', { repeat: 2, tint: '#3a404c', normal: 0.6, rough: 0.7, skip: 'ao' }); }
      else if (n.startsWith('1Plastic')) { m.color.set('#2a2722'); m.roughness = 0.55; }
      else if (n.startsWith('1Glass')) { m.color.set('#0a1222'); m.roughness = 0.08; m.metalness = 0.9; }
      else if (n.startsWith('1Rubber')) { m.color.set('#050506'); }
      m.envMapIntensity = 0.35; o.material = m;
    });
    scene.add(h); hall.group = h; hall.box.setFromObject(h);
    // practical lights: bin the emissive strip vertices on a 1.3 m grid, light the busiest cells
    const cells = new Map();
    stripPts.forEach((p) => { const k = `${Math.round(p.x / 1.3)},${Math.round(p.y / 1.3)},${Math.round(p.z / 1.3)}`; const c = cells.get(k) || { n: 0, s: new THREE.Vector3() }; c.n++; c.s.add(p); cells.set(k, c); });
    [...cells.values()].sort((a, b) => b.n - a.n).slice(0, lights).forEach((c) => {
      const pl = new THREE.PointLight(lightColor, lightIntensity, 2.6, 2); pl.position.copy(c.s).multiplyScalar(1 / c.n);
      // the strips sit on the walls; pull each light 0.4 m into the room and cut its range to 2.6 m, so it washes the nearby wall and does not put specular hot spots on the desk or people
      const pull = new THREE.Vector3(0.47 - pl.position.x, 1.0 - pl.position.y, 0).setLength(0.4); pl.position.add(pull); scene.add(pl); hall.practicals.push(pl);
    });
    hall.ready = true;
  });
  // v 0..1: the ignition front travels outward from `origin` (the desk); practical lights follow it
  hall.setLit = (v) => {
    const front = v >= 1 ? 100 : v * 11; hall.U.uFront.value = front; hall.U.uOrigin.value.copy(hall.origin);
    hall.strips.forEach((m) => (m.emissiveIntensity = stripI * Math.min(1, v * 3)));
    hall.practicals.forEach((l) => { const d = l.position.distanceTo(hall.origin); l.intensity = lightIntensity * THREE.MathUtils.smoothstep(front - d, 0, 1.6); });
  };
  return hall;
}

const MIRROR = {
  name: 'ThozhaMirror',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tRough: { value: null }, uBlur: { value: 0.006 }, uGain: { value: 0.6 }, uFade: { value: 0.08 } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse, tRough; uniform float uBlur, uGain, uFade; varying vec4 vUv; varying vec3 vW;
    void main(){
      vec2 uv = vUv.xy / vUv.w; float n = texture2D(tRough, vW.xz * 0.23).r - 0.5; float n2 = texture2D(tRough, vW.xz * 0.9 + 3.1).r - 0.5;
      vec3 acc = vec3(0.); float tot = 0.;
      for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996; float r = sqrt((float(i) + .5) / 12.);
        vec2 o = vec2(cos(a), sin(a)) * r * uBlur * (1. + 2.5 * abs(n)); acc += texture2D(tDiffuse, uv + o + vec2(n * 0.012, n2 * 0.006)).rgb; tot += 1.; }
      acc /= tot;
      float d = length(vW.xz - cameraPosition.xz); float f = exp(-d * uFade);
      gl_FragColor = vec4(acc * color * uGain * f, 1.);
      #include <colorspace_fragment>
    }`,
};
MIRROR.fragmentShader = MIRROR.fragmentShader.replace('#include <colorspace_fragment>', '');

/* Mirror floor. The reflector is additive over a dark resin floor, so only light (never black) is added. */
export function mirrorFloor(scene, ctx, { y = FLOOR_Y, size = 30, tint = '#9db0ff', gain = 0.7, blur = 0.006, base = '#05060a', fade = 0.07 } = {}) {
  const grp = new THREE.Group();
  const t = roughTex().clone(); t.repeat.set(1, 1); t.needsUpdate = true;
  const baseM = new THREE.Mesh(new THREE.CircleGeometry(size, 48), new THREE.MeshPhysicalMaterial({ color: base, metalness: 0.2, roughness: 0.5, roughnessMap: roughTex(), clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.1 }));
  applyPBR(baseM.material, 'Concrete034', { repeat: Math.round(size * 1.2), tint: new THREE.Color(base).multiplyScalar(3), normal: 0.7, skip: 'rough' }); ensureUV1(baseM.geometry);
  baseM.rotation.x = -Math.PI / 2; baseM.position.y = y - 0.003; baseM.receiveShadow = true; grp.add(baseM);
  let refl = null;
  if (ctx.quality() === 'high') {
    const px = Math.min(1, ctx.renderer.getPixelRatio());
    refl = new Reflector(new THREE.CircleGeometry(size, 48), { textureWidth: Math.round(innerWidth * px * 0.5), textureHeight: Math.round(innerHeight * px * 0.5), clipBias: 0.003, color: tint, shader: MIRROR, multisample: 0 });
    refl.material.uniforms.tRough.value = roughTex(); refl.material.uniforms.uBlur.value = blur; refl.material.uniforms.uGain.value = gain; refl.material.uniforms.uFade.value = fade;
    refl.material.transparent = true; refl.material.blending = THREE.AdditiveBlending; refl.material.depthWrite = false; refl.material.toneMapped = false;
    refl.rotation.x = -Math.PI / 2; refl.position.y = y + 0.006; refl.renderOrder = 1; grp.add(refl); // just above the hall's floor plates (flat top at y = -0.26)
  }
  scene.add(grp);
  return { group: grp, base: baseM, refl, setGain: (g) => refl && (refl.material.uniforms.uGain.value = g), dispose: () => refl && refl.dispose() };
}

/* Dust motes visible only inside light shafts. beams: [{ x, z, top, bottom, r0, r1 }] vertical cones. */
export function dustInBeams(count, box, beams, { size = 0.012, color = '#cfd9ff', seed = 4, base = 0.02 } = {}) {
  const R = rng(seed), p = new Float32Array(count * 3), ph = new Float32Array(count);
  for (let i = 0; i < count; i++) { p.set([box.min.x + R() * (box.max.x - box.min.x), box.min.y + R() * (box.max.y - box.min.y), box.min.z + R() * (box.max.z - box.min.z)], i * 3); ph[i] = R() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const B = beams.slice(0, 6); while (B.length < 6) B.push({ x: 999, z: 999, top: 0, bottom: 0, r0: 0, r1: 0 });
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uS: { value: size * 700 }, uBase: { value: base }, uB: { value: B.map((b) => new THREE.Vector4(b.x, b.z, b.top, b.bottom)) }, uR: { value: B.map((b) => new THREE.Vector2(b.r0, b.r1)) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT, uS, uBase; uniform vec4 uB[6]; uniform vec2 uR[6]; attribute float aPh; varying float vA;
      void main(){ vec3 p = position; p.x += sin(uT*.11 + aPh)*.25; p.y += sin(uT*.07 + aPh*1.3)*.22 - fract(uT*.004 + aPh)*0.; p.z += cos(uT*.09 + aPh)*.25;
        float lit = 0.; for (int i=0;i<6;i++){ vec4 b = uB[i]; float f = clamp((b.z - p.y)/max(b.z - b.w, .01), 0., 1.); float rad = mix(uR[i].x, uR[i].y, f);
          float d = length(p.xz - b.xy); lit += smoothstep(rad, rad*.35, d) * step(b.w, p.y) * step(p.y, b.z) * (1.-f*.55); }
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = uS / -mv.z * (.6 + .8*fract(aPh*7.31)); vA = (uBase + lit * 3.2) * (.45 + .55*sin(uT*.6 + aPh*9.)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA; gl_FragColor = vec4(uC * a, a); }',
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.userData.tick = (t) => (m.uniforms.uT.value = t); return pts;
}

/* Volumetric light shaft: a soft cone with a bright core, gentle falloff down its length and slow drifting streaks. */
export function lightShaft({ color = '#9bb0ff', len = 3, r0 = 0.08, r1 = 0.8, opacity = 0.5 } = {}) {
  const geo = new THREE.CylinderGeometry(r0, r1, len, 56, 1, true); geo.translate(0, -len / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uO: { value: opacity }, uL: { value: len }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vY; varying float vA; varying vec3 vN; varying vec3 vV; uniform float uL; void main(){ vY = -position.y / uL; vA = atan(position.z, position.x); vec4 w = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
    fragmentShader: 'uniform vec3 uC; uniform float uO, uT; varying float vY; varying float vA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.3); float streak = .78 + .22 * sin(vA * 9. + uT * .15 + vY * 4.) * sin(vA * 5. - uT * .1); float a = uO * f * pow(1. - vY, 1.25) * smoothstep(0., .05, vY) * streak; gl_FragColor = vec4(uC * a, a); }',
  });
  const m = new THREE.Mesh(geo, mat); m.userData.tick = (t) => (mat.uniforms.uT.value = t); return m;
}
