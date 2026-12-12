# MarkThozha feature inventory (from source, read-only inspection)

Repo: the local assistant repository (read-only). It is "THOZHA 3.0", a personal, non-commercial branch of FatihMakes' Mark LVIII
(Python, PyQt6 desktop HUD, Gemini Live voice). `readme.md` is mostly upstream Mark LVIII text. `docs/THOZHA_3_BASELINE.md`
and `THOZHA_3_ANDROID_COMPANION.md` are the honest status docs. Tests were NOT run for this inventory; they were only read.

Status key: verified = tests/bench or clearly working code; impl = implemented-unverified; exp = experimental; planned; NOT FOUND.
All paths are relative to the repo root.

## 1. Headline findings (corrections to the brief)
- The repo has no HeyClicky, no Teach Mode, no named specialist subagents (planner/coder/verifier), no Android app source and
  no QR pairing for an Android app. Searches for `heyclicky`, `teach`, `subagent` returned no hits.
- There is no per-request router between Gemini Live and GPT/Codex. Gemini Live is always the voice and conversation. GPT/Codex is
  an optional text-only fallback "rung" for one-shot side calls and background tasks.
- The 3D face, "Hey Jarvis" wake word and the "JARVIS" name are still present in code. Branding is only partly changed: window title
  is `THOZHA 3.0`, but the arc text still says "MARK  LVIII" (`gui/hud.py:676`) and the phone dashboard says "JARVIS".

## 2. Capability table

| Capability | Status | Evidence / note |
|---|---|---|
| Natural voice conversation | verified (partly) | `main.py` holds an asyncio Gemini Live session, streams mic and speaker audio, echo guard (`core/echo.py`), interrupt by voice, push-to-talk, optional wake word (`core/wake_word.py`, openwakeword "Hey Jarvis"). Watchdog and live-session tests: `tools/test_live_watchdog.py`, `tools/test_live_session.py`. Real-mic acceptance is stated as pending in BASELINE. |
| Gemini Live | verified | `core/gemini.py:LIVE_MODELS` = `models/gemini-3.1-flash-live-preview`, fallback `models/gemini-2.5-flash-native-audio-preview-12-2025`. Upstream readme reports a 110-request tool-choice bench (99-100 % right tool). GoAway reconnect is unit-tested; live server rotation not yet accepted. |
| GPT/Codex task execution | exp | `providers/llm_codex_cli.py` (id `codex_cli`, label "Codex CLI"): one-shot, non-streaming, text-only, no vision, minimal env, via `codex exec`. `core/codex_workspace.py` + `actions/dev_agent.py`: Codex builds a new project in an empty sandboxed workspace (no network, no dependency install, no execution of the result). Tests: `tools/test_codex_cli_env.py`, `test_codex_workspace.py`, `test_dev_agent_build_safety.py`. BASELINE: persistent Codex SDK/app-server "a later milestone". Also generic OpenAI-compatible providers (`providers/llm_openai.py`: OpenAI, Groq, DeepSeek, Mistral, xAI, OpenRouter, Together, Cerebras, Ollama, LM Studio, llama.cpp, vLLM, Jan, MiniMax, custom). |
| Model routing | impl | See section 3. Fixed fallback ladder, not a classifier. Test: `tools/test_gemini_provider_routing.py`. |
| Conversation continuity | verified (unit) | Live session-resumption handle kept and replayed on reconnect (`main.py` ~653-667, 1125-1191); GoAway watcher reconnects before server close (`core/live_session.py`, `test_live_session.py`). A voice change deliberately drops the handle (`_on_voice_change`). |
| Context / memory | impl | `memory/memory_manager.py` + `memory/long_term.json` (user facts; per upstream readme only facts the user states about their life are saved). Memory panel in dock. Background agents with web access are deliberately NOT given `recall_memory` (`core/tasks/tools.py`). BASELINE Phase 4 lists "reviewed, editable memory and durable history" as still to do. |
| Task planning | impl (research only) | `agents/researcher.md` has `mode: research`; `core/tasks/research.py` runs plan -> per-sub-question investigation with quotes checked against pages -> gap review -> cited report. Other agents run one open tool loop with no explicit planner. |
| Specialist subagents | impl, 2 roles | Profiles are Markdown in `agents/`: `general` ("General assistant", 15 min, 40 rounds) and `researcher` ("Researcher", 10 min, 300 rounds, research mode). User folders can add or override (`core/tasks/agents.py`). Tools allowed to them: search_web, web_search, fetch_page, notes, write_file, file_processor, recall_memory. No coder/verifier/computer-use role exists. |
| Parallel execution | impl | `TaskEngine(max_parallel=2)` default (`core/tasks/engine.py`), scheduler and worker threads. Parallelism is across tasks, not within one. |
| Non-blocking conversation while tasks run | verified (unit) | `actions/background_tasks.py` returns at once with a task id; the engine runs on worker threads; on finish the app speaks via `request_say` (`core/tasks/desktop.py`). Restart recovery test: `tools/test_task_recovery.py` (stub model, no network). |
| Live progress | impl | Tasks are saved after every round; agents emit one short progress line (<= 12 words); events written to the store. HUD has a TASKS panel with `TaskRow`s polled every 2 s (`gui/window.py:1437`). Status flow: queued / scheduled / running / waiting_quota / done / failed / cancelled. |
| Native computer control | impl | `actions/computer_control.py`, `computer_settings.py`, `window_control.py`, `core/screenview.py` (eyes, accessibility tree + vision fallback), `core/screenact.py` (hands: clicks land on elements, not model-guessed coordinates). Windows by app name tested (`tools/test_window_control.py`). BASELINE: a live native click is unverified. Background task agents are forbidden from acting on the computer. |
| Browser control | impl | `actions/browser_control.py` (Playwright, real browser profile detection, native open fallback). No test file. |
| HeyClicky | NOT FOUND | No occurrence anywhere. |
| Ghost cursor | exp | `gui/ghost_cursor.py`: passive, click-through, output-only overlay painted only after `core/screenact` really dispatched input (phases move/hover/drag/down/up/click/right_click/double_click/scroll). Colors: halo rgba(145,170,255,58), pointer fill (119,146,233), ripple (170,190,255). Test: `tools/test_pointer_observer.py` (mocked mapping). Real-click acceptance pending. |
| Voice customization | impl | See section 4. |
| Android companion | planned / partial backend | No Android source in repo (and none licensed for reuse; BASELINE says not copied). Backend pieces exist: `core/tasks/companion.py` (device-scoped list/get/cancel, idempotent submit) and `core/companion/pairing.py` (P-256 pairing authority). Tests: `tools/test_companion_tasks.py`, `test_companion_pairing.py` (5 each, temp dirs). HTTP routes, owner approval UI, TLS gateway and device acceptance: "not implemented". |
| QR pairing | impl for a phone web page only | `gui/overlays.py:RemoteKeyOverlay` (line ~1676) shows a QR (`qrcode[pil]`) for the existing phone web dashboard `dashboard/server.py` (HTTPS 8001, HTTP 8000 redirects, AES-256-GCM over PBKDF2 pairing key, device login/revoke). This is a browser dashboard, NOT the Android companion. The Android invitation/claim flow exists only as `pairing.py` primitives, with no QR UI. |
| Human approval / reject / cancel | impl | See section 5. |
| Task verification, error recovery, retry | impl | Per-round checkpoint; interrupted tasks requeue; `MAX_ATTEMPTS = 3` then failed; `waiting_quota` sleeps 300 s then resumes; model ladder with cooldown on quota/gone/unavailable; budgets (minutes, rounds) then forced write-up; research mode quote-checks against pages read; `core/outcome.py` truthful results; window actions "read back from the system"; `core/code_checks.py` syntax checks on generated code. Tests: `test_task_recovery.py`. |
| Teach Mode / reusable workflows | NOT FOUND | Nothing records or replays user demonstrations. Closest: `actions/routines.py` + `core/routines/` (scheduled/triggered routines: startup, time, etc., delivered by voice or silent, optionally handed to an agent; `memory/routines.json` ships "Opening briefing"). That is automation, not Teach Mode. |

## 3. Model routing, exactly
There is no "complex request goes to GPT" classifier. Two mechanisms exist.

Voice turns: always Gemini Live (`main.py`; tools declared to Live). The Live model itself decides which tool to call, guided
by `core/prompt.txt` and each tool's description. To start long work it calls the `background_tasks` tool (start / status / result
/ cancel / agents) (`actions/background_tasks.py`).

Side calls and tasks use a ladder (`core/gemini.py`, `core/tasks/brain.py`):
- Tiers `FAST`, `SMART`, `SEARCH`; each is a tuple of Gemini models (`_LADDERS`), `LIVE` first for FAST/SMART one-shots.
- `_provider_rungs(tier)` appends one configured provider as `"prov:<id>"` (e.g. `prov:codex_cli`). `SEARCH` never gets one.
- Order in `brain.ask()`:
  `rungs = (provider + gemini) if (provider and gemini._provider_first()) else (gemini + provider)`
- `_provider_first()` is the user setting `get_sidecar_first()`; default off ("Gemini answers in under a second").
- On failure a rung is rested by quota/gone/unavailable cooldown and the next is tried; if all fail, `NoModel(transient=...)`
  puts the task into `waiting_quota`. A task begun on Gemini can continue on a provider because turns are stored vendor-neutral.
- Background-task turns skip the Live rung (it cannot take tools there). Explicit Codex selection stays eligible with no Gemini key.
- Codex is therefore a fallback or opt-in preference, plus the separate project-builder path in `actions/dev_agent.py`.

## 4. Voice customization (actual values)
- Gemini Live prebuilt voices (`memory/config_manager.py:155`): `Charon` (default), `Puck`, `Kore`, `Fenrir`, `Aoede`. Genders are not
  declared in code. Changing the voice reconnects the session and drops resumption context.
- Offline Kokoro (`core/tts.py`): default `af_heart`, speed parameter (default 1.0). Prefix = language and gender, e.g. `af_`/`am_`
  American English female/male, `bf_`/`bm_` British, `jf_` Japanese, `zf_` Mandarin, `sf_` Spanish, `ff_` French, `hf_` Hindi,
  `if_` Italian, `pf_` Brazilian Portuguese, `rf_` Russian, `ef_` German.
- Edge TTS: default `en-US-GuyNeural`. ElevenLabs: voice id, default `pNInz6obpgDQGcFmaJgB`.
- Provider TTS (`providers/`): Piper (about 50 languages, downloaded `.onnx` voices, `speed` default 1.0, i.e. length_scale 1/speed),
  system voice (`rate` -10..10 on Windows; mapped to 90-400 wpm on macOS, 80-450 on Linux), ElevenLabs.
- Languages: `core/speech_languages.py` default codes include ar, da, de, el, en, es, fi, fr, he, hi, id and others. Only
  `locales/en.json` ships; the upstream readme claims 7-language tool testing.
- No named "Thozha voices" or per-voice gender metadata beyond the above.

## 5. Approval / reject / cancel
- Only genuinely irreversible actions need human approval, through `core/confirm.py`. The model cannot forge it: the UI issues the
  token and `resolve()` runs the stored action only after a human presses CONFIRM. The model gets an immediate "waiting" sentence
  and keeps talking. Times out after 90 s. One pending confirmation at a time.
- Gated today: `computer_settings` restart, shutdown, toggle_wifi (`actions/computer_settings.py:875`) and `window_control`
  "close everything except..." (`actions/window_control.py:377`). Banner reads "WARNING CONFIRM", buttons "CONFIRM" and cancel (`gui/overlays.py:~697`).
- Everything else reversible runs immediately and is pushed onto `core/undo.py` ("undo is faster than a question").
- Face Lock (a plugin file not in the repo) and `core/phonegate.py` handle lock / phone gating. While locked, phone commands are refused.
- Background tasks: `cancel()` (stop, no report) and `cancel(finish=True)` (stop and write report now); `steer(note)` injects a new
  instruction next round. These are exposed via the `background_tasks` tool and the TASKS panel (`_open_task`).
- There is no per-task approve/reject UI for agent plans or for file writes. The tools doc says acting tools "will come back behind a
  button a person presses" (`core/tasks/tools.py` header): planned.

## 6. Other genuine capabilities
- Plugins (`core/plugin_loader.py`, `plugins/_template.py`, `AGENTS.md`): drop-in single `.py` files with `PLUGIN` dict and `run()`;
  ON/OFF per plugin in the PLUGINS overlay. The repo ships only the template; Academy plugins (Face Lock, WhatsApp, etc.) are absent.
- Face Lock support layer: `core/inputlock.py`, `gui/lock_screen.py` (PIN, PBKDF2), face/hand ONNX models in `models/` (YuNet, SFace, MediaPipe).
- Actions (`actions/`): web_search, weather (MET Norway), flight_finder, file_controller, file_processor, send_message, reminder, routines,
  youtube_video, video_player, open_app, desktop, code_helper, dev_agent (build and edit projects, loopback static preview server `core/preview_server.py`),
  game_updater, system_monitor, background_monitor, proactive, screen_processor (screen and camera vision).
- Holo avatar: `core/avatar.py`, `core/face_model.obj`, viseme lip sync (`core/viseme.py`).
- Cloud / remote link (`core/cloud.py`, Telegram and WhatsApp bridging, large file), briefing (`core/briefing.py`).
- Secret store (`core/secretstore.py`), TLS (`core/tls.py`).

## 7. Desktop HUD look (for recreation)
Window title `THOZHA 3.0` (subtitle "THOZHA 3.0  ·  PERSONAL ASSISTANT"), min 820x580, default 980x700. Palette `gui/theme.py:C`
(a muted cool-slate theme, not the old teal):
- BG `#101216`, PANEL `#171a20`, PANEL2 `#1d2129`, BORDER `#292e37` / `#3a414d`, BAR_BG `#1b1f26`
- Primary accent PRI `#92aaff` (periwinkle), PRI_DIM `#6e83c2`, PRI_GHO `#252b3a`
- ACC `#d9a86c` / `#e6c57c` and AMB `#e8bd83` (amber, used while speaking or for warnings)
- GREEN `#73d4aa` (listening), RED `#e47e8c`, muted `#d77988`
- Text `#d7dbe4`, dim `#7c8492`, medium `#aab1bd`, white `#f2f3f6`
The accent is user-changeable; the neutrals re-hue with it. Amber/green/red stay fixed.
Layout: one painted scene (grid / hex / stars / plain background, guide circles, lines with pulses from every numbered panel
tab to the centre). Centrepiece is the "Arc Core" (alternatives: 3D Reactor, Face): bearing scale, turning segmented rings, CPU and memory
arcs, radar sweep, voice waveform line (green listening, amber speaking). Header "VOICE INTERFACE".
State words: INITIALISING, LISTENING (green), SPEAKING (amber), THINKING/PROCESSING (accent, rings spin faster), MUTED (muted red).
Panels (HoloPanel, numbered tabs, corner brackets, scanlines): BRIEFING, COMMAND, COMMUNICATIONS, NETWORK, STATUS, SYSTEMS
(ring gauges CPU, MEMORY, GPU, DISK; amber from 85 %), TASKS (rows), WINDOWS, QUIZ. Dock of round icon buttons at the bottom:
SETUP, CONTROLS, LOOK, PLUGINS, MEMORY, SCREEN. Right of dock: `F4 MUTE · F11 FULLSCREEN · ESC INTERRUPT`.
Pop-ups, one at a time, over the HUD; fonts via `gui/style.py` (`hud_font`, `mono_font`). LOOK options: centre, colour, background, motion
(full/calm/still), glow, glass, parallax, scanlines, boot build, panel visibility.
Ghost cursor: soft periwinkle halo, light ripple on click, dark pill label (24,27,35).

## 8. Android companion screens
NOT FOUND in this repo. There is no Android project, layout, or screenshot. The only phone UI is the web dashboard
`dashboard/static/app.html` (title "JARVIS Dashboard"): bg `#07090f`, accent indigo `#6366f1`, green `#22c55e`, text `#dde3ed`,
muted `#5e6a7e`. Header: logo "JARVIS" (letter-spaced, first letter accent), status pill (Connecting / on = green), badge "AES-GCM",
right-aligned `IP:PORT`. Body: chat feed. Footer: text input "Send a command to JARVIS...", attach, mic, WAKE, SEND buttons; toast pill
at top. Login page `dashboard/static/login.html`. The Android app lives in the separate Thozha repo (not inspected here). Anything a
website shows for an Android app would be invented unless taken from that repo (`openapi/thozha-v1.yaml` is referenced there).

## 9. Test inventory (tools/)
test_codex_cli_env, test_codex_workspace, test_companion_pairing, test_companion_tasks, test_dev_agent_build_safety,
test_gemini_provider_routing, test_live_session, test_live_watchdog, test_pointer_observer, test_preview_server, test_task_recovery,
test_window_control; plus `providers/_tests.py`. Not executed during this inventory.

## 10. Safe claims for a website
Safe: real-time Gemini Live voice; background tasks that keep running while you talk (2 at once, saved each round, resumable);
researcher and general agents; Codex CLI as optional text fallback and sandboxed project builder; confirm-before-shutdown with a banner
the model cannot press; window control by app name; HUD with Arc Core and a Look panel; 5 Live voices; plugins.
Do NOT claim: HeyClicky, Teach Mode, GPT-routed task execution as a default, automatic model routing by difficulty, specialist
planner/coder/verifier agents, Android app with QR pairing, working ghost-cursor control (pending acceptance), per-action approvals.
