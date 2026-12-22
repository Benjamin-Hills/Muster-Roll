// Sanity checks on freshly exported data, plus a diff against the previous data.json.
import fs from "node:fs";
import vm from "node:vm";
const D = JSON.parse(fs.readFileSync("data.json", "utf8"));
const LO = JSON.parse(fs.readFileSync("loadouts.json", "utf8"));\nconst M = JSON.parse(fs.readFileSync("missions.json", "utf8"));\nif (!Array.isArray(M.missions) || !M.missions.length || !Array.isArray(M.cards) || !M.cards.some(x => x.card_type === "primary") || !M.cards.some(x => x.card_type === "secondary") || !Array.isArray(M.matchups) || !M.matchups.length || !Array.isArray(M.deployments) || !M.deployments.length || !Array.isArray(M.layouts) || !M.layouts.length || !Array.isArray(M.dispositions) || !M.dispositions.length) throw new Error("Mission reference data is incomplete or unexpected");\nfor (const matchup of M.matchups) if (!M.missions.some(m => m.id === matchup.mission_id)) throw new Error("Mission matchup points to missing mission: " + matchup.id);
const html = fs.readFileSync(process.argv[2] ?? "muster-roll.html", "utf8");
const eng = html.match(/<script id="muster-engine">\n([\s\S]*?)\n<\/script>/)[1];
const ctx = { globalThis: {} }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(eng, ctx);
const { unitLoadout } = ctx.MusterLoadout;
const fails = []; const note = (m) => { if (fails.length < 25) fails.push(m); };
const crunchBlock = html.match(/<script id="muster-crunch">\n([\s\S]*?)\n<\/script>/);
if (!crunchBlock) throw new Error("page has no <script id=\"muster-crunch\"> block");
const crunchContext = {}; crunchContext.globalThis = crunchContext;
vm.createContext(crunchContext); vm.runInContext(crunchBlock[1], crunchContext);
if (!crunchContext.MusterCrunch || typeof crunchContext.MusterCrunch.crunch !== "function" || typeof crunchContext.MusterCrunch.createDataset !== "function") {
  throw new Error("official 40KDC cruncher did not initialise");
}
const CR = JSON.parse(fs.readFileSync("crunch.json", "utf8"));
if (!Array.isArray(CR.kw) || !CR.w || !CR.u || !CR.raw || Object.keys(CR.w).length === 0 || Object.keys(CR.u).length === 0) {
  throw new Error("crunch.json is missing weapon, unit or keyword records");
}
const crunchDataset = crunchContext.MusterCrunch.createDataset(CR.raw);
if (!crunchDataset.units.all.length || !crunchDataset.weapons.all.length || !crunchDataset.abilities.all.length) {
  throw new Error("40KDC ability dataset did not initialise with units, weapons and abilities");
}
const sampleUnit = crunchDataset.units.all.find(u => u.weapons.length > 0);
if (sampleUnit) {
  const context = { phase: "shooting", attackerKeywords: sampleUnit.raw.keywords ?? [], attackerModelKeywords: sampleUnit.raw.keywords ?? [] };
  crunchDataset.buffsFor({ unitId: sampleUnit.id, factionId: sampleUnit.raw.faction_id }, context);
  crunchDataset.stackableBuffsFor({ unitId: sampleUnit.id, factionId: sampleUnit.raw.faction_id }, context);
}

// Exercise the same resolver paths Spoon Feed Me now exposes as user choices.
let activeChoiceFound = false;
for (const unit of crunchDataset.units.all) {
  for (const phase of ["shooting", "fight"]) {
    const choices = crunchDataset.stackableBuffsFor(
      { unitId: unit.id, factionId: unit.raw.faction_id },
      { phase, armyFaction: unit.raw.faction_id },
    );
    if (Array.isArray(choices.buffs) && Array.isArray(choices.groups) && choices.buffs.length) {
      activeChoiceFound = true;
      break;
    }
  }
  if (activeChoiceFound) break;
}
if (!activeChoiceFound) throw new Error("No selectable attacker ability levers were returned");

const leaderLink = CR.raw.leaderAttachments.find(x => (x.eligible_bodyguard_ids ?? []).length);
if (leaderLink) {
  const bodyguardId = leaderLink.eligible_bodyguard_ids[0];
  const leaders = crunchDataset.leadersAttachableTo(bodyguardId, new Set());
  if (!leaders.some(x => x.id === leaderLink.leader_id)) {
    throw new Error("Leader attachment resolver did not return the linked leader");
  }
  const bodyguard = crunchDataset.units.getAny(bodyguardId);
  const attached = crunchDataset.stackableBuffsFor(
    { unitId: bodyguardId, factionId: bodyguard?.raw.faction_id, attachedUnitIds: [leaderLink.leader_id] },
    { phase: "shooting", armyFaction: bodyguard?.raw.faction_id, attackerAttached: true },
  );
  if (!Array.isArray(attached.buffs)) throw new Error("Attached-leader ability resolution failed");
}

let stratagemCheck = null;
const stratagemById = new Map(CR.raw.stratagems.map(x => [x.id, x]));
outer: for (const detachment of CR.raw.detachments) {
  for (const stratagemId of detachment.stratagem_ids ?? []) {
    const stratagem = stratagemById.get(stratagemId);
    const phase = (stratagem?.phases ?? []).find(x => x === "shooting" || x === "fight");
    if (!phase) continue;
    for (const unit of CR.raw.units) {
      if (unit.faction_id !== detachment.faction_id) continue;
      const input = { unitId: unit.id, factionId: unit.faction_id, detachmentId: detachment.id };
      const optedIn = crunchDataset.buffsFor({ ...input, optedInStratagemIds: [stratagemId] }, { phase, armyFaction: unit.faction_id });
      if (!Array.isArray(optedIn)) throw new Error("Selected Stratagem did not resolve to buffs");
      if (!optedIn.some(x => x.source?.abilityKind === "detachment-stratagem" && x.source.abilityId === stratagem.ability_id)) continue;
      stratagemCheck = { detachment: detachment.id, stratagem: stratagemId, phase, buffCount: optedIn.length };
      break outer;
    }
  }
}
if (!stratagemCheck) throw new Error("No eligible shooting/fight Stratagem could be resolved");
const defensiveChoices = crunchDataset.defensiveLeversFor(
  { unitId: sampleUnit?.id, factionId: sampleUnit?.raw.faction_id },
  { phase: "shooting", targetModelCount: 1, targetArmyFaction: sampleUnit?.raw.faction_id },
);
if (!Array.isArray(defensiveChoices.buffs) || !Array.isArray(defensiveChoices.groups)) {
  throw new Error("Defensive ability lever resolver did not return its expected shape");
}
const sampleWeapon = CR.raw.weapons.flatMap(w => w.profiles.map((p, i) => ({ weapon: w, profile: p, index: i })))
  .find(x => x.profile.stats && x.profile.stats.A !== undefined && x.profile.stats.S !== undefined &&
    (typeof x.profile.stats.BS === "number" || typeof x.profile.stats.WS === "number" ||
      (x.profile.keywords ?? []).some(k => k.keyword_id === "torrent")));
const sampleTarget = CR.raw.units.find(u => u.profiles?.[0] && typeof u.profiles[0].T === "number" &&
  typeof u.profiles[0].Sv === "number" && typeof u.profiles[0].W === "number");
if (!sampleWeapon || !sampleTarget) throw new Error("No suitable sample weapon/target for crunch smoke test");
const phase = sampleWeapon.weapon.type === "melee" || sampleWeapon.profile.range === "Melee" ? "fight" : "shooting";
const smokeOutput = crunchContext.MusterCrunch.crunch({
  attacker: { weapon: sampleWeapon.weapon, profileIndex: sampleWeapon.index },
  target: { unit: sampleTarget, profileIndex: 0, modelCount: 1 },
  modelsFiring: 1, buffs: [], context: { phase },
}, crunchDataset);
if (!Array.isArray(smokeOutput.stages) || !smokeOutput.stages.some(stage => stage.name === "after-fnp")) {
  throw new Error("40KDC cruncher did not return its expected damage stages");
}
const keys = new Set(D.units.map(u => u.key)); const wk = new Set(D.weapons.map(w => w.id));
for (const [f, fam] of Object.entries(D.fam)) {
  fam.units.forEach(k => keys.has(k) || note(`family ${f}: missing unit ${k}`));
  fam.allies.forEach(a => a.unit_ids.forEach(k => keys.has(k) || note(`allies ${f}/${a.id}: missing unit ${k}`)));
}
for (const u of D.units) {
  if (!u.pts.some(p => p.cost > 0)) note(`${u.key}: no points`);
  u.w.forEach(k => wk.has(k) || note(`${u.key}: missing weapon ${k}`));
  const e = LO[u.key]; if (!e) { note(`${u.key}: no loadout data`); continue; }
  const v = unitLoadout(e.u, e.c, []);
  const sizes = new Set(); u.pts.forEach(t => { for (let m = t.models; m <= (t.models_max || t.models); m++) sizes.add(m); });
  for (const m of [...sizes].slice(0, 3)) { const b = v.base(m); if (!b || v.check(m, b).length) note(`${u.key}: illegal base loadout at ${m} models`); }
}
const enh = new Set(D.enh.map(e => e.id));
D.dets.forEach(d => d.enh.forEach(id => enh.has(id) || note(`detachment ${d.id}: unknown enhancement ${id}`)));
if (fails.length) { console.log("VERIFY FAILED"); fails.forEach(f => console.log(" -", f)); process.exit(1); }
console.log(`VERIFY OK: ${D.units.length} units, ${D.dets.length} detachments, ${D.enh.length} enhancements, ${Object.keys(LO).length} loadouts; ${D.meta.pkg}, dataslate ${D.meta.dataslate}`);
if (fs.existsSync("prev-data.json")) {
  const P = JSON.parse(fs.readFileSync("prev-data.json", "utf8"));
  const pu = new Map(P.units.map(u => [u.key, u])), nu = new Map(D.units.map(u => [u.key, u]));
  const added = [...nu.keys()].filter(k => !pu.has(k)), removed = [...pu.keys()].filter(k => !nu.has(k));
  const pts = [...nu.keys()].filter(k => pu.has(k) && JSON.stringify(pu.get(k).pts) !== JSON.stringify(nu.get(k).pts));
  const pd = new Set(P.dets.map(d => d.id)), nd = new Set(D.dets.map(d => d.id));
  console.log(`CHANGES since ${P.meta.pkg} (dataslate ${P.meta.dataslate}):`);
  console.log(` units added ${added.length}${added.length ? ": " + added.slice(0, 12).join(", ") : ""}`);
  console.log(` units removed ${removed.length}${removed.length ? ": " + removed.slice(0, 12).join(", ") : ""}`);
  console.log(` units with points changes ${pts.length}${pts.length ? ": " + pts.slice(0, 12).join(", ") : ""}`);
  console.log(` detachments added ${[...nd].filter(x => !pd.has(x)).length}, removed ${[...pd].filter(x => !nd.has(x)).length}`);
}
