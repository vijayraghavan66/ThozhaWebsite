# Thozha — premium static website

Astro + TypeScript + Tailwind CSS 4 + GSAP + Lenis. No 3D, no backend.

```bash
npm ci
npm run dev       # http://localhost:4321/ThozhaWebsite/
npm run build     # astro check + static build to dist/
npm run verify    # checks base-relative paths for GitHub Pages
npm run preview
```

- Base path `/ThozhaWebsite` is set in `astro.config.mjs`.
- `.github/workflows/deploy.yml` is **manual (workflow_dispatch) only**. Enable Pages
  (Settings → Pages → Source: GitHub Actions) and run it once approved.
- Every product demo is a browser-local simulation that is clearly labelled. Claims are
  taken from the markthozha `docs/THOZHA_3_FEATURE_MATRIX.md` and README.
