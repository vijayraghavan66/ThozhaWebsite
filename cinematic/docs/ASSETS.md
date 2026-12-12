# Asset manifest and licensing

## Already in the repo (no login needed)
| File | Source | Licence |
|---|---|---|
| public/hdri/studio_small_09.hdr (1k) | Poly Haven | CC0 |
| public/hdri/photo_studio_loft_hall.hdr (1k) | Poly Haven | CC0 |

## Chapter 4 refined mesh

`public/models/brain-refined.glb` derives from Versal’s “Human Brain” (CC BY 4.0, linked below). Blender 5.3.1 welded the optimized scan, recalculated normals and applied a boundary-pinned corrective smoothing modifier. The optimized input imports as one mesh object; the source inventory below describes the acquired scan before optimization. No UVs or materials are exported because Chapter 4 supplies its own shader. Reproduction and editable `.blend` export are documented in `blender/refine_brain.py`.

SHA-256: `e9d20fcd63728fc1d7d3c05383e1587cb017f070daa57dfe6b740a29206deac7`.

## Needs the owner's Sketchfab login (downloads are token-gated; not bypassed)
Open each link signed in, click Download 3D model, choose **glTF (.glb/zip)**, save into `assets_incoming/<name>/`. All are CC Attribution unless noted: attribution is required and recorded here after download. Models that show Apple logos/branding get re-skinned as Thozha hardware before use.

| Role | Model | Faces | Link |
|---|---|---|---|
| Laptop (animated hinge) | Macbook Pro 13 inch 2020 | 77k | https://sketchfab.com/models/efab224280fd4c3993c808107f7c0b38 |
| Laptop (alt) | MacBook Pro M3 16 inch 2024 | 113k | https://sketchfab.com/models/8e34fc2b303144f78490007d91ff57c4 |
| Brain | Human Brain (BY) | 37k | https://sketchfab.com/models/49bcdf19c1904c76a456b31838b0d7ac |
| Brain (CC0, heavy, will be decimated) | Model of a human brain | 744k | https://sketchfab.com/models/fc7ae7b989f94c80a50152e71f44e47c |
| Neurons | 3D Neuron network (from human stem cells) | 1.6M | https://sketchfab.com/models/8907dfdb5e644e9886f8309ee745a96f |
| Phone | Android Phone - Xiaomi Redmi 9 (has animation) | 4.9k | https://sketchfab.com/models/d7252504503247888784eed1af7f61b0 |
| Phone (alt) | Samsung Galaxy Z Flip 3 | 20k | https://sketchfab.com/models/112947cbab7a4f708d0d01adb7d3fa3d |
| Female presenter | Carla Rigged 001 | 20k | https://sketchfab.com/models/acf520f450d14dd799f98a6fede3edf5 |
| Male presenter | Eric Rigged 001 | 20k | https://sketchfab.com/models/a46bc9f67aaa415bb4f3241eef900e7f |
| Male (alt, 2 animations) | Man | 51k | https://sketchfab.com/models/568a4d4d287449c49ac85800d2e239de |
| Environment | Sci Fi Hallway FREE (will be decimated) | 687k | https://sketchfab.com/models/44fd25310d2240908027390a078368e1 |

Facial blendshapes (lip-sync) on the presenter models are **unverified** until the files are inspected.

## Acquired and validated 2026-12-12 (files in assets_incoming/, not committed: 207 MB; re-fetch via the links above)
All GLB headers valid, declared length = file length. Licences read from each file's embedded asset metadata. All CC-BY 4.0: attribution required, redistribution and modification allowed.

| File | Author | Tris | Materials/Textures | Rig/anim | Notes |
|---|---|---|---|---|---|
| laptop_macbook13.glb | timblewee | 77k | 12 mats, 2 tex | 1 animation (3 channels, presumed lid; verify) | Apple look: re-skin/unbrand before use |
| brain.glb | Versal | 37k | 3 mats, 0 tex | none | 16 meshes; needs anatomical lighting/material work |
| phone_redmi9.glb | Miguel Adao (theauditor) | 4.9k | 4 mats, 12 tex | "Boxing" anim (unrelated to hinge) | Xiaomi branding on model |
| female_carla.glb | Renderpeople | 20k | 1 mat, 2 tex (64 MB) | skinned, **no morph targets**, no anim | no lip-sync possible without separate face rig |
| male_eric.glb | Renderpeople | 20.5k | 1 mat, 2 tex (37 MB) | skinned, **no morph targets**, no anim | same |
| hall_scifi.glb | Seesha | 687k | 11 mats, 6 tex | none | needs decimation/instancing before web delivery |
| facecap.glb | three.js examples (Face Cap) | n/a | n/a | 52 ARKit morph targets | **licence unverified: dev reference only, do not redistribute until confirmed** |

Attribution lines (for the site credits page):
- "Human Brain" by Versal, CC BY 4.0, sketchfab.com/3d-models/human-brain-49bcdf19c1904c76a456b31838b0d7ac
- "Macbook Pro 13 inch 2020" by timblewee, CC BY 4.0, sketchfab.com/3d-models/macbook-pro-13-inch-2020-efab224280fd4c3993c808107f7c0b38
- "Android Phone - Xiaomi Redmi 9" by Miguel Adao, CC BY 4.0, sketchfab.com/3d-models/android-phone-xiaomi-redmi-9-d7252504503247888784eed1af7f61b0
- "Carla Rigged 001" and "Eric Rigged 001" by Renderpeople, CC BY 4.0
- "Sci Fi Hallway FREE" by Seesha, CC BY 4.0, sketchfab.com/3d-models/sci-fi-hallway-free-44fd25310d2240908027390a078368e1
- HDRIs: Poly Haven, CC0

## Lab dressing props (Poly Haven, CC0 1.0)
industrial_microscope, circuit_board, desk_lamp_arm_01, drawer_cabinet, steel_frame_shelves_02, metal_tool_chest, retro_multimeter, tool_cart, modular_industrial_pipes_01, mounted_fluorescent_lights, power_box_01, modular_airduct_rectangular_01, security_camera_01, chemistry_set, portable_welding_cart, drill_press_01, bench_vice_01, industrial_storage_cart, modular_electric_cables, utility_box_02 - https://polyhaven.com/models. Fetched by scripts/fetch-polyhaven.mjs (md5-verified), optimised with gltf-transform (meshopt, WebP 1k) to public/models/props/.

