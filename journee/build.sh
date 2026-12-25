#!/bin/sh
# Construit Ma journée dans docs/journee/, sans toucher aux autres applis.
set -e
cd "$(dirname "$0")/.."
D=docs/journee
rm -rf "$D"; mkdir -p "$D/icons"
npx esbuild journee/src/main.js --bundle --minify --format=esm --target=es2020 --outfile="$D/app.js"
npx esbuild journee/src/style.css --bundle --minify --loader:.woff2=dataurl --outfile="$D/style.css"
cp journee/index.html journee/manifest.webmanifest journee/sw.js "$D/"
cp journee/icons/*.png "$D/icons/"
V=$(cat "$D/app.js" "$D/style.css" "$D/index.html" | sha256sum | cut -c1-10)
sed -i "s/__VERSION__/$V/" "$D/sw.js"
