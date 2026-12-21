// Drives the page's own code with a stubbed DOM: every faction, a few units, every detachment. Fails on any exception.
const fs = require("fs");
const page = process.argv[2] || "muster-roll.html";
const html = fs.readFileSync(page, "utf8");
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const D = JSON.parse(fs.readFileSync("data.json")), LOJ = JSON.parse(fs.readFileSync("loadouts.json"));
const els = {};
const mk = id => ({ id, innerHTML: "", style: {}, dataset: {}, children: [], firstChild: { style: {} }, l: {}, addEventListener(e, f) { this.l[e] = f; }, setAttribute() {}, value: "", hidden: true, scrollTop: 0 });
global.window = globalThis;
global.window.addEventListener = () => {};
global.location = { protocol: 'https:', origin: 'https://example.test', pathname: '/', search: '', hash: '', reload() {} };
global.document = { getElementById: id => els[id] || (els[id] = mk(id)), addEventListener() {} };
global.localStorage = { getItem: () => null, setItem() {} };
global.fetch = u => Promise.resolve({ ok: true, json: () => Promise.resolve(u === "data.json" ? D : LOJ) });
scripts.forEach(s => (0, eval)(s));

function runSmoke() {
  let n = 0;
  try {
    for (const f of Object.keys(D.fam)) {
      global.MusterTest.create("smoke", f);
      D.dets.filter(d => d.f === f).forEach(d => els.dets.l.change({ target: { dataset: { det: d.id } } }));
      D.fam[f].units.slice(0, 4).forEach(k => { add(k); n++; });
      D.fam[f].allies.forEach(a => { els.src.value = a.id; els.src.l.change.call(els.src); });
      document.getElementById("exp").hidden = true; els.expBtn.l.click();
      if (!/\n/.test(els.expTxt.value)) throw new Error("empty export for " + f);
      els.clrBtn.l.click();
    }
  } catch (e) { console.log("SMOKE FAILED:", e.stack.split("\n").slice(0, 4).join(" | ")); process.exit(1); }
  console.log(`SMOKE OK: ${Object.keys(D.fam).length} factions, ${n} units added`);
  process.exit(0);
}
const add = k => els.pkBody.l.click({ target: { closest: s => s === "[data-add]" ? { dataset: { add: k }, set textContent(v) {} } : null } });

// Wait for the app's asynchronous data load and initialisation instead of assuming
// it will always finish within 500 ms (larger datasets can take longer).
const started = Date.now();
function waitForApp() {
  if (global.MusterTest && typeof global.MusterTest.create === "function") return runSmoke();
  if (Date.now() - started > 10000) {
    const detail = els.lib && els.lib.innerHTML;
    console.log("SMOKE FAILED: app did not finish initialising within 10 seconds." + (detail ? " App message: " + detail : ""));
    process.exit(1);
  }
  setTimeout(waitForApp, 50);
}
waitForApp();
