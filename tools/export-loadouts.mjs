import * as m from "@alpaca-software/40kdc-data";
import fs from "node:fs";
const ds = m.dataset;
const data = JSON.parse(fs.readFileSync("data.json"));
const need = new Set(data.units.map(u => u.key));
const out = {};
for (const u of ds.units.ix.items) {
  const key = u.faction_id + ":" + u.id;
  if (!need.has(key)) continue;
  const c = ds.unitCompositionOf(u);
  if (!c) continue;
  const unit = { id: u.id, faction_id: u.faction_id, weapon_ids: u.weapon_ids ?? [], ability_ids: u.ability_ids ?? [] };
  if (u.max_model_count !== undefined) unit.max_model_count = u.max_model_count;
  if (u.wargear_budgets !== undefined) unit.wargear_budgets = u.wargear_budgets;
  const comp = { unit_id: c.unit_id, faction_id: c.faction_id, models: c.models.map(x => ({ name: x.name, profile_name: x.profile_name ?? null, min: x.min, max: x.max, default_weapon_ids: x.default_weapon_ids, ...(x.loadout_variants ? { loadout_variants: x.loadout_variants } : {}), ...(x.loadout_variant_budgets ? { loadout_variant_budgets: x.loadout_variant_budgets } : {}) })), loadout: c.loadout };
  if (c.tiers) comp.tiers = c.tiers;
  out[key] = { u: unit, c: comp };
}
fs.writeFileSync("loadouts.json", JSON.stringify(out));
console.log("loadouts", Object.keys(out).length, "KB", (fs.statSync("loadouts.json").size/1024)|0);
