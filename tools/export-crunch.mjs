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
const meta = JSON.parse(fs.readFileSync("data.json", "utf8")).meta;
const out = JSON.stringify({ meta: { pkg: meta.pkg }, kw, w, u });
fs.writeFileSync("crunch.json", out);
console.log("crunch.json", (out.length / 1024).toFixed(0), "KB;", kw.length, "keywords,", Object.keys(w).length, "weapons,", Object.keys(u).length, "units");
