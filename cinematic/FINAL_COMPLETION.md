# Thozha — Final Completion Checklist

Status key: Pending · In progress · Implemented · Verified · Blocked.
"Verified" means observed in the rendered site (Edge, NVIDIA GTX 1650 Ti), not merely present in source.

| # | Requirement | Status | Evidence / note |
|---|---|---|---|
| 1 | All 15 chapters exist and render | Verified | evidence/polish4 screenshots, 0 console errors |
| 2 | Chapter 1 title: no bloom washout | Verified | polish pass 1 |
| 3 | Chapter 1 title: new typography / original sound signature | Pending | |
| 4 | Chapter 2 laptop materials, grounding, choreography | Pending | |
| 5 | Chapter 3 presenter framing / exposure | Verified | polish pass 2 |
| 6 | Chapter 3 posture, gestures, acoustic VFX refinement | Pending | |
| 7 | Chapter 4 brain: all meshes merged, welded normals, NaN-safe shader | Verified | commit 6f64cd4, evidence/polish5 |
| 8 | Chapter 4 brain: offline Blender smoothing pass | Verified | Edited in Blender 5.3.1; rendered in Edge |
| 9 | Chapter 5 routing: replace disc / boxes | Pending | glare fixed (Verified) |
| 10 | Chapter 6 planning spatial redesign | Pending | glare/overlap fixed (Verified) |
| 11 | Chapter 7 distinct specialist environments | Pending | |
| 12 | Chapter 8 HeyClicky desktop fully visible | Verified | polish pass 2 |
| 13 | Chapter 8 frame spikes | Pending | p95 25–32 ms measured earlier |
| 14 | Chapters 9, 11–15 art pass | Pending | |
| 15 | Chapter 10 presenters: breathing, blinking, gestures | Implemented | code in presenter.js; not visually verified this session |
| 16 | Real visemes / facial shape keys | Blocked | scans ship without blendshapes; requires Blender shape-key authoring |
| 17 | Individually authored transitions (dive / signal-follow / iris per chapter) | Implemented | index.js `hand`, post.js `uMode`; per-chapter visual check pending |
| 18 | Queued gesture during transition fires immediately (removed 60 ms delay) | Implemented | main.js |
| 19 | Watch Experience: autoplay, pause, hand-back on manual input | Verified | scripts/watch-check.mjs: 0→ch3 in 25 s, wheel stops, W resumes, 0 errors |
| 20 | Watch: per-chapter dwell timing hook | Implemented | `dwell` field on chapters (defaults 4.2 s) |
| 21 | Watch: full 15-chapter recording reviewed | In progress | Complete video-only capture; full review and audio capture pending |
| 22 | Score sections + audio cancellation on reverse | Pending | |
| 23 | Audio heard by a human | Pending | needs owner listening test |
| 24 | Scroll friction profiled with real wheel input | Pending | |
| 25 | p95 ≤ 16.7 ms on all chapters | Pending | Full Edge playback without video encoding missed the target; rolling windows peaked at p95 39.0 ms in Chapter 7, 34.7 ms in Chapter 8, and 27.9 ms in Chapter 9; these are not isolated per-shot windows |
| 26 | Mobile / reduced-motion / accessibility re-verification | In progress | 15/15 chapter links, caption bounds, keyboard reversal, emulated touch and WebGL fallback passed; real-device and screen-reader review pending |
| 27 | Independent visual review | Blocked | no independent reviewer process available in this environment |
| 28 | GitHub publication, main untouched, no force-push | Verified | per-commit remote check |
| 29 | Asset licensing docs | Verified | docs/ASSETS.md, in-site Credits |

## Latest evidence and remaining acceptance gates

- **Verified:** Blender 5.3.1 produced the Chapter 4 mesh, and it rendered in Edge. Detailed neural art direction and signal choreography remain pending.
- **Verified:** Full Watch playback reached the end of Chapter 15 (36 beats, 14 transitions, no console errors; GTX 1650 Ti / Edge / Direct3D 11). The capture had browser audio enabled but records video only. The latest capture is `evidence/watch-film/ce604a0/watch.mp4` (4:12, video only); the timestamped run report and 15 desktop stills are in that same directory. The emulated mobile stills and behavior report are in `evidence/final-check/`. Evidence stays local. Selected stills were inspected; the full continuous recording was not independently reviewed. Recording-frame timing is not clean benchmark evidence.
- **Verified in emulation:** All 15 chapter destinations at 390×844 with reduced motion and light quality, caption bounds, forward/reverse keyboard input, touch swipe and start-up without WebGL. Real mobile, full motion-design accessibility, screen-reader listening and other viewport review remain pending. The WebGL fallback is a summary with a chapter list, not the complete experience.
- **Implemented:** HeyClicky computes a browser-local result and checks the display state; the screen texture uploads at up to 30 Hz. Calculation unit checks pass, and Edge verified the live display on entry and replay. Comparative performance still needs isolated profiling. No native device interaction was added.
- **Implemented:** Caption DOM updates only when the text changes; chapter changes cancel stale speech completion callbacks. Auditory review, a narrative score, natural voices and facial visemes are not complete.
- **Verified after targeted optimization:** Chapters 7 and 9 rate-limit their screen updates to 16 Hz without altering camera cadence. Chapter 7's typing cues now fire per line, and Chapter 9 clears delayed dialogue and resets cancellation when revisited. An isolated 1600×900 Edge capture on the GTX 1650 Ti measured worst-step p95 of 13.8 ms (7), 27.7 ms (8), and 7.2 ms (9), with no frames over 33.4 ms in those sampled windows and no console errors. A follow-up isolated Chapter 8 run after reducing the desktop texture size and upload cadence measured p95 14.8 ms, p99 21.8 ms, and zero frames over 33.4 ms at DPR 1. These are steady-scene samples, not a verified improvement to transition pacing. Local reports: `evidence/final-check/hot-scenes/report.json` and `evidence/final-check/desktop-demo/report.json`.
- **Verified in Edge:** A chapter selected during a transition now retains its destination. The test selects Chapter 15 during a move to Chapter 2, then uses Home to reverse and Space to start and pause Watch mode.
- **Pending:** Cross-chapter set and material refinement, scene-authored hand-offs beyond optical warps, pointer and physical gesture profiling, stable frame pacing through all chapters, individual demo branches, replay and audio pause/reverse QA, audio-inclusive capture and independent artistic approval.

Reproduce with `npm run build`, `node scripts/mobile-check.mjs`, `node scripts/watch-film.mjs evidence/watch-film --sound`, and `node scripts/watch-film.mjs evidence/final-check/perf --no-video --sound` against the local Vite server.

## Update after 240602d
- Score: generative arpeggio and sub pulse added (tempo and density follow chapter intensity, chord follows chapter, stops on mute) - Implemented, builds; **not heard by anyone**, row 22 stays Pending (no sectioned score, reverse handling not tested).
- Not done this session: material/environment passes (rows 4, 6, 9-11, 14), authored camera hand-offs, facial visemes, full-trailer perf, independent review. No visual or audio work was reviewed.

## Update after 7c6eb24
- Sound: per-scene SFX bus cut on chapter change (no stale sounds on reverse/rapid nav) - Implemented, not heard.
- Sound: dialogue ducks music/ambience ~8 dB - Implemented, not heard.
- Watch mode: per-chapter dwell times authored - Implemented; automated check passes (chapters 1-3 only).
- All other items unchanged; see list above.

## Art polish pass 1 (branch feature/cinematic-art-polish)
- Grade: filmic highlight shoulder, split-tone, S-curve, reduced bloom. Stage chapters 5-15 share an architectural fin/light-slit backdrop. Glare reduced in ch2, ch5, ch9, ch15.
- Checked in the Intel browser pane only (stills of ch2, 9, 10, 15); independent reviewer scored the pre-polish build 2-6/10 per chapter (worst: 9, 11, 12, 6).
- Still open from that review: Apple logo on laptop lid, ch6/9/11/12/13 composition and text collisions, rail over 3D content, ch3 to ch2 continuity, real visemes, PCFSoftShadowMap fallback warning.

## Art polish checkpoint 2 (reviewed minimally)
- Authored per-pair transitions (post.js two-target composite), new CSS-grid UI (caption/rail/footnote popover), Blender-authored sets for ch5-9, 11-15 (Cycles/Blender sources in blender/), new hall/laptop for ch1-4, 10.
- Evidence: all 15 chapters smoke-viewed in the Intel browser pane (4:3, stills only), production build passes, layout-check reported 0 overlaps (UI agent), transitions stills read for 9/14 pairs.
- NOT verified: mobile-check end to end, Watch run on the new build, NVIDIA frame times (two scenes render during transitions), independent reviewer pass on the new renders, audio, reduced motion on new sets, Apple-logo removal on the laptop (not confirmed), real visemes.
- Unreviewed raw agent output (with large Blender intermediates) is kept only in a local branch wip/art-polish-unreviewed, not pushed.

## Hero integration checkpoint (after add062d)
- **Verified (Blender + Edge/GTX 1650 Ti):** Laptop screen fixed. The screen quad sat on the same plane as the bezel, which caused z-fighting that tore the image diagonally. Its UVs also run V-up, so the HUD appeared upside down. Fixes: in Blender, `hero_laptop.py` lifts the quad 4 mm and flips V; on the web, `lab.js` adds a polygon offset and sets `hud.tex.flipY = true`. Evidence: `evidence/hero/blender_hero.png` and `evidence/hero/web/ch02_s2.png`.
- **Verified in Edge:** The Poly Haven CC0 desk (`hero_desk_set.glb`) replaces the box desk in chapters 1–3 and 10. The Blender colour grade did not carry through glTF export, so it is reapplied in JS. 0 console errors, build passes.
- **Not done:** sourcing more props, Sculta mechanical props, lab set dressing, and applying this to chapters 4–15. Browser frames still look brighter and bluer than the Blender reference, mostly because of the hall's key glare on the left.
- **Exact next action:** in `c02_laptop.js`, cut `rim`/hall practical intensity on the left and lower `post.bloom` to about 0.45 for ch2 step 2. Re-capture with `set PW_CHANNEL=msedge&& node scripts/capture.mjs evidence/hero/web --only=2,3`. Then fetch the Poly Haven lab props (shelf/rack, cables) with `scripts/fetch-polyhaven.mjs` and place them behind the desk in `makeLab`.

## Update after 770eb51 (asset dressing)
- 20 CC0 Poly Haven lab props fetched, optimised (public/models/props, ~9 MB) and placed via src/chapters/dressing.js. Lab (ch1-3, shared set) Verified in Edge: shelving, chemistry set, cabinets, microscope, multimeter, arm lamp, carts, ducting, 0 errors.
- Ch9/12/13 dressing hooks added (dressSet + KITS). Ch13 screenshot shows props NOT visible yet - the anchor or scale is wrong for authored sets. Ch9 p95 35 ms (15 long frames) - needs profiling.
- Sculta: not installed (no executable, pip package or install directory found). Custom mechanical assets stay in Blender 5.3 scripts.
- NEXT: log the dressSet bbox in ch13 and fix the anchor and scale; tone props down in ch1 (desk props sit in the title haze); drop ch2/3 p95 (~25 ms) by turning off castShadow on props whose hero is false; then dress ch5-7, 11, 14, 15.


## Session 4 checkpoint
- Sculta installed (npm -g sculta-3d + devDependency sculta-3d@0.4.6); CLI eval, PNG render and GLB export verified.
- Sculta assets: assets-src/sculta/{server_rack,robot_arm,holo_pedestal,cable_tray}.sculta -> public/models/props/sc_*.glb.
- Fixed c09/c12/c13 dressing: dressSet uses set metres (floor y=0); the old bbox anchor included sky/ground shells. Verified in Edge, 0 errors.
- Background props no longer cast shadows. ch02/03 p95 still 21-26 ms; triangle count (0.9-1.4M) is the likely cause, not prop shadows.
- NEXT: simplify heavy lab props/laptop with gltf-transform, then dress ch4-8,10,11,14,15 (sc_holo_pedestal for c04/c15).

## Session 5 checkpoint
- ROOT CAUSE of ch1-3 (and ch9) frame spikes: animated CanvasTextures uploaded as SRGB8_ALPHA8 force a CPU conversion in Chrome/ANGLE. core/kit.js fastCanvasTex() routes them through three's video-texture path (RGBA8 + shader sRGB decode). Applied to surface(), env_common glbScreen, bake89 bindScreen. Verified Edge/GTX 1650 Ti: all 15 chapters p95 7-10 ms (was 21-35 ms), 0 errors (evidence/s5).
- Laptop HUD flip moved from tex.flipY to UV repeat/offset.
- 14 more Poly Haven CC0 props fetched; new scripts/optimize-props.mjs (meshopt+webp+simplify); heavy props re-simplified at 0.3.
- Tools: scripts/probe-hud.mjs, scripts/probe-children.mjs.
- NEXT: KITS for c05/c06/c07/c08/c11/c14/c15 in dressing.js using new props (metal_stool_02, worn_metal_rack, hanging_industrial_lamp, plastic_crate_01, portable_generator, potted_plant_02, modern_arm_chair_01, side_table_01) + sc_holo_pedestal; wire via dressSet after each loadSet.

## Session 7 (dressing pass)
- Purpose-built kits for c05 routing, c06 plan, c07 agents, c08 nook, c11 companion, c14 gallery, c15 finale in src/chapters/dressing.js; wired into each chapter's set load.
- Soft contact-shadow blobs under every floor-standing prop (shared texture/material).
- Edge capture evidence/s7: all sampled windows p95 7.1-13.7 ms, 0 errors.
- NEXT: review s7 shots for c05/c08/c11/c14 framing; download Poly Haven PBR floor/wall textures (fetch-polyhaven.mjs) and apply to c05/c07 floors; new Sculta parts (console, conduit junction); transition continuity pass.

## Realism pass (after e1a26c6)
- 11 CC0 PBR sets (Poly Haven + ambientCG) in public/textures via scripts/fetch-textures.mjs; applyPBR()/pbrMaterial() in src/core/kit.js.
- Applied: studio floors (concrete_floor_02), hall resin floor (Concrete034), hall metal (MetalPlates006), painted metal (painted_concrete).
- Per-chapter split-tone grade (post opts.grade), blended across transitions in renderPair.
- c04: soma firing nodes + dendrite cores. Presenter skin: physical sheen/clearcoat/warm wrap.
- Verified Edge GTX 1650 Ti: 0 errors, p95 7-10 ms (ch6 s1 15.5). Evidence: evidence/s8, s8b.
- NEXT: Blender lightmap bake (uv1 + lightMap) for hall and c05/c07/c13 sets; PBR on Sculta GLBs; cut ch3 left flare (bright sprite near presenter hand); c04 brain still overbright (lower ribbon gain); camera hand-off matching in main.js.
