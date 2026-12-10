# V5 refinement pass (from V4 4546f38)

Recovery: tag `v4-the-hall-preserved`, bundle `artifacts/thozha-v4-recovery.bundle` (verified).

## Grain — causes found in the renderer and fixes
| Cause (src) | Fix |
|---|---|
| Per-frame hash noise added in the grade pass (`world.ts`) | Removed; no film grain |
| Particle size varied ~2.5x and alpha ~2x per seed → salt-and-pepper speckle | Size variance ±15%, alpha ±7%, min size 1 px |
| Gaussian sprite with hard discard → aliased dots | Antialiased disc (smoothstep edge) |
| No MSAA on composer target; dpr capped 1.5 | 4x MSAA half-float target; dpr up to 2 |
| Low tier skipped the composer (different look per tier) | One pipeline for all tiers |
| 3,400 additive dust motes | 1,400 at ~60% brightness |
| Occluding shell nearly black, so particles carried all form | Shell lit by key light; particle alpha lowered |

Before/after at the same camera: `artifacts/v5/compare/`.

## Scroll latency
V4 stacked two smoothing layers: the scroll position was damped toward its target with λ=5.2 (time constant ≈190 ms), and camera keyframe easing ran on top. V5 sets λ=16 (≈60 ms) and keeps the keyframe easing. The latency was **not measured** in this pass.

## New interaction systems
- `src/fluid.ts`: a 128² half-float ping-pong flow field (self-advection, light diffusion, exponential decay, and a Gaussian splat carrying the pointer's velocity). It stops computing after 0.5 s idle. It displaces body particles in view space and drives a local refraction warp in the grade pass. Text stays as DOM and is not warped.
- `systems.ts`: the agent satellites are spring-mass bodies (k=38, damping 7). The cursor pushes them away, they can be dragged in the delegation scenes, and on release they swing back once and settle.

## Not done (honest)
Reference-site browsing, new licensed assets, motion capture, voice and viseme work, baked simulations, scene-by-scene composition rewrite, specialist subagents and independent review were not done. The environment geometry and the shot list are unchanged from V4.
