# Sculta (offline hard-surface authoring)

- Package: `sculta-3d@0.4.6` (npm, license GPL-3.0-or-later, repo wrong-nebula/sculta).
  Integrity: `sha512-RX7CRVzm3YJAaUkHTI7aRFLA+DwK/mBAJDiuO6fm9vUTT/U7Yosb4D7TSc0BLl2ytF/lDrQ+Mni5nTBeM0BETw==`
- Used offline only. It is NOT a browser runtime dependency. Exported GLBs are our own output.
- Install: `npm i -D sculta-3d@0.4.6`. MCP: `npx -y -p sculta-3d@0.4.6 sculta-mcp`.
- Build: `npx sculta eval --dialect compact --scene --out mic.glb --render mic.png --view iso --size 512 mic.sculta`
- Verified: `mic.sculta` produced a 3-part watertight model, a PNG preview and a GLB (50 KB).
- Note: bevel segments above 1 only work on prism/rim edges; widths are clamped to the edge size.
- Note: the `--dialect compact` flag is required. The default dialect rejects the `new` keyword.

## Asset APIs checked (2026-12-12)
- Poly Haven API (`api.polyhaven.com/assets?t=models`): responds; models are CC0.
- ambientCG API v2: responds; the `MetalPlates` query returned 0 hits. Other queries are untested. Assets are CC0.
- Sketchfab downloads need an API token. None has been used yet.
