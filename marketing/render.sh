#!/usr/bin/env bash
# Render each 1280x800 slide HTML to an exact-size PNG using headless Chrome.
set -euo pipefail

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
DIR="$(cd "$(dirname "$0")" && pwd)"
SLIDES="$DIR/slides"
OUT="$DIR/out"
mkdir -p "$OUT"

# Isolated, throwaway profile so we never attach to the user's running Chrome.
PROFILE="$(mktemp -d)"
trap 'rm -rf "$PROFILE"' EXIT

shopt -s nullglob
for html in "$SLIDES"/*.html; do
  name="$(basename "${html%.html}")"
  png="$OUT/$name.png"
  "$CHROME" \
    --headless=new \
    --user-data-dir="$PROFILE" \
    --no-first-run \
    --no-default-browser-check \
    --disable-extensions \
    --disable-gpu \
    --hide-scrollbars \
    --force-device-scale-factor=1 \
    --default-background-color=FFFFFFFF \
    --window-size=1280,800 \
    --screenshot="$png" \
    "file://$html" >/dev/null 2>&1 || true
  if [[ -f "$png" ]]; then
    dims="$(sips -g pixelWidth -g pixelHeight "$png" | awk '/pixel/{print $2}' | paste -sd'x' -)"
    echo "$name.png -> $dims"
  else
    echo "$name.png -> FAILED"
  fi
done
