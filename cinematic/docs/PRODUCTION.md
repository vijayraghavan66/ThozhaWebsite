# Thozha cinematic site — production notes (checkpoint 4)

## Run
```
cd cinematic
npm install
npm run dev            # http://127.0.0.1:5190/  and LAN http://<this-pc-ip>:5190/
npm run build          # static output in dist/
```
URL options: `?q=low` (light quality), `?reduced` (reduced motion), `#voice` etc. to deep-link a chapter.

## Architecture
- `src/main.js` — film engine: one WebGL renderer + one post chain; chapter streaming (active ± 1 kept on the GPU, others disposed; GLBs for chapter +2 preloaded); gesture-gated navigation (wheel momentum-tail filter, keyboard, touch, rail); transitions are an optical warp rendered through the actual frame (`core/post.js`), with each chapter's camera diving on exit; adaptive pixel ratio; perf instrumentation on `window.__cine`.
- `src/core/` — `post.js` (bloom + grade + warp), `audio.js` (original Web Audio score and SFX, voice bus, volume), `speech.js` (pre-rendered voice lines, word-timed captions, lip-sync envelopes), `assets.js` (cached GLB loading, skinned cloning, disposal), `kit.js` (palette from the real HUD, springs, haze, beams, canvas UI surfaces, Arc Core).
- `src/chapters/` — 15 chapter modules plus shared sets (`lab.js`, `stage.js`, `hud.js`, `presenter.js`).

## Audio pipeline
- Score/SFX: synthesized at runtime (no samples). Sound is off until the visitor chooses "Enter with sound"; mute (`M`), volume slider, captions for every spoken line.
- Voices: `scripts/make-speech.ps1` renders lines with the Windows SAPI voices (David = male, Zira = female) and records word timings; `ffmpeg` loudness-normalises to MP3 (see commands in the script header / ledger).
- Lip sync: `scripts/make-visemes.mjs` measures two speech bands per 1/60 s from the real audio (low band → jaw open, high band → mouth-corner spread) into `public/speech/visemes.json`. Rhubarb was evaluated but no binary is installed on the build machine; the band-envelope method needs no extra dependency and stays in sync whether or not sound is on.

## Characters
Renderpeople scans have skeletons with jaw, mouth-corner, eyelid, eyebrow and eye joints but no blendshapes. `presenter.js` drives those bones: jaw from the speech envelope, corners from the fricative envelope, blinking (randomised, occasional doubles), saccades, breathing, weight shift, head nods while talking, and an A-pose → relaxed-arms correction computed from the bind pose. Limitation: no lip-shape visemes (no blendshapes) — mouth motion is jaw + corners only.

## Measuring
- `node scripts/capture.mjs <dir> [--mobile] [--only=1,2]` — screenshot each chapter/step and record frame-time stats (median/p95/p99/long frames, draw calls, triangles) on the real GPU (Edge, ANGLE D3D11). Set `PW_CHANNEL=msedge`.
- `node scripts/record.mjs` — continuous run through all chapters with real wheel gestures; tests momentum-tail filtering, reverse and keyboard navigation and the live verification chapter; writes `evidence/film.mp4` and `evidence/nav.json`.
- `node scripts/profile.mjs <chapter> [childIndex]`, `node scripts/brightprobe.mjs <chapter> <steps> [childIndex]` — cost/brightness attribution per scene object.
- `node scripts/lumamap.mjs <png>` — text luminance map for exposure checks.
- `node scripts/inspect-glb.mjs <glb>` — structure, skins, morphs, animations.

## Assets
See `ASSETS.md` (sources, authors, licences, checksums) and `scripts/prepare-assets.sh` (reproducible gltf-transform optimisation). Source GLBs (207 MB) are not committed.
