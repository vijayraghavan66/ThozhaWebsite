# The Listening Chamber

An isolated 15.5-second interactive sequence in `/optics.html`. It does not change the story or replace the preview at `/`, `/hero.html`, or `/contour.html`. The four beats are Presence, Contact, Refraction, and Connection. The camera moves through an opening in the first sculpture (not through the glass volume); the inner structure was present in the background from the opening shot. No assistant, desktop, microphone, or credentials are accessed.

## Reproduce

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4200 --strictPort
# In another shell, or reuse the preview already running on 4200:
FILM=1 node tools/shots-optics.mjs
THOZHA_URL=http://127.0.0.1:4200 node tests/gesture.mjs
THOZHA_URL=http://127.0.0.1:4200 node tests/beyond.mjs
```

`FILM=1` writes the visual Chrome recording to `artifacts/optics/sequence.webm` (1440×900, roughly 18 seconds including handles; no audio track). The route itself has opt-in procedural tones. Use Play sequence to follow the authored 24 fps camera track continuously, or wheel, swipe, use the chapter buttons, or use navigation keys to scrub between stops at authored durations. Reduced motion disables autoplay and shader motion and makes beat changes immediate. `?quality=low` reduces texture and simulation resolution. On WebGL failure or context loss a Cycles poster and functional chapter text remain.

### Production sources

```sh
# Run from the repository; use the executable for the installed Blender version.
~/Applications/Blender.app/Contents/MacOS/Blender -b -t 8 -P production/scripts/optics.py -- --render
```

The script creates the original gallery and closed swept glass mesh, calculates the aperture shape key, authors Bézier position, aim and lens curves, converts each sampled camera frame to Y-up, and exports the GLB and camera JSON. The editable result is `production/blender/listening-chamber.blend` (local; regeneration from the script does not depend on that file). It renders four Cycles frames under `artifacts/optics/`. The still used for fallback is distributed separately. See [asset credits](../public/models/optics/NOTICE.md) for the two reused CC0 textures and fonts. Route-specific models, poster, texture and camera track total about 4.3 MiB before HTTP compression, plus the shared HDR and code/fonts.

## Rendering choices and references

- [Three.js transmission example](https://threejs.org/examples/#webgl_materials_physical_transmission) and [MeshPhysicalMaterial](https://threejs.org/docs/#api/en/materials/MeshPhysicalMaterial): the working browser experiment uses the built-in screen-space opaque-scene buffer with IOR 1.46, thickness, roughness, absorption and restrained dispersion; no recursive ray tracing. This can lose samples beyond the screen or near silhouettes. The GPU flow map and local world-space influence modify the geometry. Highlights follow the baked shape-key normals, but live displacement does not fully recalculate those normals.
- [Three.js Reflector](https://threejs.org/docs/#examples/en/objects/Reflector): a working planar mirror pass through a virtual camera, with a local fluid displacement applied to projected reflection UVs. The glass uses an opaque environment-lit proxy **only in the mirror pass** to avoid transmitting a recursive main-pass buffer. Reflected glass therefore does not exactly match the direct view. The floor light pattern is procedural, not traced caustics.
- Browser scene uses PMREM HDR environment, directional PCF shadows, spot/hemisphere fill, distance fog and AgX. Cycles is a separate offline reference. Browser rendering does not implement global illumination, physically correct transparent shadows, volume scattering or temporal depth of field/motion blur. The sandstone is a triplanar diffuse projection rather than real surface displacement.
- See [existing interactive reference notes](v5-reference.md) for Lusion. This pass applies a single focal object, local deformation that leaves the type intact, and geometry/camera baking; it does not establish how Lusion implements its effects. No fresh cross-site motion comparison or isolated WebGPU/TSL, Theatre.js or Rapier benchmark was completed. There is no new dependency or renderer migration.

## Verification and review

[Chrome JSON](evidence/optics/acceptance.json) records the full autoplay, a press-and-release assertion, forward/reverse wheel, mobile swipe, sound opt-in, initialization fallback and forced context loss, with no unexpected page errors. [Main film regression](evidence/optics/beyond-regression.txt) includes approval, the real portfolio verification and download; [gesture results](evidence/cinema/gesture.txt) cover deliberate and momentum input. The new test runs the accelerating swipe that had double-stepped and reverses mid-move.

On Apple M5, 16 GB, Chrome 158 with ANGLE/Metal requested, 1440×900 desktop viewport: median interval 16.7 ms, p95 and p99 16.8 ms, no interval over 33.34 ms in the sampled autoplay. First submitted frame was observed after about 238 ms on localhost. Median gesture acknowledgement-to-render-call completion was 3.2 ms over **four** samples; it excludes pre-recognition accumulation, GPU completion and display latency. The report includes a final main-pass counter and sampled JS heap; neither is a GPU-memory or total render-cost measurement. Mobile was emulated. Physical trackpad input and cross-device performance are unverified.

[Opening](evidence/optics/beat-0.jpg) · [Warp](evidence/optics/warp.jpg) · [Destination](evidence/optics/beat-3.jpg) · [Mobile](evidence/optics/mobile.jpg) · [Ordered frames at 2 Hz](evidence/optics/motion-sheet.jpg) · [Cycles frame](evidence/optics/cycles-transition.jpg)

Self-review used the recorded sequence's extracted frames, not a watched playback or an independent reviewer. The camera goes through a refractive foreground, and the surrounding sandstone/reflection lines give it a clear speed and scale reference. This is a more spatial shot than Contour's object-to-camera beats, not a new destination world: the frame resolves to another sculpture in the same gallery. The final sculpture still reads as intersecting loops; on mobile, the reflection becomes visibly lower resolution and the gallery dominates the portrait view. Keep the sequence isolated rather than promoting it as the finished Beyond the Screen direction. Next: design a destination with a genuinely different visual and interaction state, improve mobile reflection/framing, and get independent real-time playback and physical-input review before extending it across the film.
