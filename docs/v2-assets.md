# V2 assets and provenance

| Asset | Origin and license | Use |
|---|---|---|
| Neutral character body, default skeleton and default weights | MakeHuman `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`. Base OBJ is byte-identical to upstream; skeleton and weights independently declare CC0. Notices are in `tools/source`. No MakeHuman engine code. | Full body and fingers; 26,756 skin triangles; 163 joints. `node tools/skin.mjs` builds `skin.bin` (3,024,000 B), indexed `shell.bin` (~524 KiB), and compact `rig.json`. No textures. |
| `iris.glb`, `loom.glb` | Original Sculta scripts under `tools/source`. Sculta 0.4.6 GPL-3.0-or-later authoring tool; neither runtime nor engine binary redistributed. | 264 and 176 triangles in strict WASM build; both watertight. 1.88 and 1.38 m wide. Stacked in chamber. Rebuild with `tools/build-chamber.sh`; validation in `artifacts/v2/modeling.log`. |
| Studio Small 09, Sergej Majboroda | [Poly Haven asset](https://polyhaven.com/a/studio_small_09), CC0 via [license](https://polyhaven.com/license), original 1K RGBE selected from public API. | ~1.5 MiB; local environment lighting only, not sky/background. |
| Barlow Condensed Bold, IBM Plex Mono, Space Grotesk | Self-hosted Latin subsets, SIL OFL 1.1 notices in `public/fonts`. | Display and interface. Particle finale samples the locally loaded outline, using the same font as the opening. |
| Stage, calibration lines, props, particle shaders, sound, poster | Original materials and scene code; poster captured from same renderer. | No external texture, sound, shader or proprietary studio assets. |

V1’s native Sculta build measured 2,862,928 bytes on this machine; that evidence remains in the historical [asset ledger](assets.md). V2 does not claim a 1.7 MB native binary. Dependency versions are locked in npm; runtime Three.js is MIT. Material, rig and render sources are editable without needing an external service. Blender, MPFB and third-party mocap are not required by this implementation; no asset from Sketchfab, Khronos samples, ambientCG, OpenGameArt or other unaudited download searches is shipped.
