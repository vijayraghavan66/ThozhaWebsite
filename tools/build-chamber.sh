#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p artifacts/v2/modeling
for part in iris loom; do
  if [[ -n "${SCULTA_BIN:-}" ]]; then
    "$SCULTA_BIN" eval --strict --out "public/models/$part.glb" --render "artifacts/v2/modeling/$part.png" "tools/source/$part.sculta"
  else
    npx --yes --package sculta-3d@0.4.6 sculta eval --strict --out "public/models/$part.glb" --render "artifacts/v2/modeling/$part.png" < "tools/source/$part.sculta"
  fi
done
