#!/bin/sh
set -e
cd "$(dirname "$0")"
rm -rf dist; mkdir -p dist/icons
npx esbuild src/main.js --bundle --minify --format=esm --target=es2020 --outfile=dist/app.js
cp index.html manifest.webmanifest sw.js dist/
cp icons/*.png dist/icons/
V=$(sha256sum dist/app.js dist/index.html | sha256sum | cut -c1-10)
sed -i "s/__VERSION__/$V/" dist/sw.js
# docs/ contient aussi les autres applis (docs/cycle/, ...) : ne remplacer que les fichiers de celle-ci
mkdir -p docs && cp -r dist/. docs/ && touch docs/.nojekyll
