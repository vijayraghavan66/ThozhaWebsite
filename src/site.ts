import './site.css';
import type * as ThreeTypes from 'three';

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
const workflowCanvas = document.querySelector<HTMLCanvasElement>('#workflow-canvas');
const workflowStage = document.querySelector<HTMLElement>('#workflow-scene');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (canvas && art) {
  const heroArt = art;
  const sceneObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    sceneObserver.disconnect();
    void Promise.all([
      import('three'),
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/environments/RoomEnvironment.js'),
      import('three/examples/jsm/controls/OrbitControls.js'),
    ]).then(([three, { GLTFLoader }, { RoomEnvironment }, { OrbitControls }]) => {
  let renderer: ThreeTypes.WebGLRenderer | undefined;
  let animationFrame = 0;
  let inView = false;
  let disposed = false;
  let model: ThreeTypes.Group | undefined;
  let baseScale = 1;
  let pulse = 0;
  let pulseVelocity = 0;
  let previousTime = performance.now();
  let elapsedTime = 0;
  const raycaster = new three.Raycaster();
  const pointerNdc = new three.Vector2();
  let hoveredMesh: ThreeTypes.Object3D | undefined;

  const scene = new three.Scene();
  const camera = new three.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0, 5.3);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.autoRotate = !reduceMotion.matches;
  controls.autoRotateSpeed = 0.36;
  controls.target.set(0, 0, 0);
  controls.enableRotate = !window.matchMedia('(pointer: coarse)').matches;
  controls.update();
  canvas.style.touchAction = 'pan-y';
  canvas.style.cursor = 'grab';

  try {
    renderer = new three.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMapping = three.AgXToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = three.SRGBColorSpace;

    const pmrem = new three.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();

    const key = new three.DirectionalLight(0xfff3d9, 3.2);
    key.position.set(-3, 4, 5);
    scene.add(key);
    const fill = new three.PointLight(0x74a994, 40, 12, 2);
    fill.position.set(3, -1, 3);
    scene.add(fill);
    const rim = new three.PointLight(0xf17b54, 28, 10, 2);
    rim.position.set(-3, -2, -2);
    scene.add(rim);

    const loader = new GLTFLoader();
    loader.load('/models/orbit.glb', (gltf) => {
      if (disposed) return;
      model = gltf.scene;
      model.traverse((object) => {
        if (!(object instanceof three.Mesh)) return;
        object.castShadow = true;
        object.receiveShadow = true;
      });
      const bounds = new three.Box3().setFromObject(model);
      const center = bounds.getCenter(new three.Vector3());
      const size = bounds.getSize(new three.Vector3());
      model.position.sub(center);
      baseScale = 2.35 / Math.max(size.x, size.y, size.z);
      model.scale.setScalar(baseScale);
      scene.add(model);
      heroArt.classList.add('model-ready');
      render();
    }, undefined, (error) => {
      console.error('The Thozha hero model could not be loaded.', error);
      heroArt.classList.add('model-unavailable');
    });

    function resize(): void {
      if (!renderer) return;
      const width = Math.max(1, heroArt.clientWidth);
      const height = Math.max(1, heroArt.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      controls.update();
      if (reduceMotion.matches || !inView) renderer.render(scene, camera);
    }

    function render(): void {
      if (!renderer || disposed || !inView) return;
      const now = performance.now();
      const delta = Math.min((now - previousTime) / 1000, 0.05);
      previousTime = now;
      elapsedTime += delta;
      pulseVelocity += -pulse * delta * 20;
      pulseVelocity *= Math.exp(-delta * 7);
      pulse += pulseVelocity * delta;
      if (model) {
        model.scale.setScalar(baseScale * (1 + (hoveredMesh ? 0.025 : 0) + pulse * 0.045));
        model.position.y = Math.sin(elapsedTime * 0.65) * (reduceMotion.matches ? 0 : 0.025);
      }
      controls.update();
      renderer.render(scene, camera);
      if (!reduceMotion.matches) animationFrame = window.requestAnimationFrame(render);
    }

    function updateMotion(): void {
      window.cancelAnimationFrame(animationFrame);
      controls.autoRotate = !reduceMotion.matches;
      if (inView) render();
    }

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      window.cancelAnimationFrame(animationFrame);
      if (inView) render();
    }, { threshold: 0.02 });
    visibilityObserver.observe(heroArt);
    window.addEventListener('resize', resize, { passive: true });
    reduceMotion.addEventListener('change', updateMotion);
    heroArt.addEventListener('pointermove', (event) => {
      if (reduceMotion.matches) return;
      const bounds = heroArt.getBoundingClientRect();
      pointerNdc.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2);
      raycaster.setFromCamera(pointerNdc, camera);
      hoveredMesh = model ? raycaster.intersectObject(model, true)[0]?.object : undefined;
      canvas.style.cursor = hoveredMesh ? 'pointer' : 'grab';
    });
    heroArt.addEventListener('pointerleave', () => {
      hoveredMesh = undefined;
      canvas.style.cursor = 'grab';
    });
    canvas.addEventListener('pointerdown', () => {
      pulseVelocity += 1.35;
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointerup', () => {
      canvas.style.cursor = hoveredMesh ? 'pointer' : 'grab';
    });
    resize();
  } catch (error) {
    console.error('The WebGL hero is unavailable; the static artwork remains visible.', error);
    heroArt.classList.add('model-unavailable');
  }

  window.addEventListener('pagehide', () => {
    disposed = true;
    window.cancelAnimationFrame(animationFrame);
    renderer?.dispose();
    controls.dispose();
  }, { once: true });

  if (workflowCanvas && workflowStage) {
    const workflowElement = workflowStage;
    let workflowRenderer: ThreeTypes.WebGLRenderer | undefined;
    let workflowFrame = 0;
    let workflowInView = false;
    let workflowProgress = 0;
    let workflowTarget = 0;
    let workflowTime = 0;
    let workflowPreviousTime = performance.now();

    const processScene = new three.Scene();
    processScene.environment = scene.environment;
    const processCamera = new three.PerspectiveCamera(36, 1, 0.1, 60);
    processCamera.position.set(0, 0, 6.7);
    processCamera.lookAt(0, 0, 0);

    try {
      workflowRenderer = new three.WebGLRenderer({
        canvas: workflowCanvas,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      workflowRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
      workflowRenderer.toneMapping = three.AgXToneMapping;
      workflowRenderer.toneMappingExposure = 1.05;
      workflowRenderer.outputColorSpace = three.SRGBColorSpace;

      processScene.add(new three.AmbientLight(0xe7e7c9, 1.4));
      const processKey = new three.DirectionalLight(0xffedc4, 3.1);
      processKey.position.set(-2.2, 3.4, 4);
      processScene.add(processKey);
      const processRim = new three.PointLight(0xe17a54, 18, 8, 2);
      processRim.position.set(2.4, -1.6, -1.3);
      processScene.add(processRim);

      const sculpture = new three.Group();
      processScene.add(sculpture);
      const positions = [
        new three.Vector3(-2.35, -0.08, 0),
        new three.Vector3(0, 0.15, 0),
        new three.Vector3(2.35, -0.08, 0),
      ];
      const route = new three.CatmullRomCurve3([
        positions[0]!,
        new three.Vector3(-1.16, 0.17, 0),
        positions[1]!,
        new three.Vector3(1.15, -0.16, 0),
        positions[2]!,
      ]);
      const railMaterial = new three.MeshStandardMaterial({
        color: 0xcbb16d,
        metalness: 0.72,
        roughness: 0.29,
        emissive: 0x4d3210,
        emissiveIntensity: 0.18,
      });
      sculpture.add(new three.Mesh(new three.TubeGeometry(route, 144, 0.018, 8, false), railMaterial));

      const nodeMaterials = [
        new three.MeshPhysicalMaterial({ color: 0x54876b, metalness: 0.34, roughness: 0.24, clearcoat: 0.8 }),
        new three.MeshPhysicalMaterial({ color: 0xe17a54, metalness: 0.2, roughness: 0.25, clearcoat: 0.85 }),
        new three.MeshPhysicalMaterial({ color: 0xd4b66e, metalness: 0.6, roughness: 0.22, clearcoat: 0.65 }),
      ];
      const nodeCores: ThreeTypes.Mesh[] = [];
      const nodeGroups: ThreeTypes.Group[] = [];
      positions.forEach((position, index) => {
        const node = new three.Group();
        node.position.copy(position);
        sculpture.add(node);
        nodeGroups.push(node);

        const core = new three.Mesh(new three.SphereGeometry(0.17, 48, 32), nodeMaterials[index]!);
        core.userData.stage = index;
        node.add(core);
        nodeCores.push(core);

        const ring = new three.Mesh(
          new three.TorusGeometry(0.31, 0.025, 16, 96),
          index === 1 ? nodeMaterials[2]! : nodeMaterials[0]!,
        );
        ring.rotation.set(0.55 + index * 0.18, 0.4 - index * 0.2, index * 0.23);
        node.add(ring);

        const innerRing = new three.Mesh(
          new three.TorusGeometry(0.22, 0.009, 12, 72),
          new three.MeshStandardMaterial({ color: 0xf2e5bf, metalness: 0.58, roughness: 0.3 }),
        );
        innerRing.rotation.set(0.9, index * 0.35, 0.55);
        node.add(innerRing);
      });

      const traveler = new three.Group();
      const travelerCore = new three.Mesh(
        new three.SphereGeometry(0.115, 40, 28),
        new three.MeshPhysicalMaterial({
          color: 0xf1dfac,
          metalness: 0.25,
          roughness: 0.16,
          clearcoat: 1,
          emissive: 0x483218,
          emissiveIntensity: 0.12,
        }),
      );
      traveler.add(travelerCore);
      const travelerHalo = new three.Mesh(
        new three.TorusGeometry(0.2, 0.012, 12, 72),
        new three.MeshStandardMaterial({ color: 0xe5bd73, metalness: 0.72, roughness: 0.22 }),
      );
      travelerHalo.rotation.x = 0.8;
      traveler.add(travelerHalo);
      sculpture.add(traveler);

      const dustGeometry = new three.BufferGeometry();
      const dustPositions = new Float32Array(126 * 3);
      for (let i = 0; i < 126; i += 1) {
        dustPositions[i * 3] = (Math.random() - 0.5) * 7.4;
        dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 2.8;
        dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 2.2 - 0.6;
      }
      dustGeometry.setAttribute('position', new three.Float32BufferAttribute(dustPositions, 3));
      const dust = new three.Points(
        dustGeometry,
        new three.PointsMaterial({ color: 0xe6d6aa, size: 0.018, transparent: true, opacity: 0.48, sizeAttenuation: true }),
      );
      processScene.add(dust);

      const stageButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-workflow-stage]')];
      function selectStage(index: number): void {
        if (index < 0 || index >= positions.length) return;
        workflowTarget = index / (positions.length - 1);
        stageButtons.forEach((button, buttonIndex) => {
          button.setAttribute('aria-pressed', String(buttonIndex === index));
        });
        if (reduceMotion.matches && workflowInView) renderWorkflow();
      }

      stageButtons.forEach((button) => {
        button.addEventListener('click', () => selectStage(Number(button.dataset.workflowStage)));
      });

      const workflowRay = new three.Raycaster();
      const workflowPointer = new three.Vector2();
      workflowCanvas.addEventListener('pointermove', (event) => {
        const bounds = workflowCanvas.getBoundingClientRect();
        workflowPointer.set(
          (event.clientX - bounds.left) / bounds.width * 2 - 1,
          1 - (event.clientY - bounds.top) / bounds.height * 2,
        );
        workflowRay.setFromCamera(workflowPointer, processCamera);
        const hit = workflowRay.intersectObjects(nodeCores, false)[0];
        workflowCanvas.style.cursor = hit ? 'pointer' : 'default';
        if (hit) selectStage(Number(hit.object.userData.stage));
      });
      workflowCanvas.addEventListener('pointerleave', () => {
        workflowCanvas.style.cursor = 'default';
      });

      function updateWorkflowFromScroll(): void {
        const bounds = workflowElement.getBoundingClientRect();
        const travel = bounds.height + window.innerHeight * 0.6;
        workflowTarget = three.MathUtils.clamp((window.innerHeight * 0.8 - bounds.top) / travel, 0, 1);
        const activeStage = Math.round(workflowTarget * (positions.length - 1));
        stageButtons.forEach((button, index) => {
          button.setAttribute('aria-pressed', String(index === activeStage));
        });
        if (reduceMotion.matches && workflowInView) renderWorkflow();
      }

      function resizeWorkflow(): void {
        if (!workflowRenderer) return;
        const width = Math.max(1, workflowElement.clientWidth);
        const height = Math.max(1, workflowElement.clientHeight);
        workflowRenderer.setSize(width, height, false);
        processCamera.aspect = width / height;
        processCamera.updateProjectionMatrix();
        sculpture.scale.setScalar(width < 560 ? 0.74 : 1);
        if (reduceMotion.matches || !workflowInView) workflowRenderer.render(processScene, processCamera);
      }

      function renderWorkflow(): void {
        if (!workflowRenderer || disposed || !workflowInView) return;
        const now = performance.now();
        const delta = Math.min((now - workflowPreviousTime) / 1000, 0.05);
        workflowPreviousTime = now;
        workflowTime += delta;
        const easing = 1 - Math.exp(-delta * 3.4);
        workflowProgress += (workflowTarget - workflowProgress) * easing;
        const progress = three.MathUtils.clamp(workflowProgress, 0, 1);
        traveler.position.copy(route.getPointAt(progress));
        traveler.rotation.y = Math.sin(workflowTime * 0.7) * 0.16;
        nodeGroups.forEach((node, index) => {
          node.rotation.y = Math.sin(workflowTime * 0.48 + index * 1.2) * 0.12;
          const proximity = Math.max(0, 1 - Math.abs(progress - index / (positions.length - 1)) * 2.2);
          node.scale.setScalar(1 + proximity * 0.075);
        });
        dust.rotation.y = Math.sin(workflowTime * 0.11) * 0.035;
        workflowRenderer.render(processScene, processCamera);
        if (!reduceMotion.matches) workflowFrame = window.requestAnimationFrame(renderWorkflow);
      }

      const workflowObserver = new IntersectionObserver(([entry]) => {
        workflowInView = entry.isIntersecting;
        window.cancelAnimationFrame(workflowFrame);
        if (workflowInView) {
          workflowPreviousTime = performance.now();
          renderWorkflow();
        }
      }, { threshold: 0.02 });
      workflowObserver.observe(workflowElement);
      window.addEventListener('scroll', updateWorkflowFromScroll, { passive: true });
      window.addEventListener('resize', resizeWorkflow, { passive: true });
      reduceMotion.addEventListener('change', () => {
        window.cancelAnimationFrame(workflowFrame);
        if (workflowInView) renderWorkflow();
      });
      updateWorkflowFromScroll();
      resizeWorkflow();

      window.addEventListener('pagehide', () => {
        workflowObserver.disconnect();
        window.cancelAnimationFrame(workflowFrame);
        workflowRenderer?.dispose();
        processScene.traverse((object) => {
          if (object instanceof three.Mesh) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => material.dispose());
          }
        });
        dustGeometry.dispose();
        dust.material.dispose();
      }, { once: true });
    } catch (error) {
      console.error('The workflow 3D scene is unavailable.', error);
      workflowElement.classList.add('model-unavailable');
    }
  }
    }).catch((error) => {
      console.error('The 3D hero could not be initialized.', error);
      heroArt.classList.add('model-unavailable');
      workflowStage?.classList.add('model-unavailable');
    });
  }, { threshold: 0.02 });
  sceneObserver.observe(heroArt);
  if (workflowStage) sceneObserver.observe(workflowStage);
}
