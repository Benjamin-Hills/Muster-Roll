// Drives the page's own code with a stubbed DOM: every faction, a few units, every detachment. Fails on any exception.
const fs = require("fs");
const page = process.argv[2] || "muster-roll.html";
const html = fs.readFileSync(page, "utf8");
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const D = JSON.parse(fs.readFileSync("data.json")), LOJ = JSON.parse(fs.readFileSync("loadouts.json")), CR = JSON.parse(fs.readFileSync("crunch.json"));
const els = {};
const mk = id => ({ id, innerHTML: "", style: {}, dataset: {}, children: [], firstChild: { style: {} }, l: {}, addEventListener(e, f) { this.l[e] = f; }, setAttribute() {}, querySelector() { return null; }, value: "", hidden: true, scrollTop: 0 });
global.window = globalThis;
global.window.addEventListener = () => {};
global.location = { protocol: 'https:', origin: 'https://example.test', pathname: '/', search: '', hash: '', reload() {} };
global.document = { getElementById: id => els[id] || (els[id] = mk(id)), addEventListener() {} };
global.localStorage = { getItem: () => null, setItem() {} };
global.fetch = u => Promise.resolve({ ok: true, json: () => Promise.resolve(u === "data.json" ? D : u === "loadouts.json" ? LOJ : u === "crunch.json" ? CR : {}) });
scripts.forEach(s => (0, eval)(s));

function runSmoke() {
  let n = 0;
  try {
    for (const f of Object.keys(D.fam)) {
      global.MusterTest.create("smoke", f);
      D.dets.filter(d => d.f === f).forEach(d => els.dets.l.change({ target: { dataset: { det: d.id } } }));
      D.fam[f].units.slice(0, 4).forEach(k => { add(k); n++; });
      document.getElementById("exp").hidden = true; els.expBtn.l.click();
      if (!/\n/.test(els.expTxt.value)) throw new Error("empty export for " + f);
    }
  } catch (e) { console.log("SMOKE FAILED:", e.stack.split("\n").slice(0, 4).join(" | ")); process.exit(1); }
  console.log(`SMOKE OK: ${Object.keys(D.fam).length} factions, ${n} units added`);
  runSalvoSmoke();
}
function runSalvoSmoke() {
  try {
    global.MusterTest.create("salvo smoke", "adeptus-astartes");
    add("adeptus-astartes:intercessor-squad");
    add("adeptus-astartes:captain-titus");
    if (!global.MusterTest.attach("adeptus-astartes:intercessor-squad", "adeptus-astartes:captain-titus")) throw new Error("Could not attach Captain Titus to the test bodyguard unit");
    const groupId = global.MusterTest.game();
    if (!groupId) throw new Error("Could not prepare a Spoon Feed Me test unit");
    global.MusterTest.sfm(groupId);
  } catch (e) {
    console.log("SALVO SMOKE FAILED:", e.stack.split("\n").slice(0, 4).join(" | "));
    process.exit(1);
  }
  const started = Date.now();
  function waitForCrunch() {
    if (els.ov.innerHTML.includes("Opponent army")) return continueSalvoSmoke();
    if (Date.now() - started > 15000) {
      console.log("SALVO SMOKE FAILED: official crunch data did not finish loading");
      process.exit(1);
    }
    setTimeout(waitForCrunch, 50);
  }
  function change(dataset, value, checked) {
    const target = { dataset, value: value == null ? "" : value, checked: !!checked, type: checked === undefined ? "select-one" : "checkbox" };
    els.ov.l.change({ target });
  }
  function continueSalvoSmoke() {
    try {
      change({ sfarmy: "1" }, "adepta-sororitas");
      if (!els.ov.innerHTML.includes('data-sfdet="1"')) throw new Error("Opponent detachment picker did not render");
      change({ sfdet: "1" }, "hallowed-martyrs");
      change({ sfou: "1" }, "adepta-sororitas:celestian-sacresants");
      if (!els.ov.innerHTML.includes('data-sfleader="1"')) throw new Error("Attached-leader picker did not render");
      if (!els.ov.innerHTML.includes("righteous-vengeance-hallowed-martyrs")) throw new Error("Detachment Stratagems did not render");
      if (!els.ov.innerHTML.includes("combat-doctrines-adeptus-astartes#assault-doctrine") || !els.ov.innerHTML.includes("press-the-attack-adeptus-astartes#assault-doctrine")) throw new Error("Selectable ability levers and dependent options did not render");
      let dependent = /<input type="checkbox" data-sflever="([^"]*press-the-attack[^"]*)"([^>]*)>/.exec(els.ov.innerHTML);
      if (!dependent || !dependent[2].includes("disabled")) throw new Error("Dependent ability was not gated by its doctrine choice");
      const doctrine = /data-sflever="([^"]*combat-doctrines-adeptus-astartes#assault-doctrine[^"]*)"/.exec(els.ov.innerHTML);
      if (!doctrine) throw new Error("Doctrine option control did not render");
      change({ sflever: doctrine[1] }, "", true);
      dependent = /<input type="checkbox" data-sflever="([^"]*press-the-attack[^"]*)"([^>]*)>/.exec(els.ov.innerHTML);
      if (!dependent || dependent[2].includes("disabled")) throw new Error("Dependent ability did not unlock after selecting its doctrine");
      change({ sflever: dependent[1] }, "", true);
      if (els.ov.innerHTML.includes('value="adepta-sororitas:canoness"')) change({ sfleader: "1" }, "adepta-sororitas:canoness");
      const strat = "righteous-vengeance-hallowed-martyrs-adepta-sororitas";
      if (!els.ov.innerHTML.includes('data-sfcp="o"')) throw new Error("Opponent CP budget control did not render");
      change({ sfcp: "o" }, "1");
      if (els.ov.innerHTML.includes('data-sfstrat="o|' + strat + '"')) change({ sfstrat: "o|" + strat }, "", true);
      const lever = /data-sflever="([^"]*divine-deliverance[^"]*)"/.exec(els.ov.innerHTML);
      if (lever) change({ sflever: lever[1] }, "", true);
      if (!els.ov.innerHTML.includes("official 40KDC damage engine")) throw new Error("Spoon Feed Me result did not render");
      console.log("SALVO CONTROLS SMOKE OK: detachment, Stratagem, leader, ability and dependent-option selections");
      process.exit(0);
    } catch (e) {
      console.log("SALVO SMOKE FAILED:", e.stack.split("\n").slice(0, 4).join(" | "));
      process.exit(1);
    }
  }
  waitForCrunch();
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
