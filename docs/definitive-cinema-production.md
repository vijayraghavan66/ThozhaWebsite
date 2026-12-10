# An Intelligence in Motion · signature sequence checkpoint

Experimental route: `/cinema.html`. Earlier routes remain available. **Watch the short cut** is separate from the full journey and stops at the specialist workspace. It does not execute, approve, or verify on the visitor’s behalf. The route reuses the browser-local missions and existing artifact/portfolio verification. No real device, account or assistant is connected.

## Direction and sources

- Exercised the established Chrome reference sweep (`tools/references-v2.mjs`) with wheel/pointer inputs and entry captures for Lusion, Labs, Active Theory, Igloo, Unseen, KPR and Awwwards. Several sites showed no native scroll movement in the capture window; this does not establish how their input handlers work. Codrops returned an interstitial. The more detailed observations about framing and Lusion’s public Houdini case studies are in [the reference ledger](v5-reference.md). No studio code or imagery is incorporated. The useful design constraints were a legible, dominant image, fewer overlays, and localized interaction that leaves navigation readable.
- Inspired by dust silhouettes in astronomical spiral galaxies and by the distinction between gravitational ray-bending and artistic lens effects in [DNGR](https://arxiv.org/abs/1502.03808). No astronomical imagery, scene assets or lens equations were copied. The result uses two or four procedural translucent world-space sheets and deterministic stars, not ray-marched gas or scientifically simulated lensing.
- Observable specialist outputs and dependencies follow the existing capability review. Rechecked public `markthozha/thozha-3.0` at [`10f658d`](https://github.com/vijayraghavan66/markthozha/tree/10f658dd8f3f16b405009500f7a8de1db156c348): documented researcher/coder/verifier execution and repaired retest; durable progress/recovery/cancellation and bounded worker pool implemented; current physical spoken/interrupt, HeyClicky overlay, Android device and owner-present Teach Mode gates remain distinct. Optional browser approval is not an accepted Android-device run. See [capability matrix](intelligence-capabilities.md).

## Production and reproduction

`production/scripts/cinema_workspace.py` builds the original beveled set, its PBR materials and a two-area-light Cycles rig. It writes `public/models/cinema/studio.glb` (~726 KiB), an editable local `production/blender/cinema-workspace.blend`, and a 1200 × 760 reference render. The GLB and script are original project work; they add no third-party assets. Existing fonts, the HDR and optical gallery retain their [existing provenance](assets.md). Run:

```sh
"$HOME/Applications/Blender.app/Contents/MacOS/Blender" -b -t 5 -P production/scripts/cinema_workspace.py
npm run build
npm run preview -- --host 127.0.0.1 --port 4200
node tools/record-cinema.mjs
RECORD=1 node tools/record-cinema.mjs
RECORD=1 CLIP=interaction node tools/record-cinema.mjs
```

The 28-second short cut and the 12-second drag, fly-through and reverse clip are stored locally as `artifacts/cinema/signature.webm` and `artifacts/cinema/interaction.webm`. The drag capture asserts displacement and recovery before entering the workspace. Clips are silent browser recordings; the route has opt-in synthesized cues, not a recorded voice track. The 72-second full autoplay is stored separately as `artifacts/cinema/full-journey.webm`. To reproduce it without overwriting other routes’ captures, run `ARTIFACT_DIR=artifacts/cinema/full-capture FILM=1 URL='http://127.0.0.1:4200/cinema.html?measure=1' node tests/intelligence.mjs`.

Browser lighting is not baked Cycles lighting. The galaxy uses bounded pointer shear, physical star springs and the existing GPU flow field; the portal uses a selected-star-centered, dual-render-target aperture with localized color separation. Camera trajectories are runtime cubic curves and a directed approach, not Blender animation exports. The prior real-time glass, planar reflections and shadow pipeline remain in use. The monitor shows mission-dependent contents; those contents do not make the physical room distinct for each agent.

## Review status

The short cut is an improvement over the baseline’s evenly bright trails and repeated upper-right panels. Ordered frame review still shows the Request and Understanding imagery reading too similarly, the portal destination arriving relatively late, and the practical set’s simple material detail. No claim of feature-film realism, scientific optics, continuous human playback review, or independent artistic acceptance. The original full journey is not replaced by this cut. New environment production for research, verification and learning, fresh voice/Foley, technology comparisons, and physical trackpad testing remain open.

Evidence: [`evidence/cinema-universe/`](evidence/cinema-universe/); local videos and intermediate captures under `artifacts/cinema/`. The 1440 × 900 Chrome reports measure browser frame intervals on the M5; the main run includes holds and interactions and is not a whole-film timing benchmark. The event samples end at render submission, not visible display response. Mobile testing is emulated.
