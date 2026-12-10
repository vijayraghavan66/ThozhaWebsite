# Thozha

A single-page introduction to Thozha, a personal AI assistant. The site pairs
editorial design with a Blender-authored, drag-responsive 3D hero sculpture and
a scroll-linked three-stage workflow scene. The product interface is explicitly
presented as an illustration, and feature descriptions distinguish documented
implementation from pending acceptance.

## Run locally

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. For a production build and browser
acceptance:

```sh
npm test
npm run preview
```

The acceptance test expects Google Chrome to be installed. To rebuild the
editable Blender scene and its browser-ready GLB, run `npm run model` with
Blender installed.

Feature evidence and wording are documented in
[`docs/PRODUCT-CAPABILITIES.md`](docs/PRODUCT-CAPABILITIES.md). The prior site
checkpoint is preserved at Git tag `website-pre-reboot-257a461`.
