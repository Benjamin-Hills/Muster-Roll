// Rebuilds the loadout engine from the installed package and injects it into the page.
// usage: node build-engine.mjs <page.html>
import { build } from "esbuild";
import fs from "node:fs";
const page = process.argv[2] ?? "muster-roll.html";
const entry = 'import { unitLoadout } from "./node_modules/@alpaca-software/40kdc-data/dist/data/unit-loadout.js";\nglobalThis.MusterLoadout = { unitLoadout };\n';
fs.writeFileSync("ul-entry.js", entry);
const r = await build({ entryPoints: ["ul-entry.js"], bundle: true, minify: true, format: "iife", write: false, logLevel: "error" });
const code = r.outputFiles[0].text.trim();
if (code.includes("</script")) throw new Error("engine bundle contains </script>; cannot inline");
const html = fs.readFileSync(page, "utf8");
const re = /(<script id="muster-engine">\n)([\s\S]*?)(\n<\/script>)/;
const m = html.match(re);
if (!m) throw new Error('page has no <script id="muster-engine"> block');
if (m[2].trim() === code) { console.log("engine: unchanged"); process.exit(0); }
fs.writeFileSync(page, html.replace(re, (_, a, _b, c) => a + code + c));
console.log("engine: UPDATED (" + (code.length / 1024).toFixed(1) + " KB)");
