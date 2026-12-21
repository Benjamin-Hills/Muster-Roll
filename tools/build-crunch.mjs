// Bundles the package's damage engine (cruncher) for the page. usage: node build-crunch.mjs <page.html>
import { build } from "esbuild";
import fs from "node:fs";
const page = process.argv[2] ?? "index.html";
const P = "./node_modules/@alpaca-software/40kdc-data/dist/";
const entry = `import { crunch } from "${P}cruncher/index.js";
import { Dataset } from "${P}data/dataset.js";
globalThis.MusterCrunch={crunch,createDataset(raw){return new Dataset(raw)}};
`;
fs.writeFileSync("cr-entry.js", entry);
const stub = { name: "stub-embedded-data", setup(b) {
  b.onResolve({ filter: /data\\/bundle\\.generated\\.js$/ }, () => ({ path: "embedded-data-stub", namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const RAW_DATA = {};", loader: "js" }));
} };
const r = await build({ entryPoints: ["cr-entry.js"], bundle: true, minify: true, format: "iife", write: false, logLevel: "error", plugins: [stub] });
const code = r.outputFiles[0].text.trim();
if (code.includes("</script")) throw new Error("bundle contains </script>");
const html = fs.readFileSync(page, "utf8");
const re = /(<script id="muster-crunch">\n)([\s\S]*?)(\n<\/script>)/;
if (!re.test(html)) { fs.writeFileSync("crunch-bundle.js", code); console.log("no block in page; wrote crunch-bundle.js", (code.length/1024).toFixed(1), "KB"); process.exit(0); }
fs.writeFileSync(page, html.replace(re, (_, a, _b, c) => a + code + c)); console.log("crunch engine:", (code.length / 1024).toFixed(1), "KB");
