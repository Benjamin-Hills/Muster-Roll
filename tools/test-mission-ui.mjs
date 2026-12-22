// Runtime smoke test for the mission module, including the static dashboard markup used by PR #16.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const data = JSON.parse(fs.readFileSync("www/missions.json", "utf8"));
const source = fs.readFileSync("www/missions.js", "utf8");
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
element("homeTiles").dataset.ready = "1"; // exactly the static-card state introduced by PR #16
vm.runInNewContext(source, context, { filename: "missions.js" });
assert.equal(typeof window.SpoonRackMissionRender, "function", "mission renderer must be exposed");
assert.equal(typeof element("homeTiles").handlers.click, "function", "static homepage cards must receive their click handler");
assert.equal(typeof element("missionRoot").handlers.click, "function", "mission reference controls must be wired");
window.SpoonRackMissionRender();
await new Promise(resolve => setTimeout(resolve, 0));
assert.match(element("missionRoot").innerHTML, /MISSIONS REFERENCE/, "primary mission page should render its heading");
assert.match(element("missionRoot").innerHTML, /Primary mission/, "primary mission cards should render");
window.SpoonRackMissionOpen("battlefields");
await new Promise(resolve => setTimeout(resolve, 0));
assert.match(element("missionRoot").innerHTML, /Battlefield Maps/, "battlefield map tab should render");
assert.match(element("missionRoot").innerHTML, /Combined deployment \+ terrain map/, "battlefield layouts should be available");
const card = { hasAttribute: name => name === "data-home-layouts" };
element("homeTiles").handlers.click({ target: { closest: () => card } });
assert.deepEqual(calls, ["missions"], "table-layout dashboard card should route to missions before opening layouts");
console.log("MISSION UI SMOKE OK: static dashboard actions, primary missions, battlefield layouts and map records");
