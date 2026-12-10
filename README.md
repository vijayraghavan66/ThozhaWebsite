# THOZHA — The Awakening / V2

A scroll-directed interactive film in a slate-and-amber soundstage. It is a separate public-facing creative project, not a frontend to the private assistant. Action and Teaching are browser-only demonstrations.

```sh
cd /Users/vijay-25589/Documents/Thozha_Website
npm ci
npm run dev -- --host 127.0.0.1 --port 4183
```

Open <http://127.0.0.1:4183>. For the production preview:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4184
# In another terminal, in the same project:
npm test
node tools/record-v2.mjs
```

Node 22.12+ and Chrome are required for the above workflow. Play or scroll; the Index includes chapter links, volume and still mode. Sound is off by default. `?graphics=off` selects the poster fallback; `?quality=low|high` fixes the particle budget; `?profile` enables renderer telemetry.

- [V2 treatment, shots and renderer](docs/v2-production.md)
- [Asset and license ledger](docs/v2-assets.md)
- [Reference research and independent review](docs/v2-review.md)
- [Browser acceptance and performance](docs/v2-performance.md)

The original checkout is untouched. `backup/v1-659b682` and the verified sibling `Thozha_Website-v1.bundle` preserve Git history. The migrated `artifacts/` tree also retains V1’s ignored screenshots and recordings; V2 uses `artifacts/v2/` and `artifacts/v2-acceptance/`. Root documents not prefixed `v2-` are historical V1 evidence.
