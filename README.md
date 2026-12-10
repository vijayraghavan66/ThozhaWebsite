# THOZHA — One Request / V3

A scroll-directed short film about asking a personal assistant to build a photography portfolio. Follow the request from the first greeting through delegation, concurrent conversation, a failed mobile check, a fix, and the handoff. This site uses a deterministic, fictional browser task; it does not connect to Thozha, a provider, a microphone, or your desktop.

```sh
cd /Users/vijay-25589/Documents/Thozha_Website
npm ci
npm run dev -- --host 127.0.0.1 --port 4193
```

Open <http://127.0.0.1:4193>. For the production preview and Chrome acceptance:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4194
# In another terminal:
THOZHA_URL=http://127.0.0.1:4194 npm test
npm run record
```

Use Node 22.15+ and installed Google Chrome; recording also requires FFmpeg. Play, pause, replay, or scroll. Sound is opt-in. The Index contains all chapters, volume, still mode and the transcript. `?graphics=off` forces still mode; `?quality=low|high` fixes the particle budget and `?profile` enables renderer telemetry. Preview the deliverable directly at `/portfolio/index.html` or download the self-contained `field-notes.zip` at handoff.

- [V3 production, public source review, licenses and evidence](docs/v3-production.md)
- [V3 Chrome acceptance and performance](docs/v3-performance.md)
- [V2 environment, character and renderer](docs/v2-production.md)
- [Inherited asset and license ledger](docs/v2-assets.md)

The `v2-chamber-one` tag and `artifacts/thozha-v2-recovery.bundle` preserve V2 at `c21fea7`. `backup/v1-659b682` and the sibling `Thozha_Website-v1.bundle` still preserve V1. Existing acceptance captures and recordings remain in `artifacts/`. No files in the assistant application were changed.
