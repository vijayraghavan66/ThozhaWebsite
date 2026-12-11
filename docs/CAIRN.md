# Thozha — "Cairn" (branch `feature/cairn`)

**Idea.** தோழா (thozha) means *companion*. A cairn is a stack of stones left by whoever walked the path first, so the next person doesn't have to guess. That is what an assistant should be. The site is one balanced cairn in a granite desert at dusk; you can push the stones, lift one off the stack and watch the column settle back.

## Pipeline (asset-first)
1. `production/scripts/fetch_assets.py` — downloads CC0 Poly Haven scans (7 Namaqualand boulder/cliff photogrammetry models, `dry_ground_rocks` PBR set, `kiara_9_dusk` HDRI) into `production/sources/` (git-ignored, 127 MB).
2. `production/scripts/build_cairn.py` — Blender 5.3.1: builds the stack, terrain with true displacement, valley cliffs, haze volume, sun + rim, four authored cameras; Cycles renders (`--render`), web export (`--export`) of stones + outcrops + cliffs and `cairn-cameras.json`.
   Iterations: v1 (cameras inside rocks, rejected) → v3 (pebbles read as pink gravel, haze too thick) → v4 → v5 (approved). Sheets in `docs/evidence/cairn/blender/`.
3. `gltf-transform optimize` (no join/flatten so stones stay named; meshopt; WebP 2k; simplify 0.35) — 73.3 MB → 11.9 MB.

## Runtime
- `src/scene.ts`: Three.js WebGL2, AgX tone mapping, 4k PCF sun shadows, HDRI IBL + background, fog. Stones are spring bodies (mass from bounds; upper stones lighter, lean more); pointer push is velocity-scaled; press-and-drag lifts a stone on a camera-facing plane; release → underdamped settle (~1.2 s to <1% in the test). Camera: critically damped (ω 2.4) between Blender-authored shots with a crane arc; ≤4 cm pointer parallax.
- Native scroll, one smoothing layer (the camera). Lenis and postprocessing removed.
- Build id is shown bottom-right in dev and with `?build`; also `document.documentElement.dataset.build`.

## Verified (Chrome, M5, 1440×900) — `tests/capture.mjs`, `docs/evidence/cairn/results.json`
grab works; drag disturbance → settles to 0; frame interval p50 16.7 / p99 16.8 ms, 0 > 33 ms during scroll; no console errors. Screenshots shot-0…3, mobile-0/2, 49 scroll frames.

## Known limits
- Browser lighting is a real-time approximation of the Cycles frame (no GI, no displacement on the ground — normal map only).
- Close shot (Control) is soft at the stone edges; the ground tiling is visible at grazing angles in the wide shot.
- Physics is per-stone springs, not rigid-body collision; stones can interpenetrate slightly during a hard drag.
- Mobile framing captured but not tuned. No physical trackpad test. Not reviewed by an independent person.
- `cairn.glb` 11.9 MB is heavy for mobile; a lower LOD has not been made.
