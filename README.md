# THOZHA — Beyond the Screen

Nine-act interactive film (Three.js + TypeScript). Status and evidence: `docs/PRODUCTION_LEDGER.md`.

**Inside the Intelligence** is a separate interactive film at `/intelligence.html`. Choose a browser-only mission, explore the agents, approve a fictional action, and verify and download its output. With preview running on port 4200, open <http://127.0.0.1:4200/intelligence.html>. Run `node tests/intelligence.mjs` for its Chrome acceptance. See [the capability review](docs/intelligence-capabilities.md).

**The Listening Chamber** is a separate four-beat optical sequence at `/optics.html` (not a replacement for the main film). Build and preview, then open <http://127.0.0.1:4200/optics.html> if the preview is running on port 4200. Reproduction, evidence and rendering limitations are in [the optical production notes](docs/optics-production.md).

```
npm ci
npm run build
npx vite preview --host 127.0.0.1 --port 4197
npm test            # build + Chrome acceptance (tests/beyond.mjs)
```

---
# THOZHA — The Hall / V4

A scroll-directed short film about asking a personal assistant to build a photography portfolio. Follow the request from the first greeting through delegation, concurrent conversation, a failed mobile check, a fix, and the handoff. This site uses a deterministic, fictional browser task; it does not connect to Thozha, a provider, a microphone, or your desktop.

```sh
cd /Users/vijay-25589/Documents/Thozha_Website
npm ci
npm run dev -- --host 127.0.0.1 --port 4193
```

Open <http://127.0.0.1:4193>. For the production preview and Chrome acceptance:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4195
# In another terminal:
THOZHA_URL=http://127.0.0.1:4195 npm test
npm run record
```

Use Node 22.15+ and installed Google Chrome; recording also requires FFmpeg. Play, pause, replay, or scroll. Sound is opt-in. The Index contains all chapters, volume, still mode and the transcript. `?graphics=off` forces still mode; `?quality=low|high` fixes the particle budget and `?profile` enables renderer telemetry. Preview the deliverable directly at `/portfolio/index.html` or download the self-contained `field-notes.zip` at handoff.

- [V3 production, public source review, licenses and evidence](docs/v3-production.md)
- [V3 Chrome acceptance and performance](docs/v3-performance.md)
- [V2 environment, character and renderer](docs/v2-production.md)
- [Inherited asset and license ledger](docs/v2-assets.md)

The `v2-chamber-one` tag and `artifacts/thozha-v2-recovery.bundle` preserve V2 at `c21fea7`. `backup/v1-659b682` and the sibling `Thozha_Website-v1.bundle` still preserve V1. Existing acceptance captures and recordings remain in `artifacts/`. No files in the assistant application were changed.

## V4 — The Hall
Monochrome obsidian nave of instanced titanium fins, a single horizon slit, polished floor with cursor ripples and cursor-parted dust. Skinned occlusion shell under the particle figure; dark irises instead of glowing eyes. Headlines removed: dialogue subtitles carry the story, with world-anchored labels and per-scene layouts (code wall, over-the-shoulder desktop, phones, hand-launched reveal). Sculta `aperture/loom/iris` GLBs form the two minds and agent satellites.
- Acceptance: `npm test` (tests/v4.mjs) — screenshots in `artifacts/v4/acceptance/`
- Film: `npm run record` → `artifacts/v4/film/the-hall.mp4`
- Per-scene stills: `node tools/shots-v4.mjs <url> <dir>`
- V3 recoverable at tag `v3-one-request`.

### Experimental cinematic cut

Open `/cinema.html` on the preview server and choose **Watch the short cut** for the request-to-workspace run. **Send request** starts manual navigation; the full demonstration still supports local approval, verification and downloadable artifacts. Earlier routes are unchanged. See [production notes and evidence](docs/definitive-cinema-production.md).
