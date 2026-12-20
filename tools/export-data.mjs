import * as m from "@alpaca-software/40kdc-data";
import fs from "node:fs";
const ds = m.dataset;
const items = (c) => c?.ix?.items ?? c?.all?.map(x => x.raw ?? x) ?? (Array.isArray(c) ? c : []);
const units = items(ds.units), weaponsAll = items(ds.weapons), abil = items(ds.abilities);
const abilById = new Map(abil.map(a => [a.ability_id, a]));
const wkw = new Map(items(ds.weaponKeywords).map(k => [k.id ?? k.keyword_id, k]));
const factionsRaw = ds.factions.all.map(f => f.raw);
const fById = new Map(factionsRaw.map(f => [f.id, f]));
const detRaw = m.detachments.all.map(d => d.raw ?? d);
const enhRaw = items(ds.enhancements);
const enhById = new Map(enhRaw.map(e => [e.id, e]));
const desc = (id) => { const a = abilById.get(id); if (!a) return null; try { return m.describeAbility(a); } catch { return null; } };

// which units each army may take natively
const playable = (u) => (u.points ?? []).some(p => p.cost > 0);
const dataslateOf = (us) => { const c = {}; for (const u of us) { const d = u.game_version?.dataslate; if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) c[d] = (c[d] ?? 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))[0]?.[0] ?? "unknown"; };
const unitFamily = {};
for (const f of factionsRaw) {
  const kids = factionsRaw.filter(x => x.parent_faction_id === f.parent_faction_id && f.parent_faction_id && x.id !== f.id);
  const sibNames = new Set(kids.map(k => k.name));
  const kw = new Set(f.keywords);
  const ids = [];
  for (const u of units) {
    if (!playable(u)) continue;
    let ok = false;
    if (u.faction_id === f.id) ok = true;
    else if (f.parent_faction_id && u.faction_id === f.parent_faction_id) {
      const barred = (u.excluded_faction_keywords ?? []).some(k => kw.has(k));
      const sib = (u.faction_keywords ?? []).some(k => sibNames.has(k));
      ok = !barred && !sib;
    }
    if (ok) ids.push(u.faction_id + ":" + u.id);
  }
  const famDetIds = detRaw.filter(d => d.faction_id === f.id || (f.parent_faction_id && d.faction_id === f.parent_faction_id)).map(d => d.id);
  const allies = m.dataset.alliesFor(f.id, famDetIds).map(r => ({
    id: r.id, label: r.label ?? r.name, unit_ids: ds.allyUnitsFor(r.id).map(u => u.raw ?? u).filter(playable).map(x => x.faction_id + ":" + x.id),
    points_limits: r.points_limits ?? [], max_units: r.max_units ?? null,
    det: r.detachment_ids ?? [], excl: !!r.exclusive, src: r.source_faction_id ?? null,
    cbw: !!r.cannot_be_warlord, cte: !!r.cannot_take_enhancements, wrk: r.warlord_required_keyword ?? null,
    kl: r.keyword_limits ?? [], kle: !!r.keyword_limits_exclusive, blr: r.battleline_ratio_keywords ?? [],
  }));
  unitFamily[f.id] = { units: ids, allies };
}

const neededUnits = new Set();
for (const f of Object.values(unitFamily)) { f.units.forEach(i => neededUnits.add(i)); f.allies.forEach(a => a.unit_ids.forEach(i => neededUnits.add(i))); }
const U = units.filter(u => neededUnits.has(u.faction_id + ":" + u.id));
const wBy = new Map(); for (const w of weaponsAll) { (wBy.get(w.id) ?? wBy.set(w.id, []).get(w.id)).push(w); }
const wKey = (u, id) => { const c = wBy.get(id) ?? []; const w = c.find(x => x.faction_id === u.faction_id) ?? c[0]; return w ? (w.faction_id ?? "") + ":" + w.id : null; };
const wNeeded = new Set(U.flatMap(u => (u.weapon_ids ?? []).map(id => wKey(u, id)).filter(Boolean)));
const kwName = (k) => { const d = wkw.get(k.keyword_id); let n = d?.name ?? k.keyword_id; const p = k.parameters ?? {}; const v = p.value ?? k.value ?? k.x ?? k.n;
  if (k.keyword_id === "anti") { n = "Anti" + (p.target_keyword ? "-" + p.target_keyword : ""); if (p.threshold != null) n += " " + p.threshold + "+"; }
  else { if (v != null) n += " " + v; if (k.keyword_id === "hunter" && p.target_keyword) n += " " + p.target_keyword; }
  if (p.excluded_target_keywords?.length) n += " (not " + p.excluded_target_keywords.join(", ") + ")";
  if (p.required_target_keywords_any?.length) n += " (vs " + p.required_target_keywords_any.join(", ") + ")";
  return n; };
const W = weaponsAll.filter(w => wNeeded.has((w.faction_id ?? "") + ":" + w.id)).map(w => ({
  id: (w.faction_id ?? "") + ":" + w.id, n: w.name, t: w.type,
  p: w.profiles.map(p => ({ n: p.name, r: p.range, s: p.stats, k: (p.keywords ?? []).map(kwName) })),
}));
const abilityIds = new Set(U.flatMap(u => u.ability_ids ?? []));
const AB = {};
for (const id of abilityIds) { const a = abilById.get(id); if (!a) continue; const t = desc(id); AB[id] = { n: a.name, t: t ?? "", ty: a.ability_type ?? "" }; }

const leaders = items(ds.leaderAttachments);
const stratById = new Map(items(ds.stratagems).map(x => [x.id, x]));
const strat = (x) => ({ n: x.name, cp: x.cp_cost ?? 0, ty: x.type ?? "", ph: x.phases ?? [], tn: x.player_turn ?? "", tm: x.timing ?? "", t: (() => { const a = abilById.get(x.ability_id); if (!a || a.stub) return ""; const t = desc(x.ability_id) ?? ""; return t === "Nothing happens." ? "" : t; })() });
const D = detRaw.map(d => ({
  id: d.id, n: d.name, f: d.faction_id, dp: d.detachment_points ?? 0, fd: d.force_dispositions ?? [], tg: d.tags ?? [],
  rule: (d.detachment_rule_ids ?? [d.detachment_rule_id]).filter(Boolean).map(id => ({ n: abilById.get(id)?.name ?? id, t: desc(id) ?? "" })),
  str: (d.stratagem_ids ?? []).map(id => stratById.get(id)).filter(Boolean).map(strat),
  enh: d.enhancement_ids ?? [], tags: d.tags ?? [], restr: d.restrictions ?? null,
  excl: d.excluded_datasheet_ids ?? [], mand: d.mandatory_warlord_datasheet_ids ?? [], gw: d.granted_warlord_datasheet_ids ?? [],
  ko: d.keyword_limit_overrides ?? [], um: d.unit_minimums ?? [],
}));
const E = enhRaw.filter(e => detRaw.some(d => d.id === e.detachment_id)).map(e => ({
  id: e.id, n: e.name, d: e.detachment_id, c: e.cost, u: !!e.is_unique, ab: e.attachment_bodyguard_ids ?? [],
  kg: e.keyword_restriction_groups ?? (e.keyword_restrictions ? [e.keyword_restrictions] : []),
  dg: (e.datasheet_restriction_groups ?? []).map(g => [g.unit_id, g.keywords ?? []]),
  ex: e.exclusion_keywords ?? [], up: e.upgrade_tag === true || e.equipable_by_non_character === true,
  ra: e.required_ability_ids ?? [], rw: e.required_wargear_ids ?? [], nw: e.bearer_cannot_be_warlord === true,
  mx: e.max_targets ?? 1,
  epic: e.equipable_by_epic_hero === true, nolimit: e.counts_toward_enhancement_limit === false,
  t: desc(e.ability_id) ?? "",
}));
const out = {
  meta: { edition: units[0]?.game_version?.edition ?? "11th", dataslate: dataslateOf(units), built: new Date().toISOString(), pkg: "@alpaca-software/40kdc-data@" + JSON.parse(fs.readFileSync("node_modules/@alpaca-software/40kdc-data/package.json")).version },
  disp: items(ds.forceDispositions).map(x => ({ id: x.id, n: x.name, t: x.text })),
  factions: factionsRaw.map(f => ({ id: f.id, n: f.name, p: f.parent_faction_id, k: f.keywords ?? [], kl: f.keyword_limits ?? [], rules: (f.faction_rule_ids ?? []).map(id => ({ n: abilById.get(id)?.name ?? id, t: desc(id) ?? "" })) })),
  fam: unitFamily,
  units: U.map(u => ({
    key: u.faction_id + ":" + u.id, id: u.id, n: u.name, f: u.faction_id, r: u.role ?? null, ar: u.attachment_role ?? null,
    bs: u.base_size_mm ?? null,
    pr: u.profiles.map(p => [p.name, p.M, p.T, p.W, p.Sv, p.invuln_sv ?? null, p.Ld, p.OC]),
    pts: u.points ?? [], k: u.keywords ?? [], fk: u.faction_keywords ?? [], mc: u.model_count ?? null, wc: (u.wargear_costs ?? []).map(x => [x.item_id, x.cost]),
    w: (u.weapon_ids ?? []).map(id => wKey(u, id)).filter(Boolean), a: u.ability_ids ?? [], prov: !!u.points_provisional,
    ...(() => { const cc = u.conditional_keywords ?? [];
      const ck = cc.filter(c => c.required_detachment_id || c.required_faction_keyword).map(c => [c.keyword, c.required_detachment_id ?? null, c.required_faction_keyword ?? null]);
      const cg = cc.filter(c => c.choice_group).map(c => [c.keyword, c.choice_group]);
      return { ...(ck.length ? { ck } : {}), ...(cg.length ? { cg } : {}) }; })(),
    ...(() => { const rows = ds.unitCompositionOf(u)?.models ?? []; const o = {};
      if (rows.length && rows.every(x => x.cannot_be_warlord === true)) o.cbw = 1;
      if (rows.some(x => x.can_be_non_character_warlord === true)) o.ncw = 1;
      if (rows.some(x => x.is_supreme_commander === true && x.cannot_be_warlord !== true)) o.sc = 1;
      if (rows.length && rows.every(x => x.excluded_from_enhancements === true)) o.nex = 1;
      return o; })(),
  })),
  core: items(ds.stratagems).filter(x => x.category === "core").map(strat),
  cgs: Object.fromEntries(items(ds.keywordChoiceGroups).map(g => [g.id, { n: g.name, det: g.detachment_id ?? null, mand: !!g.mandatory, min: g.min_units ?? null, max: g.max_units ?? null }])),
  weapons: W, abilities: AB,
  leaders: leaders.map(l => [l.leader_id, l.eligible_bodyguard_ids ?? [], l.eligible_bodyguard_keywords ?? null,
    (l.conditional_groups ?? []).map(g => [g.role, g.eligible_bodyguard_ids ?? [], g.required_roster_unit_ids ?? null, g.excluded_roster_unit_ids ?? null, g.required_detachment_id ?? null, g.excluded_detachment_id ?? null, g.required_shared_keyword ?? null])]),
  dets: D, enh: E,
};
fs.writeFileSync("data.json", JSON.stringify(out));
console.log("size KB", (fs.statSync("data.json").size / 1024).toFixed(0), "units", out.units.length, "weapons", W.length, "abilities", Object.keys(AB).length, "dets", D.length, "enh", E.length, "disp", out.disp.length);
console.log("sample allies", JSON.stringify(unitFamily["astra-militarum"].allies.map(a=>[a.id,a.unit_ids.length])));
console.log("BA units", unitFamily["blood-angels"].units.length, "AdMech", unitFamily["adeptus-mechanicus"].units.length);
