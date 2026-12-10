import './site.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const menuButton = document.querySelector<HTMLButtonElement>('#menu-toggle');
const navigation = document.querySelector<HTMLElement>('#main-nav');
const year = document.querySelector<HTMLElement>('#year');

if (year) year.textContent = String(new Date().getFullYear());

function closeMenu(): void {
  if (!menuButton || !navigation) return;
  menuButton.setAttribute('aria-expanded', 'false');
  navigation.classList.remove('is-open');
}

menuButton?.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!isOpen));
  navigation?.classList.toggle('is-open', !isOpen);
});

navigation?.querySelectorAll<HTMLAnchorElement>('a').forEach((link) => {
  link.addEventListener('click', closeMenu);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    observer.unobserve(entry.target);
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

const canvas = document.querySelector<HTMLCanvasElement>('#hero-canvas');
const art = document.querySelector<HTMLElement>('#hero-art');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (canvas && art) {
  let renderer: THREE.WebGLRenderer | undefined;
  let animationFrame = 0;
  let inView = false;
  let disposed = false;
  let model: THREE.Group | undefined;
  const pointer = new THREE.Vector2();
  const pointerTarget = new THREE.Vector2();
  const clock = new THREE.Clock();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0, 5.3);

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xfff3d9, 3.2);
    key.position.set(-3, 4, 5);
    scene.add(key);
    const fill = new THREE.PointLight(0x74a994, 40, 12, 2);
    fill.position.set(3, -1, 3);
    scene.add(fill);
    const rim = new THREE.PointLight(0xf17b54, 28, 10, 2);
    rim.position.set(-3, -2, -2);
    scene.add(rim);

    const loader = new GLTFLoader();
    loader.load('/models/orbit.glb', (gltf) => {
      if (disposed) return;
      model = gltf.scene;
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.castShadow = true;
        object.receiveShadow = true;
      });
      const bounds = new THREE.Box3().setFromObject(model);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      model.position.sub(center);
      model.scale.setScalar(2.35 / Math.max(size.x, size.y, size.z));
      scene.add(model);
      art.classList.add('model-ready');
      render();
    }, undefined, (error) => {
      console.error('The Thozha hero model could not be loaded.', error);
      art.classList.add('model-unavailable');
    });

    function resize(): void {
      if (!renderer) return;
      const width = Math.max(1, art.clientWidth);
      const height = Math.max(1, art.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (reduceMotion.matches || !inView) renderer.render(scene, camera);
    }

    function render(): void {
      if (!renderer || disposed || !inView) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      pointer.lerp(pointerTarget, 1 - Math.exp(-delta * 3.5));
      if (model) {
        model.rotation.y += ((reduceMotion.matches ? 0 : clock.elapsedTime * 0.11) + pointer.x * 0.34 - model.rotation.y) * Math.min(1, delta * 2.4);
        model.rotation.x += (pointer.y * 0.16 - model.rotation.x) * Math.min(1, delta * 2.2);
        model.position.y = -pointer.y * 0.035 + Math.sin(clock.elapsedTime * 0.65) * (reduceMotion.matches ? 0 : 0.025);
      }
      renderer.render(scene, camera);
      if (!reduceMotion.matches) animationFrame = window.requestAnimationFrame(render);
    }

    function updateMotion(): void {
      window.cancelAnimationFrame(animationFrame);
      if (inView) render();
    }

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      window.cancelAnimationFrame(animationFrame);
      if (inView) render();
    }, { threshold: 0.02 });
    visibilityObserver.observe(art);
    window.addEventListener('resize', resize, { passive: true });
    reduceMotion.addEventListener('change', updateMotion);
    art.addEventListener('pointermove', (event) => {
      if (reduceMotion.matches) return;
      const bounds = art.getBoundingClientRect();
      pointerTarget.set(
        THREE.MathUtils.clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1),
        THREE.MathUtils.clamp(1 - (event.clientY - bounds.top) / bounds.height * 2, -1, 1),
      );
    });
    art.addEventListener('pointerleave', () => pointerTarget.set(0, 0));
    resize();
  } catch (error) {
    console.error('The WebGL hero is unavailable; the static artwork remains visible.', error);
    art.classList.add('model-unavailable');
  }

  window.addEventListener('pagehide', () => {
    disposed = true;
    window.cancelAnimationFrame(animationFrame);
    renderer?.dispose();
  }, { once: true });
}
