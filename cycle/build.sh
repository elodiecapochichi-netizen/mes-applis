#!/bin/sh
# Construit l'appli dans docs/cycle/ (servi par GitHub Pages) sans toucher aux autres applis.
# ./build.sh apercu : page unique avec données d'exemple, dans cycle/dist/apercu.html
set -e
cd "$(dirname "$0")"
ESB=../node_modules/.bin/esbuild
if [ "$1" = apercu ]; then
  node apercu.mjs
  exit
fi
OUT=../docs/cycle
rm -rf "$OUT"; mkdir -p "$OUT"
$ESB src/main.js --bundle --minify --format=esm --target=es2020 --outfile="$OUT/app.js"
cp -r index.html style.css manifest.webmanifest sw.js icons fonts "$OUT/"
V=$(cat "$OUT/app.js" "$OUT/index.html" "$OUT/style.css" sw.js | sha256sum | cut -c1-10)
sed -i "s/__VERSION__/$V/" "$OUT/sw.js"
