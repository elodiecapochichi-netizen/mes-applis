#!/bin/sh
# Prépare un site d'essai branché sur les émulateurs Firebase, puis lance essai.mjs.
set -e
S=$(mktemp -d)
cp -r journee cycle src package.json "$S/"; ln -s "$PWD/node_modules" "$S/node_modules"
echo "export const firebaseConfig={apiKey:'demo',projectId:'demo-applis',authDomain:'localhost'};" > "$S/src/config.js"
(cd "$S" && ./journee/build.sh && ./cycle/build.sh) > /dev/null 2>&1
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
npx firebase emulators:exec --project demo-applis --only auth,firestore "node android/test/essai.mjs $S/docs"
