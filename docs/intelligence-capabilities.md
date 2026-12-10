# Inside the Intelligence · capability review

Public `markthozha/thozha-3.0` inspected at [`d3ef86c`](https://github.com/vijayraghavan66/markthozha/tree/d3ef86c1a549b53a530db37ac08e3bb2c0f5ba9f). This is a source/documentation review, not a fresh physical acceptance run. The website does not import application code.

| Surface | Status in documented evidence | On this route |
|---|---|---|
| Gemini Live conversation (`THOZHA_3_FEATURE_MATRIX.md`) | Configured; earlier typed response; current physical spoken/interrupt acceptance pending | Local captions and optional procedural cues, not a provider session |
| Codex execution, researcher/coder/verifier (`THOZHA_3_AGENTS.md`, feature matrix) | Documented live parent-to-child dependency chain, isolated artifacts, failed check, repair, successful independent rerun | Authored missions and explicit browser checks; no private reasoning |
| Durable progress/recovery (`core/tasks/engine.py`, `store.py`) | Implemented and automatically exercised | Local step clock and progress; not a durable runtime |
| Research / project development (`THOZHA_3_RESEARCH.md`, `THOZHA_3_PROJECT_VERIFICATION.md`) | Bounded public research implemented; research live acceptance varies. Prior project builds documented; build, smoke and behavior verifications are distinct | Fixed source notes, one local timer project, one fictional file manifest |
| HeyClicky / native desktop (`THOZHA_3_NATIVE_DESKTOP.md`) | Calculator AX result documented; integrated visible overlay and broader physical acceptance remain pending | Ghost pointer and real buttons in a disposable HTML workspace; no device access |
| Companion (`THOZHA_3_ANDROID_COMPANION.md`, `core/tasks/companion.py`) | Loopback routes tested; physical Android pairing pending; Wi-Fi/TLS gateway routes planned, not present in reviewed source | Fictional companion prompt, explicitly not a verified Android workflow |
| Teach Mode (`core/teach_mode.py`, `THOZHA_3_WORKFLOWS.md`) | Early implementation and automated review/skill-store tests; owner-present observation/record/replay pending | Local draft review only; no memory or skill-store writes |

Only the existing optional portfolio fixture uses isolated browser action verification. The lunar checks validate local citation coverage, not live source accuracy; the timer check validates pure state transitions and an actual browser acceptance exercises the interactive sample; file checks validate the sample manifest, never touch the filesystem.
