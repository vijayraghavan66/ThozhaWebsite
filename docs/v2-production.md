# Film treatment · Chamber One

A signal reanimates a figure in a dark architectural chamber. It discovers attention, separates into two working mechanisms, and learns to change the space. The chamber then resolves as an image made of the same matter as the figure. Amber is a motivated source: a vertical cut of light, its floor spill, and the edge light on a performer. Slate and cool studio reflections supply the counterpoint.

## Storyboard / shot sheet

Coordinates are in stage space (Y up). The desktop lens is vertical FOV. The handheld track is authored independently in `src/camera.ts`.

| Shot | Camera → target / lens | Performance, layout, transition and cue |
|---|---|---|
| Signal | (3.1,2.6,10.85) → (-1.20,2.22,-.08) / 33° | Slightly bowed wide figure, latent scattered points, portal and repeated bays. Cursor disturbs the field. Low pedal. |
| Formation | (1.9,1.77,8.52) → (-.96,2.18,0) / 35° | Advance and lower to stage height. Points spiral inward and skin-attached detail resolves. Rising interval. |
| Consciousness | (.70,4.02,3.90) → (-.53,3.79,.10) / 24° | Narrow portrait, cool fill and gold rim. Head joints turn toward pointer. Air and subdued upper partials. |
| Dual | (.33,2.88,7.45) → (-1.02,2.36,-.45) / 34° | Retreat through the dissolve into nested iris plates and staggered titanium loom; a signal crosses their gap. Two contrasting registers. |
| Autonomy | (-2.55,4.18,8.42) → (-1.30,2.15,-.12) / 34° | Higher oblique view of five nodes. Ray hits or buttons select a function; filament connections remain in one stage. Branching pulse. |
| Action | (3.46,3.32,5.96) → (-.72,2.96,.04) / 35° | Medium long shot of hand raising into light; drag the floating object or run the explicitly simulated input to shift the aperture. Accented low tone. |
| Learning | (-2.70,3.65,7.17) → (-1.04,2.61,0) / 36° | Reverse angle and quieter light; visitor choices grow bounded three-strand links. Settled suspended chord. |
| Transformation | (1.21,2.14,11.8) → (-.84,2.38,0) / 35° | Pull back, arms release and filament arcs surround an accelerating drift toward letter targets. Brightest pedal. |
| Identity | (0,2.21,11.1) → (0,2.12,0) / 37° | Symmetric axis, portal recedes, particles occupy type outlines at real depth. Sparse closing chord. |

`world.ts` owns one graphics frame loop. Native scroll or optional playback sets a reversible progress value; skeletal poses and stage visibility are sampled from it, never triggered by irreversible tweens. The camera and focus follow separate Catmull–Rom paths. Layer weights, activation and floor spill are coordinated in world space. Pointer coordinates cast a Three.js ray to a stage plane; proxy sphere hits select nodes or grab the Action prop. The effect is a smoothed local GPU field, not a full fluid simulation.

The 163-bone source skeleton retains finger segmentation. Authored joint keys, tracked wrist and index finger, and restrained idles drive GPU-sampled particles. Each point has four barycentrically interpolated weights; the accompanying mesh occludes the rear surface when formed. There is no shared external model service or assistant connection. See `src/character.ts`, `tools/skin.mjs` and the asset ledger.

## Library decisions

Used Three.js WebGL2 + custom GLSL, native Scroll and RAF, RGBE HDR loading, GLTFLoader, and opt-in Web Audio. Browser studies compared point-only vs depth-backed skin and screen-space styling vs authored mobile lenses. No duplicated scene graph or animation engine was needed. The reviewed scroll-timeline treatment informed independent position and target tracks; dedicated GSAP/Lenis/Theatre, R3F, Rapier, GPUComputationRenderer, WebGPU and bloom would add mechanisms not required by the accepted implementation. No wet mirror pass: floor reflections are stylized analytic light streaks, not accurate mirrors. The hand motion is authored procedurally, not mocap or a Blender animation clip.
