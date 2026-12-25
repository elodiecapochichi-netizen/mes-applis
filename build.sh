#!/bin/sh
# Construit docs/ (GitHub Pages) et dist/budget-claude.html (version claude.ai de l'appli budget)
set -e
cd "$(dirname "$0")"
rm -rf dist; mkdir -p dist/site/icons dist/site/budget/icons
ES="npx esbuild --bundle --format=esm --target=es2020"
$ES src/main.js --minify --outfile=dist/site/app.js
$ES budget/main.js --minify --alias:#store=./budget/store-firebase.js --outfile=dist/site/budget/app.js
$ES budget/main.js --charset=utf8 --alias:#store=./budget/store-claude.js --outfile=dist/budget-claude.js
cp index.html manifest.webmanifest sw.js dist/site/; cp icons/*.png dist/site/icons/
cp budget/manifest.webmanifest budget/sw.js dist/site/budget/; cp budget/icons/*.png dist/site/budget/icons/
node -e '
const fs=require("fs"),h=fs.readFileSync("budget/index.html","utf8"),js=fs.readFileSync("dist/budget-claude.js","utf8");
fs.writeFileSync("dist/site/budget/index.html",h.replace("<!--PWA-->",()=>`<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icons/icon-192.png">\n<link rel="apple-touch-icon" href="icons/icon-192.png">`));
fs.writeFileSync("dist/budget-claude.html",h.replace("<!--PWA-->\n","").replace(`<script type="module" src="app.js"></script>`,()=>`<script type="module">\n${js}</script>`));'
for d in dist/site dist/site/budget; do V=$(cat $d/app.js $d/index.html | sha256sum | cut -c1-10); sed -i "s/__VERSION__/$V/" $d/sw.js; done
# docs/ contient aussi les autres applis (docs/cycle/, ...) : ne remplacer que les fichiers de celles-ci
mkdir -p docs; cp -r dist/site/. docs/; touch docs/.nojekyll
