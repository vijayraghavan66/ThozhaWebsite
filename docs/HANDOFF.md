# Thozha — Claude Studio handoff

## Concept
A single continuous dusk courtyard: travertine, a teal reflecting pool, and the Thozha form — a thick dispersive glass lens on a stepped plinth. Three small metal pebbles (the specialists) emerge from it, orbit, line up for the approval section, then settle. Palette: sand, warm stone, teal glass, ember accent.

## Architecture
- `index.html` — real, accessible page structure (hero, conversation, capabilities, control, how it works, close, footer). All copy is DOM text.
- `src/main.ts` — Lenis (lerp 0.1) is the only scroll smoother; computes a continuous section index and drives one rAF loop.
- `src/scene.ts` — one Three.js WebGLRenderer. Six authored shots, Catmull-Rom between them, then a critically damped spring (ω 2.4) so flicks can't snap the camera. Pointer: raycast → spring-driven Gaussian dent + rolling ring on the glass (vertex shader, analytic normal tilt); ripples on the `Reflector` pool. Glass thickness/dispersion swell near the control shot.
- `src/sound.ts` — opt-in procedural Web Audio drone and cues.
- `production/scripts/build_scene.py` — reproducible Blender geometry → `public/models/studio.glb`, `production/blender/thozha-studio.blend`. Materials are authored in the browser so they stay interactive.

## Commands
`npm run dev` · `npm run build` · `npx vite preview --host 127.0.0.1 --port 4300` · `node tests/site.mjs` · `npm run model`

## Budgets / baselines
16.7 ms median frame interval on M5 during scroll + pointer; GLB ≤ 2.5 MB; JS ≈ 0.7 MB. Visual baseline: `docs/evidence/desktop-*.jpg`, `sheet.jpg`.

## Rules for extending
Add shots to `SHOTS`, never second scroll smoothers or extra rAF loops. Keep text over the left/bottom scrim. Keep product claims in sync with `docs/PRODUCT-CAPABILITIES.md`.

## Licences
Fraunces (OFL), Inter Tight (OFL, @fontsource), Belfast Sunset HDRI (Poly Haven, CC0), geometry original. three, lenis (MIT).

## Known limitations
Real-time approximations (screen-space transmission, no ray-traced caustics or GI). No Theatre.js/WebGPU/Rapier — not needed for this scene. No physical-trackpad or independent review. Specialists are smooth pebbles, not detailed models. No continuous video review — ordered frames only.
