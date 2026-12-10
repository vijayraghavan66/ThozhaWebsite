# Production browser acceptance and performance

Production preview `http://127.0.0.1:4184`, Chrome 158.0.8127.108 on the Apple M5 / 16 GB host; ANGLE Metal reported hardware renderer Apple M5. Desktop viewport 1440 × 900, emulated device DPR 2 and effective high renderer DPR 1.56. Formation held for 331 sampled browser intervals: median 16.70 ms (59.88 FPS), p95 16.70 ms, p99 16.80 ms. This is a short steady-shot RAF sample, not GPU execution timing or a guarantee for the full film or other hardware.

The Formation sample rendered 108,000 skinned particles plus 2,200 atmosphere points, 100 draws, and 37,848 triangles. Browser reported 35.0 MB used JS heap in its page sample, and 14.8 MB in a separate DevTools sample; neither is a peak measurement or GPU memory. DevTools process counters at collection reported 0.713 s cumulative script time and 0.937 s cumulative task time; they are not a dedicated trace. WebGL/asset readiness was verified by the browser but not instrumented as a cold-cache timing metric. DCL was 24.2 ms for the local test navigation and is not graphics readiness. The main startup packet is approximately 3.58 MB (skin, shell, rig); the asynchronous 1.62 MB HDR and 18 kB pair of props arrive separately. Vite reported ~172 kB gzip for the WebGL module. See JSON for observed localhost resource timing; response caching affects transfer values.

The production Playwright suite passed all nine chapters, rapid seek and reverse scrub telemetry, playback, pointer-controlled frame changes, Agent/Action/Teaching interactions, audio opt-in/mute, index navigation, resize, chapter reload, WebGL loss, reduced motion, keyboard skip and mobile emulation. A direct frame comparison is not a perceptual motion test. Video review is silent; sonic quality and sync were not independently evaluated. No physical phone measurement, GPU timestamp profile, exhaustive accessibility audit, or measured first-ready timing is claimed.

- Browser log: `artifacts/v2/acceptance-final.log`
- Raw results and desktop captures: `artifacts/v2-acceptance/`
- Mobile stills: `artifacts/v2/mobile/`
- Browser-recorded film: `artifacts/v2/film/thozha-v2.mp4`; source WebM and sampling strip in the same directory.
