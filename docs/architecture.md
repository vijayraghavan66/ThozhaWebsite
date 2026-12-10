# Architecture

Vite + strict TypeScript, DOM-first. Native scrolling, anchored headings, keyboard controls and the accessibility tree do not depend on graphics. The client dynamically imports one Three.js WebGL2 world only when motion/graphics are allowed. There is one ongoing render loop. Scroll only schedules a DOM progress update; the persistent world reads the target and damps to it. `shots` controls dolly, point convergence, yaw, signal, and arm shape in both directions. Sculptures use overlapping visibility windows rather than hard scene switches.

| Index | Shot |
|---|---|
| 00 | Distant fragments gather toward a latent silhouette. |
| 01 | Torso-first convergence, drifting silver bust. |
| 02 | Camera isolates face and rising signals. |
| 03 | Surface thins into stacked aperture plates and a faceted reasoning loom. |
| 04 | Five interactive structures orbit a common dependency center. |
| 05 | The figure reaches toward a boxed aperture; a labeled DOM command simulates a desktop action. |
| 06 | The steps selected in the DOM build up to nine bounded 3D filaments in the chosen order. |
| 07 | Orbit arcs and an oblique profile bring the structures back together. |
| 08 | Quiet portrait behind the return of the title and source links. |

`particles.ts` interpolates seeded trajectories and samples in a GLSL vertex shader, including breathing, raising the cropped arm and depth lighting. The pointer is projected to clip space and drives a distance falloff with separate movement and hold strengths. The scene pose is procedural, not a rig. `sculptures.ts` builds/runtime-loads meshes and lines. `main.ts` owns the DOM, controls, chapter status, fallback and audio intent. `audio.ts` synthesizes oscillators with filtering, retuned per chapter, created only by opt-in.

Visibility changes stop the render loop. Context loss disposes resources and reveals the portrait. The chapter index can reinitialize graphics via still mode. Low/medium/high draw ranges are 25,500/64,000/118,000. Poor sustained frame times lower quality and cap internal DPR. Mobile starts low. There is no WebGPU or heavyweight postprocessing path. The page starts on the poster without a blocking preload.
