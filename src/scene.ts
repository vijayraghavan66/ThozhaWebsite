import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

// "Cairn": seven scanned stones, balanced. Each stone is a spring-damped body
// around its rest pose. The pointer pushes; press-and-drag lifts one stone;
// release and the stack settles back, upper stones lagging the ones below.

type Cam = { pos: number[]; quat: number[]; lens: number; sensor: number };
type Body = {
  mesh: THREE.Object3D; rest: THREE.Vector3; restQ: THREE.Quaternion;
  off: THREE.Vector3; vel: THREE.Vector3; tilt: THREE.Vector2; tiltV: THREE.Vector2; mass: number; level: number;
};

const SHOTS = ["cam_hero", "cam_low", "cam_detail", "cam_wide", "cam_hero"] as const;

export class Stage {
  ready: Promise<void>;
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
  private cams: Record<string, { p: THREE.Vector3; q: THREE.Quaternion; fov: number }> = {};
  private bodies: Body[] = [];
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2(9, 9);
  private ndcPrev = new THREE.Vector2();
  private pVel = 0;
  private pressed = false;
  private grab: Body | null = null;
  private grabPlane = new THREE.Plane();
  private grabPoint = new THREE.Vector3();
  private grabStart = new THREE.Vector3();
  private camP = new THREE.Vector3(); private camQ = new THREE.Quaternion(); private camFov = 40;
  private camV = new THREE.Vector3();
  private paused = false;
  private last = 0;
  private sun!: THREE.DirectionalLight;
  private reduce: boolean;
  private height = 3;
  private tmp = new THREE.Vector3();
  private settleEnergy = 0;

  constructor(canvas: HTMLCanvasElement, o: { reduce: boolean; onProgress: (p: number) => void }) {
    this.reduce = o.reduce;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.resize(); addEventListener("resize", () => this.resize());

    const mgr = new THREE.LoadingManager();
    mgr.onProgress = (_u, a, b) => o.onProgress(a / b);
    this.ready = this.build(mgr);
  }

  private async build(mgr: THREE.LoadingManager) {
    const s = this.scene;
    const [hdr, gltf, camJson] = await Promise.all([
      new HDRLoader(mgr).loadAsync("/env/dusk.hdr"),
      new GLTFLoader(mgr).setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/cairn.glb"),
      fetch("/models/cairn-cameras.json").then((r) => r.json()),
    ]);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    s.environment = hdr; s.background = hdr; s.environmentIntensity = 0.55; s.backgroundIntensity = 0.55;
    s.fog = new THREE.Fog(0xcbb3a6, 30, 150);

    // Sun matches Blender: low, warm, from front-right, long shadows across the pan.
    const sun = (this.sun = new THREE.DirectionalLight(0xffb87a, 4.2));
    sun.position.set(7, 3.2, 8.5); sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -4, near: 0.5, far: 40 });
    s.add(sun);
    const rim = new THREE.DirectionalLight(0x9db4ff, 0.9); rim.position.set(-3, 3, -4); s.add(rim);

    // Ground: scanned dry pan, tiled; physically shadowed.
    const tl = new THREE.TextureLoader(mgr);
    const tex = (n: string, srgb = false) => {
      const t = tl.load(`/tex/ground_${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26);
      t.anisotropy = this.r.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 96).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: tex("Diffuse", true), normalMap: tex("nor_gl"), roughnessMap: tex("Rough"), color: 0xd8c4b4 }));
    ground.receiveShadow = true; s.add(ground);

    this.height = camJson.height;
    for (const [k, c] of Object.entries(camJson.cameras as Record<string, Cam>)) {
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(c.sensor / (2 * c.lens) / (this.cam.aspect >= 1.6 ? 1.6 : this.cam.aspect)));
      // exported quat is the basis-conjugated rotation; the camera's own -Z/+Y frame needs C applied on the right
      const C = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
      this.cams[k] = { p: new THREE.Vector3(...c.pos), q: new THREE.Quaternion(...c.quat).multiply(C), fov };
    }

    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      (m.material as THREE.MeshStandardMaterial).envMapIntensity = 0.6;
    });
    s.add(gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    const stones: THREE.Object3D[] = [];
    gltf.scene.traverse((o) => { if (/^stone_\d$/.test(o.name)) stones.push(o); });
    stones
      .sort((a, b) => +a.name.split("_")[1] - +b.name.split("_")[1]);
    stones.forEach((m, i) => {
      const box = new THREE.Box3().setFromObject(m); const size = box.getSize(new THREE.Vector3());
      this.bodies.push({ mesh: m, rest: m.position.clone(), restQ: m.quaternion.clone(), off: new THREE.Vector3(),
        vel: new THREE.Vector3(), tilt: new THREE.Vector2(), tiltV: new THREE.Vector2(), mass: size.x * size.y * size.z, level: i });
    });

    // the site's hero frames the cairn right of centre, low, against the sky
    this.cams.cam_hero.p.set(-2.0, 0.55, 4.7);
    this.cams.cam_hero.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(this.cams.cam_hero.p, new THREE.Vector3(-1.05, 1.75, 0), new THREE.Vector3(0, 1, 0)));
    const h = this.cams.cam_hero; this.camP.copy(h.p); this.camQ.copy(h.q); this.camFov = h.fov;
    this.r.compile(s, this.cam);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  pointer(x: number, y: number) {
    this.ndcPrev.copy(this.ndc);
    this.ndc.set(x * 2 - 1, -(y * 2 - 1));
    const d = this.ndc.distanceTo(this.ndcPrev);
    if (d < 1) this.pVel = Math.min(1, this.pVel + d * 6);
    if (this.grab) {
      this.ray.setFromCamera(this.ndc, this.cam);
      if (this.ray.ray.intersectPlane(this.grabPlane, this.tmp)) {
        const want = this.tmp.sub(this.grabPoint).add(this.grabStart).sub(this.grab.rest);
        want.clampLength(0, 0.55 + this.grab.level * 0.06); want.y = Math.max(want.y, -0.02);
        this.grab.off.lerp(want, 0.6);
      }
    }
  }

  press(down: boolean) {
    this.pressed = down;
    if (down) {
      this.ray.setFromCamera(this.ndc, this.cam);
      const hit = this.ray.intersectObjects(this.bodies.map((b) => b.mesh), true)[0];
      let o: THREE.Object3D | null = hit ? hit.object : null;
      while (o && !this.bodies.some((x) => x.mesh === o)) o = o.parent;
      const b = o && this.bodies.find((x) => x.mesh === o);
      if (b && b.level > 0) {
        this.grab = b; this.grabPoint.copy(hit.point); this.grabStart.copy(b.mesh.position);
        this.grabPlane.setFromNormalAndCoplanarPoint(this.cam.getWorldDirection(this.tmp).negate(), hit.point);
      }
    } else if (this.grab) {
      this.settleEnergy = 1; this.grab = null;
    }
  }

  setPaused(p: boolean) { this.paused = p; this.last = 0; }
  get grabbing() { return !!this.grab; }
  project(i: number) { const v = new THREE.Box3().setFromObject(this.bodies[i].mesh).getCenter(new THREE.Vector3()).project(this.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
  get disturbance() { return this.bodies.reduce((a, b) => a + b.off.length() + Math.abs(b.tilt.x) + Math.abs(b.tilt.y), 0); }
  get shot() { return this.camP.toArray(); }

  update(t: number, p: number) {
    if (this.paused || !this.bodies.length) return;
    const dt = Math.min(0.033, this.last ? t - this.last : 0.016); this.last = t;

    // Camera: piecewise path between authored shots. Target pose from scroll;
    // camera position is critically damped (ω≈2.4 rad/s → ~1.6 s settle), so
    // flicks can't jerk it and gentle scrolls still move it visibly.
    const i = Math.min(SHOTS.length - 2, Math.floor(p)), f = THREE.MathUtils.smootherstep(p - i, 0, 1);
    const A = this.cams[SHOTS[i]], B = this.cams[SHOTS[i + 1]];
    const tp = this.tmp.lerpVectors(A.p, B.p, f);
    // gentle arc so moves read as dolly + crane rather than straight lines
    tp.y += Math.sin(f * Math.PI) * 0.35;
    const w = this.reduce ? 30 : 2.4;
    const a = tp.sub(this.camP).multiplyScalar(w * w).addScaledVector(this.camV, -2 * w);
    this.camV.addScaledVector(a, dt); this.camP.addScaledVector(this.camV, dt);
    const tq = new THREE.Quaternion().slerpQuaternions(A.q, B.q, f);
    this.camQ.slerp(tq, 1 - Math.exp(-dt * (this.reduce ? 30 : 2.6)));
    this.camFov += (THREE.MathUtils.lerp(A.fov, B.fov, f) - this.camFov) * (1 - Math.exp(-dt * 2.6));
    // breath of handheld parallax from the pointer (≤ 4 cm), never a spin
    const par = this.reduce ? 0 : 0.04;
    this.cam.position.copy(this.camP).add(new THREE.Vector3(this.ndc.x * par, this.ndc.y * par * 0.5, 0).applyQuaternion(this.camQ));
    this.cam.quaternion.copy(this.camQ);
    if (Math.abs(this.cam.fov - this.camFov) > 0.01) { this.cam.fov = this.camFov; this.cam.updateProjectionMatrix(); }

    // Pointer push: stones near the ray get a small impulse along the pointer
    // direction, scaled down by mass. Upper stones are lighter, so they lean more.
    this.pVel *= Math.exp(-dt * 5);
    this.ray.setFromCamera(this.ndc, this.cam);
    const dir = this.tmp.set(this.ndc.x - this.ndcPrev.x, 0, -(this.ndc.y - this.ndcPrev.y));
    for (const b of this.bodies) {
      if (b === this.grab) continue;
      const world = b.mesh.getWorldPosition(new THREE.Vector3());
      const d = this.ray.ray.distanceToPoint(world);
      const reach = 0.5 + b.level * 0.03;
      if (d < reach && b.level > 0 && !this.reduce) {
        const k = (1 - d / reach) ** 2 * (0.25 + this.pVel * 1.6) / Math.max(0.4, b.mass * 6);
        b.tiltV.x += dir.z * k * 40; b.tiltV.y -= dir.x * k * 40;
      }
    }

    this.ndcPrev.copy(this.ndc); // pointer delta is consumed once per frame

    // Springs. Each stone also inherits half of the offset of the stone below
    // it, so a lifted lower stone carries the column, and the column settles
    // top-last — the visible "weight" in the motion.
    for (let j = 0; j < this.bodies.length; j++) {
      const b = this.bodies[j], below = j ? this.bodies[j - 1] : null;
      const k = 34 / (1 + b.mass * 2), c = 2 * Math.sqrt(k) * 0.42; // underdamped: one soft wobble
      if (b !== this.grab) {
        // rest = 0; the stone below drags it along only while it is moving (velocity coupling),
        // so every stone still returns to its own rest pose.
        if (below) b.vel.addScaledVector(below.vel, 0.12 * dt * 60 * 0.1);
        b.vel.addScaledVector(b.off, -k * dt).addScaledVector(b.vel, -c * dt);
        b.off.addScaledVector(b.vel, dt);
        if (b.off.y < -0.002) { b.off.y = -0.002; b.vel.y *= -0.2; }
      }
      const tk = 46, tc = 2 * Math.sqrt(tk) * 0.36;
      if (below) b.tiltV.addScaledVector(below.tiltV, 0.02);
      b.tiltV.addScaledVector(b.tilt, -tk * dt).addScaledVector(b.tiltV, -tc * dt);
      b.tilt.addScaledVector(b.tiltV, dt);
      b.tilt.clampScalar(-0.22, 0.22);
      b.mesh.position.copy(b.rest).add(b.off);
      b.mesh.quaternion.copy(b.restQ).premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(b.tilt.x, 0, b.tilt.y)));
    }
    this.settleEnergy *= Math.exp(-dt * 2);

    // Sun creeps lower as you reach the end: dusk becomes evening.
    this.sun.intensity = THREE.MathUtils.lerp(4.2, 2.6, Math.min(1, p / (SHOTS.length - 1)));
    this.r.render(this.scene, this.cam);
  }
}
