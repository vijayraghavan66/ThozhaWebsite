# V3 — One Request

## Release and recovery

Workspace `/Users/vijay-25589/Documents/Thozha_Website`. V2 is Git tag `v2-chamber-one` (`c21fea7`); `artifacts/thozha-v2-recovery.bundle` was verified by Git as having complete history. Nothing was published. No assistant checkout, runtime, provider, desktop permission or local memory was used by the site.

## Source basis and dramatisation

Reviewed public `thozha-3.0` at `d3ef86c1a549b53a530db37ac08e3bb2c0f5ba9f`, via Git remote and a read-only public archive. The current [feature/acceptance matrix](https://github.com/vijayraghavan66/markthozha/blob/d3ef86c1a549b53a530db37ac08e3bb2c0f5ba9f/docs/THOZHA_3_FEATURE_MATRIX.md) is the evidence boundary, not the scripted dialogue.

| Area | Source and boundary |
|---|---|
| Voice and routing | `main.py`, `core/gemini.py`, `providers/llm_codex_cli.py`, `gui/window.py`, `gui/hud.py`. Gemini Live is the default when configured; the no-key Codex path is a slower turn-by-turn fallback previously exercised on a Mac. Current authenticated Gemini audio, interruption and physical microphone acceptance are not established. |
| Concurrent tasks and handoff | `actions/background_tasks.py`, `core/tasks/{desktop,engine,agents,store}.py`, `main.py` task-event pump. Persisted progress/events, idle-turn delivery, artifact collection and dependent researcher/coder/verifier roles are implemented. The matrix documents live child-task activity and a prior live portfolio, but no post-fix long build run. |
| Computer interaction | `core/codex_computer_use.py`, `core/screenact.py`, `gui/ghost_cursor.py`. Native scoped Calculator accessibility dispatch was demonstrated previously; visible on-device cursor acceptance is pending in the matrix. The film never controls the OS. |
| Verification | `core/codex_verifier.py`, `core/codex_workspace.py`, `core/tasks/engine.py`. The branch documents independent checks and a correction; release and exact corrected-candidate repeat acceptance are distinct. The site runs a benign DOM interaction test, not a Codex task. |
| Learning and memory | `actions/teach_mode.py`, `core/teach_mode.py`, `core/workflows/store.py`, `gui/workflow_panel.py`, `memory/conversation_history.py`. Owner review, draft state and history exist; the early native observation mode has limited supported events and pending device acceptance. The film’s approval has no persistence or execution semantics. |

## Treatment and implementation

The `src/story.ts` timeline ties authored dialogue beats, shot durations and camera progress together. Greeting and listening are framed at the aperture. A brief bridges the portrait to the Sculta intelligence pair and 3D dependency structures. The build changes files in an actual editor surface; a fictional browser opens the draft from the reaching hand shot. The return to a close-up during concurrent verification deliberately reuses the voice framing. The defect and retest resolve into the live artifact, learning grows a reviewable path, and the pose dissolves to the particle wordmark.

`src/main.ts` derives the active beat and local phase from native scroll; autoplay seeks that same clock. Captions are accessible DOM text, with a complete transcript in Index. `src/workbench.ts` checks two isolated 390 px iframes, validating message source, real click state, computed visibility, a resolvable route, and close-on-selection. The fix is the shipped event listener; the draft intentionally skips it. No live logs are claimed. `public/portfolio/` is the working no-dependency artifact, and `public/field-notes.zip` includes the three exact files. The website’s static server serves it; no simulated shell or process is launched.

Scene geometry, adaptive particle budgets, HDR and skinning stay on the existing Three.js/WebGL 2 renderer. HTML panels have subtle perspective and authored layout; they are not occluded 3D textures. The existing bone rig gained amplitude-driven jaw/head cues; this is not lip sync, eye tracking or captured acting. No motion capture or new asset library was integrated. `src/voice.ts` plays one opt-in audio stream and analyses actual samples; `src/audio.ts` supplies the original retuned ambient bed. Reverse scrubbing is silent; replay resets spoken cues. Still mode preserves all dialogue and demos.

## Assets and licenses

Inherited models, fonts and lighting retain the terms in `v2-assets.md`. Field Notes and its architectural illustrations are original fictional materials; no photographer’s likeness or collection is used. Its ZIP is intended as an example source handoff. Piper 1.9.0 was used as an offline synthesizer; the GPL engine and voice model are not served. See `public/voice/NOTICE.txt` for model ancestry, dataset attribution and speaker IDs. Both speakers are synthetic; the “Vijay” role is not a voice recording or clone. Firefox, Safari and physical phones were not part of this V3 acceptance.

## Evidence

- `artifacts/v3/acceptance/`: 1440 × 900 shot captures, mobile emulation and stills, Chrome JSON report.
- `artifacts/v3/film/`: complete cinematic cut and browser capture; video audio is mixed from the same pre-rendered speech clips, not a capture of the Web Audio device output.
- `artifacts/v3/research/creative-review.txt`: independent critique of actual initial browser stills. It flagged panel overlap, tiny status copy, indistinct handoff, and the weak simulation label. The follow-up moved important panels down/right, enlarged status copy and handoff, and promoted the fictional-task label. Review of the independent stills is not a claim that a second reviewer watched final film footage.
