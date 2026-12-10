# Thozha — The Awakening

A standalone nine-chapter WebGL exhibition about Thozha, a personal desktop assistant. The public site does not contact any assistant runtime, model provider, local desktop, or private store. The Action and Teaching interactions are browser simulations.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 4173
```

Open <http://127.0.0.1:4173>. Node 22.12+ (tested with 26.7) and npm are required.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4174
BASE_URL=http://127.0.0.1:4174 npm test
BASE_URL=http://127.0.0.1:4174 node tests/independent.mjs
BASE_URL=http://127.0.0.1:4174 node tools/scan-preview.mjs
```

Tests default to a local Chrome installation. `CHROME_CHANNEL` can select the channel for the main suite. The scripts create ignored `artifacts/`; see `docs/` for reproducibility and reported results. `?graphics=off` selects still mode; `?quality=low` or `?quality=high` fixes a quality tier; `?profile` exposes a rolling `window.thozhaProfile` without overlaying the story.

- [Architecture and timeline](docs/architecture.md)
- [Research and review ledger](docs/research.md)
- [Assets, modeling and licensing](docs/assets.md)
- [Performance and acceptance](docs/performance.md)
