// Drives the page's own code with a stubbed DOM: every faction, a few units, every detachment. Fails on any exception.
const fs = require("fs");
const page = process.argv[2] || "muster-roll.html";
const html = fs.readFileSync(page, "utf8");
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const nativeFetch = global.fetch.bind(globalThis);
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
  runCompetitiveSmoke();
  runRealCompetitiveCorpusSmoke().then(runSalvoSmoke).catch(e => { console.log("REAL COMPETITIVE CORPUS SMOKE FAILED:", e.stack.split("\n").slice(0, 5).join(" | ")); process.exit(1); });
}

function runCompetitiveSmoke() {
  try {
    const raw = [
      "Custodes Test",
      "Army points: 9999",
      "Adeptus Custodes",
      "Lions of the Emperor (1 Detachment Point)",
      "Disruption",
      "Strike Force (2000 points)",
      "Attached Units",
      "Attached Unit 1",
      "1x Shield-Captain in Allarus Terminator Armour (175 points)",
      "• Attached as: Leader (Character)",
      "• Warlord",
      "• Enhancements: Lightning Descent (+20 points)",
      "• 1x Guardian spear",
      "Custodian Guard Sodality (240 points)",
      "• Attached as: Bodyguard (Battleline)",
      "• 3x Custodian Guard",
      "Witchseeker Squad (60 points)",
      "• 5x Witchseekers",
      "5 with Flamer",
      "5 with Gun Stock",
      "(2)",
      "1x Shield-Captain in Allarus Terminator Armour (175 points)",
      "• Attached as: Leader (Character)",
      "Allarus Custodians (195 points)",
      "• Attached as: Bodyguard (Battleline)"
    ].join("\n");
    const meta = {
      faction: "Adeptus Custodes",
      listName: "Competitive import smoke test",
      detachments: ["Lions of the Emperor"],
      disposition: "Disruption",
      record: { wins: 3, losses: 0, draws: 0 },
      source: "Listhammer",
      event: "Smoke test event",
      sourceUrl: "https://listhammer.info/"
    };
    const existingId = global.MusterTest.create("Existing list to protect", "adeptus-custodes");
    const result = global.MusterTest.importCompetitive(meta, raw);
    if (result.error) throw new Error(result.error);
    if (result.id === existingId) throw new Error("Competitive import reused the existing list instead of creating a new one");
    if (result.matched !== 5) throw new Error("Expected five matched units, got " + result.matched);
    const imported = global.MusterTest.getCurrentImport();
    if (!imported || imported.raw !== raw) throw new Error("Original submitted list text was not preserved");
    if (!imported.meta || imported.meta.record.losses !== 0) throw new Error("Competitive result metadata was not preserved");
    if (imported.meta.sourcePoints !== 9999 || !Number.isFinite(imported.meta.importedPoints)) throw new Error("Original and current points were not recorded");
    if (imported.meta.currentLimit !== 2000 || imported.meta.pointsDelta !== imported.meta.importedPoints - 2000) throw new Error("Current points difference from the Strike Force limit was not calculated independently of the historical 9999-point total");
    if (imported.meta.pointsStatus !== (imported.meta.pointsDelta > 0 ? "over" : imported.meta.pointsDelta < 0 ? "under" : "at-limit") || !Array.isArray(imported.meta.legalityIssues)) throw new Error("Current over/under status or legality check was not recorded");
    if (imported.meta.unmatched.length !== 0) throw new Error("List title or battle-size header was incorrectly reported as an unmatched unit");
    if (!imported.units[0].war) throw new Error("Warlord designation was not imported");
    if (imported.units[0].enh !== "lightning-descent-lions-of-the-emperor-adeptus-custodes") throw new Error("Plural enhancement label or suffix was not matched");
    if (imported.units[0].att !== imported.units[1].id) throw new Error("Attached Unit marker did not link its leader to its bodyguard");
    if (imported.units[3].att !== imported.units[4].id) throw new Error("Parenthesised attachment marker did not link its leader to its bodyguard");
    if (!Object.keys(imported.units[0].pick).some(k => k.includes("guardian-spear"))) throw new Error("Selected wargear was not matched");
    if (imported.units[2].models !== 5) throw new Error("Model count from the unit profile sub-line was not imported");
    console.log("COMPETITIVE IMPORT SMOKE OK: faction, detachment, disposition, both attachment marker formats, plural enhancement, wargear, model count, points checks and original text");
  } catch (e) {
    console.log("COMPETITIVE IMPORT SMOKE FAILED:", e.stack.split("\n").slice(0, 4).join(" | "));
    process.exit(1);
  }
}

async function runRealCompetitiveCorpusSmoke() {
  const response = await nativeFetch("https://raw.githubusercontent.com/N041M/grimstat-corpus/main/listhammer/lists-2026-12.json", {
    signal: AbortSignal.timeout(45000)
  });
  if (!response.ok) throw new Error("Could not download December real-list corpus: " + response.status);
  const source = await response.json();
  const selected = [];
  const factions = new Set();
  for (const original of source.lists) {
    if (!original.faction || factions.has(original.faction) || !original.listText) continue;
    factions.add(original.faction);
    const sourceInfo = original.source || {};
    selected.push({
      original,
      meta: {
        faction: original.faction,
        listName: original.listName || original.heading || "Competitive import test",
        heading: original.heading || "",
        detachments: original.detachments || [],
        disposition: original.forceDisposition || original.disposition || "",
        record: original.record || { wins: 0, losses: 0, draws: 0 },
        source: "Listhammer",
        event: sourceInfo.title || original.event || "",
        eventDate: sourceInfo.published || original.eventDate || "",
        sourceUrl: sourceInfo.url || original.sourceUrl || ""
      }
    });
  }
  let matched = 0, unmatched = 0, sourcePointTotals = 0, overLimit = 0, underLimit = 0, atLimit = 0;
  const importedIds = new Set();
  for (const sample of selected) {
    const original = sample.original;
    const record = sample.meta;
    const result = global.MusterTest.importCompetitive(record, original.listText);
    if (result.error) throw new Error(record.faction + " import failed: " + result.error);
    if (!result.id || importedIds.has(result.id)) throw new Error("Real list import did not create a unique new list");
    importedIds.add(result.id);
    const imported = global.MusterTest.getCurrentImport();
    if (!imported || imported.raw !== original.listText) throw new Error("Original list text was not preserved for " + record.faction);
    if (!Number.isFinite(imported.meta.importedPoints)) throw new Error("Calculated points were not produced for " + record.faction);
    matched += result.matched;
    unmatched += (imported.meta.unmatched || []).length;
    if (imported.meta.currentLimit == null || imported.meta.pointsDelta !== imported.meta.importedPoints - imported.meta.currentLimit) throw new Error("Current points limit/difference missing for " + record.faction);
    if (imported.meta.pointsStatus === "over") overLimit++;
    else if (imported.meta.pointsStatus === "under") underLimit++;
    else if (imported.meta.pointsStatus === "at-limit") atLimit++;
    else throw new Error("Unknown current points status for " + record.faction);
  }
  const rate = matched + unmatched ? matched / (matched + unmatched) : 0;
  if (selected.length < 20) throw new Error("Expected broad faction coverage, found only " + selected.length + " factions");
  if (rate < 0.90) throw new Error("Real-list unit matching fell below 90%: " + (rate * 100).toFixed(2) + "%");
  console.log("REAL COMPETITIVE CORPUS SMOKE OK: " + selected.length + " factions, " + matched +
    " unit entries matched, " + unmatched + " preserved for review (" + (rate * 100).toFixed(2) +
    "% match rate); current points status: " + overLimit + " over, " + underLimit +
    " under, " + atLimit + " exactly on their current limit. Historical source totals are not used to determine legality.");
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
