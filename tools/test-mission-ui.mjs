// Runtime smoke test for the separate mission and table-layout destinations.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const data = JSON.parse(fs.readFileSync("www/missions.json", "utf8"));
const source = fs.readFileSync("www/missions.js", "utf8");
const index = fs.readFileSync("www/index.html", "utf8");
const els = new Map();
function element(id) {
  if (!els.has(id)) els.set(id, {
    id, innerHTML: "", dataset: {}, handlers: {}, value: "",
    addEventListener(name, fn) { this.handlers[name] = fn; },
    querySelector() { return null; },
    setAttribute() {},
    classList: { add(){}, remove(){}, toggle(){} }
  });
  return els.get(id);
}
const document = {
  readyState: "complete",
  getElementById: element,
  createElement() { return element("created-" + Math.random()); },
  body: { appendChild(){}, style: {}, classList: { add(){}, remove(){}, toggle(){} } },
  addEventListener() {},
};
const calls = [];
const window = {
  SpoonRackGo(page) { calls.push(page); },
  scrollTo() {},
};
const context = {
  document, window, console, Promise, Map, Set, Math, Date, JSON, String, Number,
  Array, Object, RegExp, Error,
  fetch: async path => ({ ok: path === "missions.json", status: path === "missions.json" ? 200 : 404, json: async () => data })
};
vm.runInNewContext(source, context, { filename: "missions.js" });
assert.equal(typeof window.SpoonRackMissionRender, "function", "mission renderer must be exposed");
assert.equal(typeof element("missionRoot").handlers.click, "function", "mission reference controls must be wired");
assert.match(index, /id="pTableLayouts" hidden><div id="tableLayoutsHost"><\/div><\/section>/, "table layouts must have a dedicated page host");
assert.match(index, /if\(p==="table-layouts"\)\$\("tableLayoutsHost"\)\.appendChild\(missionRoot\)/, "navigation must move the existing map renderer into the dedicated page");
assert.match(index, /data-go="table-layouts">Table layouts<\/button>/, "dropdown must contain a Table Layouts entry");
assert.match(index, /UI\.page==="table-layouts"\?"table-layouts"/, "navigation must highlight the dedicated Table Layouts destination");
assert.match(index, /\$\("pTableLayouts"\)\.hidden=p!=="table-layouts"/, "the dedicated page must have its own visibility state");
assert.match(index, /else if\(v==="table-layouts"\)go\("table-layouts"\)/, "dropdown must route directly to table layouts");
assert.match(index, /else if\(b\.hasAttribute\("data-home-layouts"\)\)go\("table-layouts"\)/, "dashboard card must route directly to table layouts");

window.SpoonRackMissionOpen("primary");
await new Promise(resolve => setTimeout(resolve, 0));
assert.match(element("missionRoot").innerHTML, /MISSIONS REFERENCE/, "primary mission page should render its heading");
assert.match(element("missionRoot").innerHTML, /Primary mission/, "primary mission cards should render");
assert.doesNotMatch(element("missionRoot").innerHTML, /Battlefield Maps/, "battlefield maps must not appear as a mission tab");

window.SpoonRackMissionOpen("battlefields");
await new Promise(resolve => setTimeout(resolve, 0));
assert.match(element("missionRoot").innerHTML, /TABLE LAYOUTS/, "dedicated table-layout page should have its own heading");
assert.doesNotMatch(element("missionRoot").innerHTML, /Primary Missions|Secondary Missions|Matrix/, "table layouts page must not show mission navigation");
assert.match(element("missionRoot").innerHTML, /Combined deployment \+ terrain map/, "battlefield layouts should be available");
const backButton = { dataset: {}, hasAttribute: name => name === "data-mission-missions" };
element("missionRoot").handlers.click({ target: { closest: selector => selector === "[data-map-expand]" ? null : backButton } });
assert.deepEqual(calls, ["missions"], "table-layout back control should return to the mission reference");
console.log("MISSION UI SMOKE OK: separate missions/table-layout pages, direct dashboard/dropdown routes, layouts and back navigation");
