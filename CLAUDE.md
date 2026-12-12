# Thozha Website

Immersive 3D website. Quality bar: **igloo.inc** (model realism, PBR materials, lighting, environmental detail, clarity) and **lusion.co** (physical mouse interaction, deformation, smooth motion, transitions, scrolling). Use them as benchmarks only. Thozha must have an ORIGINAL visual identity; skills inform decisions, they are not templates.

## Installed plugins (project scope)
- frontend-design@claude-plugins-official
- modern-web-guidance@googlechrome (run BEFORE any HTML/CSS/client JS; uses `npx -y modern-web-guidance@latest`)
- claude-design-skillstack: threejs-webgl, gsap-scrolltrigger, react-three-fiber, blender-web-pipeline, web3d-integration-patterns, modern-web-design, react-spring-physics, locomotive-scroll, barba-js

## Project skills (.claude/skills)
immersive-3d-web, threejs-scenes (vanilla three.js, shaders, post, cinematic; codegen-runner.js removed deliberately), scaffold-3d-site, scroll-3d-scene, add-postprocessing, optimize-3d-assets, and threejs-core-*/syntax-*/impl-*/errors-* (renderer, scene graph, materials, shaders, loaders, lighting, shadows, post-processing, WebGPU, physics, drei, R3F, animation, performance).

## Project agents (.claude/agents) - delegate with the Agent tool
creative-director, ui-ux-designer, blender-artist, materials-lighting-artist, threejs-architect, shader-artist, fluid-physics-engineer, cinematic-motion-designer, motion-choreographer, r3f-engineer, frontend-engineer, webgl-perf-auditor, asset-pipeline-engineer, accessibility-auditor, visual-reviewer.

## Workflow
1. Direction: creative-director (identity, narrative) + ui-ux-designer. Get user approval.
2. Architecture: threejs-architect (stack, WebGL2/WebGPU, budgets for tris, textures, draw calls, JS size).
3. Assets: blender-artist -> asset-pipeline-engineer (GLB, Draco/meshopt, KTX2). Verify budgets.
4. Look-dev: materials-lighting-artist, shader-artist; fluid-physics-engineer for simulation.
5. Build: frontend-engineer / r3f-engineer, consulting modern-web-guidance first.
6. Motion: cinematic-motion-designer / motion-choreographer (scroll, camera, pointer physics, transitions).
7. Gate: webgl-perf-auditor, accessibility-auditor (reduced motion, keyboard, non-WebGL fallback), then visual-reviewer (independent, screenshots at desktop/tablet/mobile). Fix, repeat.

## Rules
- Never delete existing project files. Do not claim success without verification (run it, screenshot it).
- Target 60fps desktop, graceful quality tiers on mobile; lazy-load 3D; respect prefers-reduced-motion.
- Review third-party scripts before running them. Free/open-source tools only.
