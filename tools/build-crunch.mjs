// Bundles the package's damage engine (cruncher) for the page. usage: node build-crunch.mjs <page.html>
import { build } from "esbuild";
import fs from "node:fs";
const page = process.argv[2] ?? "index.html";
const P = "./node_modules/@alpaca-software/40kdc-data/dist/";
const entry = `import { crunch, buffsFromKeyword } from "${P}cruncher/index.js";
function mkDataset(kws){const by=new Map(kws.map(k=>[k.id,k]));
  return{weaponKeywords:{get(id){const raw=by.get(id);return raw&&{raw,id:raw.id,name:raw.name,getBuffs(parameters,weaponId,context){return buffsFromKeyword({keywordId:raw.id,weaponId,effect:raw.effect,...(parameters!==undefined?{parameters}:{}),context})}}}}}}
globalThis.MusterCrunch={crunch,mkDataset};\n`;
fs.writeFileSync("cr-entry.js", entry);
const stub = { name: "stub-dataset", setup(b) { b.onResolve({ filter: /data\/dataset\.js$/ }, () => ({ path: "dataset-stub", namespace: "stub" })); b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export class Dataset{static embedded(){throw new Error('no embedded dataset')}}", loader: "js" })); } };
const r = await build({ entryPoints: ["cr-entry.js"], bundle: true, minify: true, format: "iife", write: false, logLevel: "error", plugins: [stub] });
const code = r.outputFiles[0].text.trim();
if (code.includes("</script")) throw new Error("bundle contains </script>");
const html = fs.readFileSync(page, "utf8");
const re = /(<script id="muster-crunch">\n)([\s\S]*?)(\n<\/script>)/;
if (!re.test(html)) { fs.writeFileSync("crunch-bundle.js", code); console.log("no block in page; wrote crunch-bundle.js", (code.length/1024).toFixed(1), "KB"); process.exit(0); }
fs.writeFileSync(page, html.replace(re, (_, a, _b, c) => a + code + c)); console.log("crunch engine:", (code.length / 1024).toFixed(1), "KB");
