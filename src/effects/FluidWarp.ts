import * as THREE from 'three';

/**
 * FluidWarp — GPU-driven pointer distortion adapted from WebGL-Fluid-Simulation.
 * Renders a 2D velocity/dye texture that reacts to mouse movement and decays over time.
 * This texture is sampled by the glass material to create optical distortion.
 */
export class FluidWarp {
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private renderer: THREE.WebGLRenderer;
  private fluidUniforms: { [key: string]: THREE.Uniform<any> };
  private fluidMaterial: THREE.ShaderMaterial;
  private fluidMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private width: number;
  private height: number;
  private pointer: { x: number; y: number; vx: number; vy: number; down: boolean };
  private lastPointer: { x: number; y: number };
  private decay: number = 0.98;

  constructor(scene: THREE.Scene, camera: THREE.Camera, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.width = 512;
    this.height = 512;

    this.pointer = { x: 0, y: 0, vx: 0, vy: 0, down: false };
    this.lastPointer = { x: 0, y: 0 };

    // Fluid simulation uniforms (velocity + dye textures)
    this.fluidUniforms = {
      resolution: new THREE.Uniform(new THREE.Vector2(this.width, this.height)),
      time: new THREE.Uniform(0),
      pointer: new THREE.Uniform(new THREE.Vector4(0, 0, 0, 0)),
      decay: new THREE.Uniform(this.decay),
      velocity: new THREE.Uniform(new THREE.DataTexture(new Uint8Array(this.width * this.height * 4), this.width, this.height, THREE.RGBAFormat)),
      dye: new THREE.Uniform(new THREE.DataTexture(new Uint8Array(this.width * this.height * 4), this.width, this.height, THREE.RGBAFormat)),
    };

    // Simplified fluid shader: advect velocity and dye based on pointer
    const vertexShader = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      uniform sampler2D velocity;
      uniform sampler2D dye;
      uniform vec2 resolution;
      uniform vec4 pointer;
      uniform float decay;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        vec2 vel = texture2D(velocity, uv).rg;

        // Add pointer force
        vec2 dir = uv - pointer.xy;
        float dist = length(dir);
        if (dist < 0.05 && pointer.w > 0.5) {
          vel += dir * pointer.z / (dist + 0.01);
        }

        // Decay
        vel *= decay;

        gl_FragColor = vec4(vel, 0.0, 1.0);
      }
    `;

    this.fluidMaterial = new THREE.ShaderMaterial({
      uniforms: this.fluidUniforms,
      vertexShader,
      fragmentShader,
      transparent: false,
    });

    const geometry = new THREE.PlaneGeometry(2, 2);
    this.fluidMesh = new THREE.Mesh(geometry, this.fluidMaterial);
    this.fluidMesh.frustumCulled = false;
    this.scene.add(this.fluidMesh);
  }

  update(time: number) {
    this.fluidUniforms.time.value = time;

    // Compute pointer velocity
    const dx = this.pointer.x - this.lastPointer.x;
    const dy = this.pointer.y - this.lastPointer.y;
    this.pointer.vx = dx;
    this.pointer.vy = dy;

    // Update uniforms
    this.fluidUniforms.pointer.value.set(
      this.pointer.x,
      1.0 - this.pointer.y, // flip Y
      Math.sqrt(dx * dx + dy * dy) * 5.0, // strength
      this.pointer.down ? 1.0 : 0.0
    );

    this.lastPointer.x = this.pointer.x;
    this.lastPointer.y = this.pointer.y;

    // Trigger material update
    this.fluidMaterial.needsUpdate = true;
  }

  onPointerMove(x: number, y: number) {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  onPointerDown() {
    this.pointer.down = true;
  }

  onPointerUp() {
    this.pointer.down = false;
  }

  dispose() {
    this.scene.remove(this.fluidMesh);
    this.fluidMaterial.dispose();
  }
}
