# V5 production and acceptance

The film still follows one request from greeting to a verified browser-only handoff. The implementation continues from `f2b3d2e`; that checkpoint’s grain-free grade, 4× multisampled target, scroll damping, flow field and spring-mass update remain intact.

## Creative selection

The seven provisional treatments were rendered in Chrome and compared in `artifacts/v5/studies/contact.jpg` and `revised-contact.jpg`. Threshold and Relay retain the narrow entrance and open wings; Signal split retains the close profile with space for the two-system graphic; Handoff gives the lightest surface to the completed site. The first flat warm portrait was revised with a skinned textile/face material and less additive particle coverage. Worklight’s tilted unreadable code was rejected for a flat reading plane and a lit physical bench. Inspection relocates dialogue away from the paired phone fixtures. The takeaway from Lusion was scene-specific composition and readable materials, not reproduction of their art.

The professional workshop practical is Poly Haven CC0; see its [asset notice](../public/models/practical/NOTICE.md). It loads asynchronously and is not required for the stage to render. The face still uses the CC0 MakeHuman base. Hairline, iris/lid shading, timing, posture and speaking motion are procedural; the asset does not have a validated facial shape rig or captured performance. The stylized face still reads artificial in some close-ups. Full three-dimensional eyelid/mouth articulation and retargeted voice acting are not signed off.

## Speech and motion

Tested the current audio cues against line timing and replaced spectral-peak jaw drive with an RMS envelope from the playing clip, including a silence floor. Head, neck and shoulder motion react subtly during conversation; speech does not sit on the manual wheel input path. The existing licensed, offline Piper dialogue is retained. Rhubarb supports offline audio-to-mouth cues, but dropping it in would not create missing facial deformations on this rig. CMU is a public motion-capture reference; a compatible, licensed, retargeted character take was not integrated. macOS lists Indian-English voices, but installed availability is not a production redistribution license. No new voice performer or synthesis asset is claimed.

## Reproducible checks

Serve the site on port 4197, or set `THOZHA_URL` to a separate preview. Run `npm test`, `node tools/studies-v5.mjs`, `node tools/accept-v5.mjs`, and `node tools/profile-v5-playback.mjs`. To capture the complete cut use `THOZHA_FILM_DIR=artifacts/v5/final-film npm run record` with `THOZHA_URL` set. The capture muxes the original dialogue tracks offline; it does not record the live audio engine or ambient track. Full-page captures are local ignored artifacts.

Chrome acceptance checked all twelve beats forward and backward, audio indication, real draft/fixed browser navigation checks, handoff, download, touch, resize, reload, context loss and reduced motion. V5-specific acceptance moved and released a real projected satellite and observed the fluid wake energize and decay. A nine-second continuous sweep recorded 522 frame intervals at 16.7 ms median / 16.8 ms p95. Pointer events reached CPU render submission at 15.8 ms median / 35.6 ms p95; scroll events at 16.2 ms median / 16.7 ms p95. These exclude GPU completion, compositor scanout and hardware input; they are not motion-to-photon measurements. This is one local headless Chrome configuration, not device-wide performance evidence.

Independent specialist review is unavailable in this environment. Local visual comparison and automated technical checks do not replace it. See the [production ledger](v5-ledger.md) for open requirements.
