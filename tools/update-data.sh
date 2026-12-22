#!/usr/bin/env bash
# Rebuilds www/data.json, www/loadouts.json and www/data-version.json from the 40kdc-data npm package.
# usage: tools/update-data.sh [package-version|latest]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; V="${1:-latest}"
W="$ROOT/tools/work"; rm -rf "$W"; mkdir -p "$W"; cd "$W"
cp "$ROOT"/www/index.html "$ROOT"/www/data.json "$ROOT"/www/loadouts.json .
cp "$ROOT"/tools/*.mjs "$ROOT"/tools/*.js .
npm init -y >/dev/null
npm install --silent --no-audit --no-fund "@alpaca-software/40kdc-data@$V" esbuild
cp data.json prev-data.json
node export-data.mjs | head -1
node export-missions.mjs
node export-loadouts.mjs
node export-crunch.mjs
node build-engine.mjs index.html
node build-crunch.mjs index.html
node verify.mjs index.html
node smoke-page.js index.html
# keep the old build stamp when the content did not change, so the app and the daily job see "no update"
node -e '
const fs=require("fs");const n=JSON.parse(fs.readFileSync("data.json","utf8")),p=JSON.parse(fs.readFileSync("prev-data.json","utf8"));
const b=n.meta.built;n.meta.built=p.meta.built;
if(JSON.stringify(n)===JSON.stringify(p)){fs.copyFileSync("prev-data.json","data.json");console.log("data unchanged")}
else{n.meta.built=b;fs.writeFileSync("data.json",JSON.stringify(n));console.log("data changed")}'
cp index.html data.json loadouts.json crunch.json missions.json "$ROOT/www/"
node -e '
const fs=require("fs");const m=JSON.parse(fs.readFileSync("data.json","utf8")).meta;
fs.writeFileSync(process.argv[1],JSON.stringify({pkg:m.pkg,edition:m.edition,dataslate:m.dataslate,built:m.built}))' "$ROOT/www/data-version.json"
echo "DATA UPDATED: $(cat "$ROOT/www/data-version.json")"
