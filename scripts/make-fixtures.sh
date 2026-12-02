#!/usr/bin/env sh
# Regenerates tests/fixtures/*.svg from the Python prototype, the ground truth for
# build step 1. Uses Docker because Python is not installed on every machine.
# Run from the repo root: sh scripts/make-fixtures.sh
set -e
ROOT="$(pwd -W 2>/dev/null || pwd)"
MSYS_NO_PATHCONV=1 docker run --rm -e PYTHONDONTWRITEBYTECODE=1 \
  -v "$ROOT/reference:/ref:ro" -v "$ROOT/tests/fixtures:/out" -w /ref python:3.12-slim sh -c '
python birdhouse.py --out /out/default.svg
python birdhouse.py --width 120 --out /out/width120.svg
python birdhouse.py --width 200 --out /out/width200.svg
python birdhouse.py --thickness 3 --out /out/thick3.svg
python birdhouse.py --thickness 6 --out /out/thick6.svg
python birdhouse.py --pitch 30 --out /out/pitch30.svg
python birdhouse.py --pitch 45 --out /out/pitch45.svg
'
