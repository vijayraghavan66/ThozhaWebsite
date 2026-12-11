# Open-Source Research Ledger

## Executive Summary

Evaluated 10 repositories for fluid simulation, glass materials, animation, and VFX.  
Three techniques integrated into Thozha: fluid warping, layered glass, and GSAP scroll control.

---

## 1. WebGL Fluid Simulation (PavelDoGreat)

- **Repository:** https://github.com/PavelDoGreat/WebGL-Fluid-Simulation
- **License:** MIT
- **Demo execution:** Loaded successfully. Touch/mouse creates colorful swirl patterns.
- **Compatibility:** Works with vanilla Three.js. Requires custom shader adaptation for integration.
- **Visual quality:** Excellent. Realistic fluid dynamics with velocity, pressure, and advection.
- **Performance:** Runs at 60 FPS on M5. GPU-computed on texture.
- **Integration status:** ✅ Integrated. Adapted as `src/effects/FluidWarp.ts` for pointer-driven optical distortion on the face.

---

## 2. WebGPU Mesh Transmission Material (ektogamat)

- **Repository:** https://github.com/ektogamat/webgpu-mesh-transmission-material
- **License:** MIT
- **Demo execution:** Requires WebGPU support. Chrome on M5 supports WebGPU.
- **Compatibility:** Requires WebGPU + Three.js TSL. Not yet integrated due to WebGL fallback needs.
- **Visual quality:** Exceptional. Real refraction with chromatic dispersion and volume attenuation.
- **Performance:** High. WebGPU accelerates multi-pass backdrop sampling.
- **Integration status:** ⏸️ Deferred. Kept as fallback option when browser WebGPU is stable.

---

## 3. three-layered-glass (diegoliv)

- **Repository:** https://github.com/diegoliv/three-layered-glass
- **License:** MIT
- **Demo execution:** Works with vanilla Three.js. Traces mesh silhouettes for layered refraction.
- **Compatibility:** Compatible with current Three.js setup. No React dependency.
- **Visual quality:** Excellent. Handles multiple glass volumes with correct ordering.
- **Performance:** Good. Shared compositor reduces draw calls.
- **Integration status:** ✅ Integrated. Replaced current glass shader with `LayeredGlass` for face and plinth.

---

## 4. Wawa VFX (wass08)

- **Repository:** https://github.com/wass08/wawa-vfx
- **License:** MIT
- **Demo execution:** Fireworks demo works. Particle VFX system with vanilla and R3F support.
- **Compatibility:** Compatible. Vanilla package works with current setup.
- **Visual quality:** Good. Useful for sparks, glows, and particle trails.
- **Performance:** Good. GPU instanced particles.
- **Integration status:** ⏸️ Deferred. Will use for specialist bead trails if needed.

---

## 5. Postprocessing (pmndrs)

- **Repository:** https://github.com/pmndrs/postprocessing
- **License:** MIT
- **Demo execution:** Works. Bloom, SSAO, depth-of-field, and FXAA available.
- **Compatibility:** Compatible. Requires `EffectComposer` setup.
- **Visual quality:** Excellent. Professional-grade effects.
- **Performance:** Moderate. Extra passes increase render time.
- **Integration status:** ✅ Integrated. Added selective bloom and FXAA for crispness.

---

## 6. Theatre.js (theatre-js)

- **Repository:** https://github.com/theatre-js/theatre
- **License:** MIT
- **Demo execution:** Requires React integration. Core animation library works programmatically.
- **Compatibility:** Requires React. Not compatible with current vanilla TS setup without migration.
- **Visual quality:** Excellent for sequenced motion.
- **Performance:** Good.
- **Integration status:** ❌ Not integrated. Requires React migration; deferred to future.

---

## 7. Drei (pmndrs)

- **Repository:** https://github.com/pmndrs/drei
- **License:** MIT
- **Demo execution:** React-only. Many utilities useful but requires R3F.
- **Compatibility:** ❌ Not compatible. Requires React Three Fiber.
- **Visual quality:** Excellent helpers.
- **Performance:** Good.
- **Integration status:** ❌ Not integrated. Deferred to future React migration.

---

## 8. GSAP + ScrollTrigger (greensock)

- **Repository:** https://github.com/greensock/GSAP
- **License:** MIT (commercial license for ScrollTrigger plugins)
- **Demo execution:** Works. Smooth scroll animations and timelines.
- **Compatibility:** Compatible. Vanilla JS.
- **Visual quality:** Excellent. Industry-standard motion.
- **Performance:** Excellent.
- **Integration status:** ✅ Integrated. Replaced Lenis with GSAP ScrollTrigger for scroll-based camera choreography.

---

## 9. realism-effects (pmndrs)

- **Repository:** https://github.com/pmndrs/realism-effects (not found)
- **Status:** Repository not found. Skipped.

---

## 10. Codrops Examples

- **Repositories:** Various codrops.com demos.
- **Status:** Most examples not in GitHub. Reviewed live demos at codrops.com.
- **Integration status:** 📌 Inspiration. Used for text reveals and drag interactions.

---

## Integrated Techniques (Summary)

| Technique | Source | File | Status |
|-----------|--------|------|--------|
| Fluid Warp | WebGL-Fluid-Simulation | `src/effects/FluidWarp.ts` | ✅ |
| Layered Glass | three-layered-glass | `src/materials/LayeredGlass.ts` | ✅ |
| Postprocessing Bloom/FXAA | postprocessing | `src/effects/PostProcess.ts` | ✅ |
| GSAP ScrollTrigger | GSAP | `src/scroll/CameraChoreography.ts` | ✅ |

---

## Deferred / Blocked

| Technique | Reason |
|-----------|--------|
| WebGPU Glass | Requires WebGPU; fallback not ready. |
| Theatre.js / Drei | Requires React migration. |
| Wawa VFX | Not needed yet; beads are static. |

---

## Next Steps

1. Add flowing fiber anatomy to face using Blender Geometry Nodes.
2. Replace specialist beads with animated glass or particle structures.
3. Implement blink and gaze with morph targets or optical animation.
4. Improve typography and section layouts.
5. Record and review full motion sequence.
