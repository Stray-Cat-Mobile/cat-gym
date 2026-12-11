#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
IOS_WEB_DIR="$ROOT_DIR/ios/web"
ICON_SRC="$ROOT_DIR/src/assets/images/mochi_coach_1796808168332.jpg"
ICON_DST="$ROOT_DIR/ios/SakuraGym/Assets.xcassets/AppIcon.appiconset/AppIcon.png"

if [ ! -f "$DIST_DIR/index.html" ]; then
  echo "Error: $DIST_DIR/index.html not found. Run 'bun run build' first." >&2
  exit 1
fi

rm -rf "$IOS_WEB_DIR"
cp -R "$DIST_DIR" "$IOS_WEB_DIR"

if [ ! -f "$ICON_SRC" ]; then
  echo "Error: App icon source $ICON_SRC not found." >&2
  exit 1
fi

mkdir -p "$(dirname "$ICON_DST")"
sips -s format png -z 1024 1024 "$ICON_SRC" --out "$ICON_DST" >/dev/null

echo "Prepared iOS web bundle and 1024x1024 AppIcon.png."
