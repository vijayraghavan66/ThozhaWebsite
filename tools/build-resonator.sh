#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p artifacts
if [[ -n "${SCULTA_BIN:-}" ]]; then
  "$SCULTA_BIN" eval --strict --out public/models/resonator.glb --render artifacts/resonator.png tools/source/resonator.sculta
else
  npx --yes --package sculta-3d@0.4.6 sculta eval --strict --out public/models/resonator.glb --render artifacts/resonator.png < tools/source/resonator.sculta
fi
node tools/inspect-glb.mjs
