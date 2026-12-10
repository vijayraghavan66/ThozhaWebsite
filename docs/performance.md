# Browser acceptance and local performance

## Acceptance

Production build and both Chromium suites passed. The main suite covered a real WebGL2 portrait and loaded Sculta GLB, nine chapters, forward/reverse and rapid seeking, pointer/hold/release frame differences, agent selection, fictional Action, Teach paths, chapter index, audio intent, resize, anchor reload, WebGL context loss, mobile-emulated taps, reduced motion, keyboard skip and explicit graphics-off. No unexpected browser console or page errors remained. Three final GitHub links returned HTTP 200. A separate browser probe simulated `visibilitychange` and confirmed rendering stopped and restarted. It did not measure physical tab scheduling or audio output. Independent review inspected actual rendered desktop and mobile frames; see the research ledger for the remaining mobile facial-readability concern.

## Profile

Local Apple M5 with 16 GB RAM, macOS arm64, headless Chrome 158.0.8127.108, ANGLE Metal renderer reporting Apple M5 (hardware accelerated, not software). Production preview served over localhost. Four ~4-second settled samples for chapters 01, 03, 04, 07; laptop/desktop and touch-emulated mobile. No physical phone, Safari, Firefox, long thermal run, or network-throttled run was measured.

| Setting | Viewport / device → renderer DPR | Particle tier | rAF p50 / p95 / p99 | Median / 1%-tail equivalent | Peak sampled JS heap | App marks scene live |
|---|---|---:|---|---|---:|---:|
| Desktop | 1440×900 / 2 → 1.52 | 118,000 | 16.7 / 16.7–16.8 / 16.8 ms | ~59.9 / ~59.5 FPS | 9.45 MB | 152 ms |
| Touch emulation | 390×844 / 3 → 1 | 25,500 | 16.7 / 16.7–16.8 / 16.8 ms | ~59.9 / ~59.5 FPS | 9.27 MB | 140 ms |

GPU timing was not recorded; rAF cadence is not GPU execution time. Readiness is the live DOM marker, not first-composited pixel. Sampled JS heap excludes native and GPU memory. Observed 2–23 draw calls, 2–56 uploaded geometries across sampled scenes, up to one renderer-internal texture, and 920 triangles in the paired-core shot. Main-thread task duration was 157–274 ms per four-second desktop sample and 128–178 ms on the mobile profile. The startup reported one long task of 57 ms desktop / 54 ms emulated mobile. No GPU texture-memory counters were collected.

The HTML/CSS and DOM entry ship separately from Three.js (~6.9 kB gzip entry JS, ~4.1 kB CSS, ~164.2 kB lazy graphics). Portrait points: 1.416 MB raw, ~1.408 MB gzip; poster: 1.452 MB raw, ~229 kB gzip; GLB: 9.8 kB raw. The first-load bottleneck on a slow link is point data, not the mechanical model; the low tier currently changes the draw range, not the asset download. Profile measured the point asset transfer in 5–6 ms locally; this is not an internet load-time prediction.

## Reproduce

Use `node tools/profile-gpu.mjs` against the production preview (or set `BASE_URL`). Add `HEADED=1` to profile a headed Chrome. Results are written to `artifacts/profile/report.json`; acceptance details and full PNG chapters to `artifacts/acceptance/`. `node tools/scan-preview.mjs` captures 33 ordered browser-rendered frames and a manifest in `artifacts/continuous/`. It is a sampled sequence, not a full-speed movie recording.
