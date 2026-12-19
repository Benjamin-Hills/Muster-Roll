// Sanity checks on freshly exported data, plus a diff against the previous data.json.
import fs from "node:fs";
import vm from "node:vm";
const D = JSON.parse(fs.readFileSync("data.json", "utf8"));
const LO = JSON.parse(fs.readFileSync("loadouts.json", "utf8"));
const html = fs.readFileSync(process.argv[2] ?? "muster-roll.html", "utf8");
const eng = html.match(/<script id="muster-engine">\n([\s\S]*?)\n<\/script>/)[1];
const ctx = { globalThis: {} }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(eng, ctx);
const { unitLoadout } = ctx.MusterLoadout;
const fails = []; const note = (m) => { if (fails.length < 25) fails.push(m); };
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
