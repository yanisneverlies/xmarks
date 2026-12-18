#!/usr/bin/env bash
# Builds the store packages from only the files the extension needs.
#   dist/xmarks-<version>.zip   upload to Chrome (before Verified CRX opt-in), Edge, Firefox
#   dist/xmarks-<version>.crx   signed upload for Chrome after Verified CRX opt-in
#                                (built only when XMARKS_KEY points at your private key)
# Usage: bash scripts/package.sh
#        XMARKS_KEY=~/keys/xmarks-privatekey.pem bash scripts/package.sh
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(python3 -c "import json;print(json.load(open('manifest.json'))['version'])")
files=(manifest.json library.html library.css library.js src icons)

mkdir -p dist
rm -rf dist/xmarks "dist/xmarks-$version.zip" "dist/xmarks-$version.crx"
mkdir dist/xmarks
cp -R "${files[@]}" dist/xmarks/
find dist/xmarks -name .DS_Store -delete

(cd dist/xmarks && zip -qr "../xmarks-$version.zip" .)
echo "dist/xmarks-$version.zip"

if [[ -n "${XMARKS_KEY:-}" ]]; then
  chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
  "$chrome" --pack-extension="$PWD/dist/xmarks" --pack-extension-key="$XMARKS_KEY" >/dev/null 2>&1 || true
  if [[ -f dist/xmarks.crx ]]; then
    mv dist/xmarks.crx "dist/xmarks-$version.crx"
    echo "dist/xmarks-$version.crx (signed)"
  else
    echo "CRX signing failed. Quit Chrome fully and retry, or set CHROME=/path/to/chrome." >&2
    exit 1
  fi
fi
rm -rf dist/xmarks
