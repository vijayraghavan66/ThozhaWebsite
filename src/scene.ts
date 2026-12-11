import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "postprocessing";

/**
 * The whole site renders one continuous space: a travertine courtyard at dusk,
 * a teal reflecting pool, and the Thozha form — a thick glass lens on a stepped
 * plinth. Scroll moves a camera along authored shots; the pointer physically
 * dents the glass (spring-driven vertex displacement) and ripples the pool.
 */

type Shot = { pos: THREE.Vector3; look: THREE.Vector3; fov: number };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Authored shots, one per page section (hero, intro, features, showcase, how, close).
const SHOTS: Shot[] = [
  { pos: V(0.0, 1.9, 6.4), look: V(0.0, 1.55, 0), fov: 32 },   // hero: frontal, low, lots of sky
  { pos: V(2.6, 1.7, 3.4), look: V(0.15, 1.55, 0), fov: 30 },  // intro: 3/4 portrait of the form
  { pos: V(-3.4, 2.0, 4.6), look: V(0.2, 1.5, 0), fov: 34 },   // features: high, agents orbit visible
  { pos: V(-2.2, 1.1, 4.4), look: V(0.6, 1.55, -0.2), fov: 38 }, // showcase: low, close, through-glass
  { pos: V(4.8, 2.6, 6.8), look: V(-0.6, 1.2, -1.5), fov: 34 }, // how: wide, architecture
  { pos: V(0.0, 1.35, 9.5), look: V(0.0, 1.7, -2), fov: 28 },   // close: long lens, pool foreground
];

export class Stage {
  ready: Promise<void>;
  private r: THREE.WebGLRenderer;
  private s = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(32, 1, 0.05, 120);
  private camPos = SHOTS[0].pos.clone();
  private camVel = new THREE.Vector3();
  private look = SHOTS[0].look.clone();
  private lookVel = new THREE.Vector3();
  private fov = SHOTS[0].fov;
  private form?: THREE.Mesh;
  private agents: THREE.Mesh[] = [];
  private agentPhase = [0, 2.1, 4.2];
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2(9, 9);
  private ndcPrev = new THREE.Vector2(9, 9);
  private pointerSpeed = 0;
  private pressed = false;
  private uDent = { value: new THREE.Vector3(0, 0, 9) };
  private dent = 0; private dentVel = 0;
  private dentTarget = new THREE.Vector3(0, 0, 9);
  private uDentAmt = { value: 0 };
  private uTime = { value: 0 };
  private ripples: THREE.Vector4[] = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0));
  private rippleIdx = 0;
  private lastRipple = 0;
  private approval = 0; // 0 neutral, 1 allowed, -1 declined (decays)
  private paused = false;
  private reduce: boolean;
  private tmp = new THREE.Vector3();
  private sun!: THREE.DirectionalLight;
  private formMat!: THREE.MeshPhysicalMaterial;
  private faceGroup!: THREE.Group;
  private fibres!: THREE.Points;
  private uPulse = { value: 0 };
  private gazeYaw = 0; private gazePitch = 0;
  private nextBlink = 3; private blinkAt = -10;

  constructor(canvas: HTMLCanvasElement, opts: { reduce: boolean; onProgress: (p: number) => void }) {
    this.reduce = opts.reduce;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    if (!r.getContext()) throw new Error("no webgl");
    r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 2));
    r.toneMapping = THREE.AgXToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.s.fog = new THREE.FogExp2(0xb7a49a, 0.007);
    addEventListener("resize", () => this.resize());
    this.resize();

    const mgr = new THREE.LoadingManager();
    mgr.onProgress = (_u, a, b) => opts.onProgress(a / b);
    this.ready = Promise.all([
      new HDRLoader(mgr).loadAsync("/env/sunset.hdr"),
      new GLTFLoader(mgr).loadAsync("/models/studio.glb"),
      new GLTFLoader(mgr).loadAsync("/models/face.glb"),
    ]).then(([hdr, gltf, face]) => this.build(hdr, gltf.scene, face.scene));
  }

  private build(hdr: THREE.DataTexture, root: THREE.Object3D, faceRoot: THREE.Object3D) {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    this.s.environment = hdr;
    this.s.background = hdr;
    this.s.backgroundBlurriness = 0.06;
    this.s.backgroundIntensity = 0.85;
    this.s.environmentIntensity = 0.9;

    // Low warm sun from camera-left, raking across the plinth: long soft shadows.
    const sun = (this.sun = new THREE.DirectionalLight(0xffc89a, 3.2));
    sun.position.set(-7, 4.2, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -6; sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 6; sun.shadow.camera.bottom = -3;
    sun.shadow.radius = 6; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    this.s.add(sun);
    // Cool sky fill from behind (rim on the glass).
    const rim = new THREE.DirectionalLight(0x9fc4ff, 1.1); rim.position.set(3, 5, -6); this.s.add(rim);

    const stone = new THREE.MeshPhysicalMaterial({ color: 0xd7c3a8, roughness: 0.78, sheen: 0.3, sheenColor: 0xffe0c0 });
    stoneGrain(stone);
    const darkStone = stone.clone(); darkStone.color.set(0xb79e82); stoneGrain(darkStone);
    const plinth = new THREE.MeshPhysicalMaterial({ color: 0xe6d6c0, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.4 });
    stoneGrain(plinth);

    // The Thozha form: thick, faintly tinted optical glass with dispersion.
    this.formMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.7, ior: 1.52,
      dispersion: 4, attenuationColor: new THREE.Color(0x7fd6d2), attenuationDistance: 2.2,
      iridescence: 0.25, iridescenceIOR: 1.3, specularIntensity: 1, envMapIntensity: 1.2,
    });
    this.injectDent(this.formMat);
    const agentMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd9a0, metalness: 0, roughness: 0.08, transmission: 0.9, thickness: 0.4, ior: 1.45, iridescence: 1, iridescenceIOR: 1.6, emissive: 0xffa545, emissiveIntensity: 0.9, envMapIntensity: 1.2,
    });

    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const m = o as THREE.Mesh;
      m.castShadow = m.receiveShadow = true;
      if (m.name === "ThozhaForm") { m.visible = false; m.castShadow = false; }
      else if (m.name.startsWith("Agent")) { m.material = agentMat; this.agents.push(m); }
      else if (m.name.startsWith("Plinth")) m.material = plinth;
      else if (m.name.startsWith("Floor")) m.material = darkStone;
      else if (m.name === "PoolRim") { m.material = plinth; }
      else m.material = stone;
    });
    // The face: optical glass over an inner luminous fibre layer that follows the same surface.
    let faceMesh!: THREE.Mesh;
    faceRoot.traverse((o) => { if ((o as THREE.Mesh).isMesh) faceMesh = o as THREE.Mesh; });
    faceMesh.material = this.formMat; faceMesh.castShadow = false;
    faceMesh.geometry.computeBoundingBox();
    const fb = faceMesh.geometry.boundingBox!, fs = 1.0;
    faceMesh.scale.setScalar(fs);
    this.faceGroup = new THREE.Group();
    this.faceGroup.position.set(0, 1.55, 0);
    this.faceGroup.add(faceMesh);
    this.form = faceMesh;
    // inner light: points sampled on vertices, pulled 6% inside, warm gold, slowly flowing
    const pos = faceMesh.geometry.attributes.position, nrm = faceMesh.geometry.attributes.normal;
    const pts: number[] = [], ph: number[] = [];
    for (let i = 0; i < pos.count; i += 3) {
      pts.push(pos.getX(i) - nrm.getX(i) * 0.05, pos.getY(i) - nrm.getY(i) * 0.05, pos.getZ(i) - nrm.getZ(i) * 0.05);
      ph.push(Math.random());
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    pg.setAttribute("ph", new THREE.Float32BufferAttribute(ph, 1));
    const pm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.uTime, uPulse: this.uPulse, uPx: { value: Math.min(devicePixelRatio, 2) } },
      vertexShader: `attribute float ph; uniform float uTime; uniform float uPulse; uniform float uPx; varying float vA;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;
          float flow = 0.5+0.5*sin(position.y*5.0 - uTime*1.2 + ph*6.28);
          vA = (0.12 + 0.6*flow*flow + uPulse*0.5) * (0.4+0.6*ph);
          gl_PointSize = (1.4 + 1.6*ph) * uPx * (3.0/ -mv.z) * 2.0; }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard;
        gl_FragColor = vec4(vec3(1.0,0.78,0.45)*vA*smoothstep(0.5,0.0,d), 1.0); }`,
    });
    this.fibres = new THREE.Points(pg, pm);
    faceMesh.add(this.fibres);
    this.s.add(this.faceGroup);
    void fb;
    this.agents.sort((a, b) => a.name.localeCompare(b.name));
    this.s.add(root);

    // Teal reflecting pool with pointer ripples (normal perturbation on a Reflector).
    const pool = new Reflector(new THREE.PlaneGeometry(11.6, 4.6), {
      textureWidth: innerWidth * 0.6, textureHeight: innerHeight * 0.6, color: 0x5d8f8c, clipBias: 0.002,
    });
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.125, 4.5);
    this.rippleShader(pool.material as THREE.ShaderMaterial);
    this.s.add(pool);
    (this as any).pool = pool;
  }

  /** Spring-driven Gaussian dent in object space, plus a slow breathing swell. */
  private injectDent(m: THREE.MeshPhysicalMaterial) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDent = this.uDent; sh.uniforms.uDentAmt = this.uDentAmt; sh.uniforms.uTime = this.uTime;
      sh.vertexShader = "uniform vec3 uDent; uniform float uDentAmt; uniform float uTime;\n" + sh.vertexShader
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
          float dd = distance(position, uDent);
          float g = exp(-dd*dd*16.0);
          // analytic normal tilt so highlights slide across the dent
          objectNormal = normalize(objectNormal + (position-uDent) * g * uDentAmt * 3.0);`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float breath = 1.0 + 0.012*sin(uTime*0.9 + position.y*2.0);
          transformed *= breath;
          transformed -= normal * g * uDentAmt * 0.12;
          // ring that rolls outward from the dent
          transformed += normal * uDentAmt * 0.04 * sin(dd*14.0 - uTime*6.0) * exp(-dd*2.5);`);
    };
  }

  private rippleShader(m: THREE.ShaderMaterial) {
    m.uniforms.uRip = { value: this.ripples };
    m.uniforms.uTime = this.uTime;
    m.fragmentShader = m.fragmentShader
      .replace("uniform sampler2D tDiffuse;", "uniform sampler2D tDiffuse; uniform vec4 uRip[6]; uniform float uTime; varying vec2 vPlane;")
      .replace("vec4 base = texture2DProj( tDiffuse, vUv );", `
        vec2 off = vec2(0.0);
        for (int i=0;i<6;i++){ vec4 r=uRip[i]; float age=uTime-r.z; if(age<0.0||age>3.0) continue;
          vec2 d=vPlane-r.xy; float l=length(d)+1e-4; float w=l-age*1.6;
          off += d/l * sin(w*16.0) * exp(-w*w*6.0) * (1.0-age/3.0) * r.w; }
        vec4 uvp = vUv; uvp.xy += off * 0.06 * uvp.w;
        vec4 base = texture2DProj( tDiffuse, uvp );
        base.rgb *= 0.88 + 0.12*clamp(1.0-length(off),0.0,1.0);`);
    m.vertexShader = m.vertexShader
      .replace("void main() {", "varying vec2 vPlane; void main() { vPlane = position.xy;");
    m.needsUpdate = true;
  }

  pointer(x: number, y: number, _type: string) {
    this.ndc.set(x * 2 - 1, -(y * 2 - 1));
  }
  press(v: boolean) { this.pressed = v; }
  approve(yes: boolean) { this.approval = yes ? 1 : -1; }
  setPaused(p: boolean) { this.paused = p; }

  private resize() {
    this.r.setSize(innerWidth, innerHeight, false);
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.updateProjectionMatrix();
  }

  private lastT = 0;
  update(t: number, p: number, scrollVel: number) {
    if (this.paused || !this.form) return;
    const dt = Math.min(0.05, t - (this.lastT || t)); this.lastT = t;
    this.uTime.value = t;

    // --- Camera: Catmull-Rom between neighbouring shots, then a critically
    // damped spring (ω≈2.4 → ~1.6 s settle) so motion is slow and steady no
    // matter how hard the visitor scrolls.
    const i = Math.min(SHOTS.length - 2, Math.floor(p)), f = smooth(p - i);
    const a = SHOTS[Math.max(0, i - 1)], b = SHOTS[i], c = SHOTS[i + 1], d = SHOTS[Math.min(SHOTS.length - 1, i + 2)];
    const tPos = catmull(a.pos, b.pos, c.pos, d.pos, f, this.tmp.clone());
    const tLook = catmull(a.look, b.look, c.look, d.look, f, new THREE.Vector3());
    // portrait screens: pull back so the form stays framed
    if (this.cam.aspect < 0.8) tPos.sub(tLook).multiplyScalar(1.45).add(tLook);
    const w = this.reduce ? 12 : 2.4;
    spring(this.camPos, this.camVel, tPos, w, dt);
    spring(this.look, this.lookVel, tLook, w, dt);
    this.fov += (THREE.MathUtils.lerp(b.fov, c.fov, f) - this.fov) * (1 - Math.exp(-dt * 2.4));
    // subtle hand-held parallax from pointer, bounded
    const px = THREE.MathUtils.clamp(this.ndc.x, -1, 1), py = THREE.MathUtils.clamp(this.ndc.y, -1, 1);
    this.cam.position.copy(this.camPos).add(this.tmp.set(px * 0.12, py * 0.06, 0));
    this.cam.fov = this.fov; this.cam.updateProjectionMatrix();
    this.cam.lookAt(this.look);

    // --- Pointer physics on the glass.
    const moved = this.ndc.distanceTo(this.ndcPrev); this.ndcPrev.copy(this.ndc);
    this.pointerSpeed += (Math.min(moved / Math.max(dt, 1e-3), 6) - this.pointerSpeed) * Math.min(1, dt * 8);
    this.ray.setFromCamera(this.ndc, this.cam);
    const hit = this.ray.intersectObject(this.form, false)[0];
    let target = 0;
    if (hit) {
      this.dentTarget.copy(this.form.worldToLocal(hit.point.clone()));
      target = 0.25 + Math.min(this.pointerSpeed, 4) * 0.12 + (this.pressed ? 0.6 : 0);
    }
    this.uDent.value.lerp(this.dentTarget, 1 - Math.exp(-dt * 14));
    // underdamped spring on dent depth: overshoots once, then settles (glass "rings")
    const k = 60, damp = 7;
    this.dentVel += (k * (target - this.dent) - damp * this.dentVel) * dt;
    this.dent += this.dentVel * dt;
    this.uDentAmt.value = this.dent;

    // Pool ripples from pointer over the water.
    const pool = (this as any).pool as THREE.Mesh;
    const ph = this.ray.intersectObject(pool, false)[0];
    if (ph && (this.pointerSpeed > 0.4 || this.pressed) && t - this.lastRipple > 0.12) {
      const l = pool.worldToLocal(ph.point.clone());
      this.ripples[this.rippleIdx++ % 6].set(l.x, l.y, t, Math.min(1, 0.35 + this.pointerSpeed * 0.2 + (this.pressed ? 0.5 : 0)));
      this.lastRipple = t;
    }

    // --- Form slowly turns; scroll velocity adds a little inertia (weight).
    // Gaze: the head eases toward the pointer (bounded, spring-smoothed), over a slow idle drift
    // and breathing. Scroll adds a small yaw so the profile still reveals through the sections.
    const gazeYaw = px * 0.35 * (hit ? 0.6 : 1), gazePitch = -py * 0.18;
    const idleYaw = Math.sin(t * 0.12) * 0.1 + p * 0.12;
    const idlePitch = Math.sin(t * 0.31) * 0.02;
    const k2 = 1 - Math.exp(-dt * 3);
    this.gazeYaw += (gazeYaw + idleYaw - this.gazeYaw) * k2;
    this.gazePitch += (gazePitch + idlePitch - this.gazePitch) * k2;
    this.form.rotation.y = this.gazeYaw;
    this.form.rotation.x = this.gazePitch;
    this.form.rotation.z = THREE.MathUtils.clamp(scrollVel * 0.004, -0.08, 0.08) * 0.5 + this.form.rotation.z * 0.5;
    // Optical "blink": the inner light dips briefly every 4–7 s, then returns.
    if (t > this.nextBlink) { this.blinkAt = t; this.nextBlink = t + 4 + Math.random() * 3; }
    const bt = (t - this.blinkAt) / 0.28;
    const blink = bt >= 0 && bt < 1 ? Math.sin(bt * Math.PI) : 0;
    // glass thickens toward the close-up "through-glass" shot: a slow optical warp
    const through = Math.exp(-((p - 3) ** 2) * 2.2);
    this.formMat.thickness = 0.7 + through * 1.2;
    this.formMat.dispersion = 4 + through * 6;

    // --- Agents: hidden inside at hero; emerge and orbit for features;
    // line up toward the camera for control; settle on the plinth after.
    this.approval *= Math.exp(-dt * 0.6);
    const emerge = smooth(THREE.MathUtils.clamp(p - 1.2, 0, 1));
    this.agents.forEach((ag, k) => {
      const ang = this.agentPhase[k] + t * (0.22 + k * 0.03);
      const rad = 1.7 + 0.1 * Math.sin(t * 0.5 + k);
      const orbit = V(Math.cos(ang) * rad, 1.55 + Math.sin(ang * 1.3) * 0.28, Math.sin(ang) * rad);
      const line = V(-0.9 + k * 0.9, 2.35 + this.approval * 0.15 * (k === 1 ? 1 : 0.4), 0.8);
      const rest = V(Math.cos(k * 2.1) * 1.35, 0.75 + 0.18, Math.sin(k * 2.1) * 1.35);
      const ctrl = Math.exp(-((p - 3) ** 2) * 1.8);
      const settle = smooth(THREE.MathUtils.clamp(p - 3.6, 0, 1));
      const pos = V(0, 1.55, 0).lerp(orbit, emerge).lerp(line, ctrl).lerp(rest, settle);
      ag.position.lerp(pos, 1 - Math.exp(-dt * 3));
      ag.scale.setScalar(0.12 + 0.28 * emerge);
      ag.rotation.y += dt * (0.3 + k * 0.1);
      ag.visible = emerge > 0.01;
    });

    this.uPulse.value = Math.max(0, Math.max(this.approval, 0) + 0.15 * Math.sin(t * 0.8) ** 2 - blink * 0.4);
    this.sun.intensity = 3.2 - p * 0.25;
    this.r.render(this.s, this.cam);
  }
}

function smooth(x: number) { return x * x * x * (x * (x * 6 - 15) + 10); }
function spring(x: THREE.Vector3, v: THREE.Vector3, target: THREE.Vector3, w: number, dt: number) {
  // critically damped: a = w²(target-x) - 2w v
  const ax = w * w * (target.x - x.x) - 2 * w * v.x;
  const ay = w * w * (target.y - x.y) - 2 * w * v.y;
  const az = w * w * (target.z - x.z) - 2 * w * v.z;
  v.x += ax * dt; v.y += ay * dt; v.z += az * dt;
  x.addScaledVector(v, dt);
}
function catmull(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number, out: THREE.Vector3) {
  const t2 = t * t, t3 = t2 * t;
  for (const k of ["x", "y", "z"] as const) {
    out[k] = 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3);
  }
  return out;
}
/** Procedural travertine: horizontal banded pores + subtle colour variation. */
function stoneGrain(m: THREE.MeshPhysicalMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vW; void main() {")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n vW = (modelMatrix*vec4(transformed,1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", `varying vec3 vW;
      float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main() {`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float band = n3(vec3(vW.x*0.6, vW.y*7.0, vW.z*0.6));
        float pore = smoothstep(0.78,0.86,n3(vW*vec3(9.0,40.0,9.0)));
        diffuseColor.rgb *= 0.9 + 0.14*band - 0.18*pore;`);
  };
}
