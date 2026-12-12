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
| 8 | Chapter 4 brain: offline Blender smoothing pass | Pending | needs Blender run |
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
| 21 | Watch: full 15-chapter recording reviewed | Pending | |
| 22 | Score sections + audio cancellation on reverse | Pending | |
| 23 | Audio heard by a human | Pending | needs owner listening test |
| 24 | Scroll friction profiled with real wheel input | Pending | |
| 25 | p95 ≤ 16.7 ms on all chapters | Pending | ch1–3 watch run: median 7.0, p95 17.8, p99 21.7 ms, 3 long frames |
| 26 | Mobile / reduced-motion / accessibility re-verification | Pending | |
| 27 | Independent visual review | Blocked | no independent reviewer process available in this environment |
| 28 | GitHub publication, main untouched, no force-push | Verified | per-commit remote check |
| 29 | Asset licensing docs | Verified | docs/ASSETS.md, in-site Credits |

## Next action
Visually verify each authored hand-off (rows 17), then chapter art passes in story order (rows 3–14).

## Update after 7c6eb24
- Sound: per-scene SFX bus cut on chapter change (no stale sounds on reverse/rapid nav) - Implemented, not heard.
- Sound: dialogue ducks music/ambience ~8 dB - Implemented, not heard.
- Watch mode: per-chapter dwell times authored - Implemented; automated check passes (chapters 1-3 only).
- All other items unchanged; see list above.
