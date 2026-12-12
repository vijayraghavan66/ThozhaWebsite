# Production ledger

## 2026-12-12 — Direction reset
- Iris prototype rejected by user. Archived: git tag `checkpoint-iris-v1` (commit 4dde5a9).
- New brief: 15-chapter product demonstration, each chapter its own scene (title, laptop, voice, neural, routing, processing, subagents, HeyClicky desktop, non-blocking, voice presenters, phone approval, verification, teach mode, extras, finale).
- Rules: no planned feature shown as shipped; FEATURES.md (read-only inventory of MarkThozha) is the source of truth; approval demos labelled illustrative; no real mic/phone/OS access.

## Architecture
- One WebGL renderer, one scene per chapter (own group, lights, fog, camera rig); chapter engine handles gated wheel/touch/keys advance, reverse nav, chapter nav, cross-fade/warp transition.
- Audio: synthesized Web Audio, per-chapter stems + one-shots; off by default.

## Status
- [x] FEATURES.md inventory (subagent; not yet independently spot-checked)
- [x] Chapter engine (gated wheel/touch/keys, reverse nav, dot nav, light-warp transition) src/main.js
- [~] Ch1 title (3D letters, O ring needs check), Ch2 laptop (assembles, opens, screen boots; good), Ch3 voice (waves + samples; needs polish), Ch4 neural (needs visual pass). Ch5-15 NOT built.
- [ ] Assets / licences (ASSETS.md)
- [ ] Reviewer passes

## Known limits (honest)
- Human presenters (ch.10) need properly rigged licensed characters; no account-free source is verified yet. Blocker candidate if none found.

## 2026-12-12 — Inventory result (FEATURES.md, subagent report; spot-check before relying)
Contradictions with the brief (decided: show only what exists; label the rest "Illustrative / not in current build"):
- Ch5 routing: no Gemini-vs-GPT classifier. Gemini Live always handles voice; tasks/side calls walk a Gemini model ladder, optional provider appended (`_provider_first()` setting, default off). GPT/Codex is experimental (one-shot CLI fallback). -> depict as "voice engine" vs "task ladder", Codex labelled experimental.
- Ch7 subagents: only `general` and `researcher` exist. Developer/Browser/File/Verifier = illustrative only, labelled.
- Ch8 HeyClicky: NOT FOUND. Ghost cursor exists as passive overlay, real-click acceptance pending. -> demo as "ghost cursor (overlay)" in a simulated desktop; no HeyClicky claim unless user confirms.
- Ch11 Android: no app source. QR pairs a phone web dashboard. Approval = CONFIRM banner for irreversible actions only (restart, shutdown, wifi, close-all), 90 s timeout. No per-task approve/reject. -> phone scene = web dashboard + illustrative approval, labelled.
- Ch13 Teach Mode: NOT FOUND. Scheduled routines exist. -> show as "planned / illustrative" or merge into routines.
- Voices: Gemini Live Charon (default), Puck, Kore, Fenrir, Aoede (no gender metadata); Kokoro offline `af_heart` with speed.
- HUD palette: bg #101216, panel #171a20, accent #92aaff, amber #e8bd83, green #73d4aa.

## Open issues
- Browser pane fps 5-30 (Intel GPU). Not yet measured on NVIDIA.
- Not yet run: independent visual-reviewer, mobile, reduced-motion, sound, pointer verification.
- Ch3: transcript on screen only; no spoken audio sample yet.

## 2026-12-12 — Owner rating 1/10; production method change
- Published checkpoint: github.com/vijayraghavan66/ThozhaWebsite branch feature/cinematic-production, commit 4e8a2fe (source under cinematic/). main and all other branches/tags untouched, no force-push.
- GPU: browser pane renders on Intel UHD (ANGLE D3D11). Scene is cheap (9 draw calls, ~46k tris), so slowness = Intel + RectAreaLights + physical materials. Edge is already set to High performance (NVIDIA) in Windows; Claude app is not. Must measure in Edge, not the pane.
- Assets: Poly Haven has no modern laptop/phone/human (only a retro "classic_laptop"). Sketchfab/BlenderKit need the owner's login. Plan: hard-surface laptop and phone modelled in Blender (bevels, ports, keyboard, UV'd, Cycles-baked AO) -> GLB; characters via MakeHuman (CC0 output) or owner-supplied Sketchfab/Mixamo downloads; Khronos Sci-Fi/Damaged Helmet style PBR as material reference only.
- Next: Blender laptop + Cycles reference render, title->laptop continuous camera sequence, Edge GPU frame-time measurement.

## 2026-12-12 — Real assets in the engine (checkpoint 3)
- scripts/prepare-assets.sh: reproducible gltf-transform optimisation (meshopt + webp). 207 MB sources -> 13 MB in public/models (laptop 0.7, hall 9.5, brain 0.7, phone 0.6, presenters 1.2/0.9). Checksums in docs/CHECKSUMS.txt.
- Ch2 now uses the real laptop (lid animation node "Bevels_2": opens to -110deg by t=4s, closes again by t=16s; we scrub 0.05..4.45s) on a console inside the real sci-fi hallway (floor y=-0.26, ceiling 2.7, corridor centre x~0.5). The display mesh (material "Material.002") carries the live HUD canvas.
- Verified in pane: laptop opens, screen shows HUD, no console errors; 26 fps on Intel pane.
- Known issues: hall reads very white/bright; caption overlaps laptop; screen texture orientation unchecked; ch1 title, ch3 voice (still procedural laptop), ch4 neural (still procedural) not yet rebuilt; no human, no speech audio, no continuous camera link between chapters.
- Lip-sync plan: presenters have skin only. Options: (a) retarget a licensed 52-shape head (facecap licence unverified), (b) build visemes in Blender via shape keys on the head region of the Renderpeople mesh + Rhubarb timings, (c) jaw-bone only. Decide after inspecting the head topology in Blender.
- NVIDIA measurement still outstanding (pane cannot use the dGPU; plan: Edge via extension).
