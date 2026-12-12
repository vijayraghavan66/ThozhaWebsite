#!/usr/bin/env bash
# Reproducible asset prep. Inputs: assets_incoming/*.glb (download from the links in docs/ASSETS.md while signed in to Sketchfab).
# Outputs: public/models/*.glb (meshopt + webp textures) and docs/CHECKSUMS.txt
set -e
cd "$(dirname "$0")/.."
G="npx -y @gltf-transform/cli@latest"
opt(){ in=$1; out=$2; shift 2; $G optimize "assets_incoming/$in" "public/models/$out" --compress meshopt --texture-compress webp "$@"; }
opt laptop_macbook13.glb laptop.glb --texture-size 2048 --simplify false
opt brain.glb brain.glb --texture-size 1024
opt phone_redmi9.glb phone.glb --texture-size 2048 --simplify false
opt hall_scifi.glb hall.glb --texture-size 2048 --simplify-ratio 0.25 --simplify-error 0.002
opt female_carla.glb presenter_f.glb --texture-size 2048 --simplify false
opt male_eric.glb presenter_m.glb --texture-size 2048 --simplify false
( cd assets_incoming && sha256sum *.glb ) > docs/CHECKSUMS.txt
( cd public/models && sha256sum *.glb ) >> docs/CHECKSUMS.txt
ls -la public/models
