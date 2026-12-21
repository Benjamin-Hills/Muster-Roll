// Writes crunch.json: the records the Salvo damage engine (the package's "cruncher") needs.
// Weapons and units are keyed faction_id:id like the rest of the app's data.
import * as m from "@alpaca-software/40kdc-data";
import fs from "node:fs";
const ds = m.dataset;
const items = (c) => c?.ix?.items ?? c?.all?.map(x => x.raw ?? x) ?? (Array.isArray(c) ? c : []);
const kw = items(ds.weaponKeywords).map(k => ({ id: k.id, name: k.name, required_parameters: k.required_parameters ?? [], effect: k.effect ?? null }));
const w = {}, u = {};
for (const x of items(ds.weapons)) w[x.faction_id + ":" + x.id] = { id: x.id, name: x.name, type: x.type, profiles: x.profiles };
for (const x of items(ds.units)) u[x.faction_id + ":" + x.id] = { id: x.id, name: x.name, faction_id: x.faction_id, profiles: x.profiles, keywords: x.keywords ?? [], faction_keywords: x.faction_keywords ?? [], model_count: x.model_count };
// Preserve the complete linked dataset so the browser can use the same ability resolver as Salvo.
const records = (c) => items(c).map(x => x.raw ?? x);
const raw = {
  units: records(ds.units),
  targetProfiles: records(ds.targetProfiles),
  weapons: records(ds.weapons),
  weaponKeywords: records(ds.weaponKeywords),
  unitKeywords: records(ds.unitKeywords),
  factions: records(ds.factions),
  abilities: records(ds.abilities),
  phaseMappings: ds.phaseMappings,
  detachments: records(ds.detachments),
  alliedRules: records(ds.alliedRules),
  stratagems: records(ds.stratagems),
  enhancements: records(ds.enhancements),
  leaderAttachments: ds.leaderAttachments,
  unitCompositions: ds.everyUnitComposition,
  wargearOptions: records(ds.wargearOptions),
  wargear: records(ds.wargear),
  gameVersions: ds.gameVersions,
  missions: records(ds.missions),
  missionMatchups: records(ds.missionMatchups),
  missionCards: records(ds.missionCards),
  deploymentPatterns: records(ds.deploymentPatterns),
  forceDispositions: records(ds.forceDispositions),
  keywordChoiceGroups: records(ds.keywordChoiceGroups),
  terrainTemplates: records(ds.terrainTemplates),
  terrainLayouts: records(ds.terrainLayouts),
  hullShapes: records(ds.hullShapes),
  resourcePools: records(ds.resourcePools),
  interactionFlags: ds.interactionFlags,
};
const meta = JSON.parse(fs.readFileSync("data.json", "utf8")).meta;
const out = JSON.stringify({ meta: { pkg: meta.pkg }, kw, w, u, raw });
fs.writeFileSync("crunch.json", out);
console.log("crunch.json", (out.length / 1024).toFixed(0), "KB;", kw.length, "keywords,", Object.keys(w).length, "weapons,", Object.keys(u).length, "units");
