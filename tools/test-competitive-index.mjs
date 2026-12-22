import fs from "node:fs";

const data = JSON.parse(fs.readFileSync("www/competitive-index.json", "utf8"));
if (data.format !== "spoon-rack-competitive-index" || data.version !== 1) {
  throw new Error("Unexpected competitive index format");
}
if (!Array.isArray(data.records) || data.records.length === 0) {
  throw new Error("Competitive index contains no lists");
}
const ids = new Set();
for (const item of data.records) {
  if (!item.id || ids.has(item.id)) throw new Error("Missing or duplicate list id: " + item.id);
  ids.add(item.id);
  if (!item.faction || !item.sourceFile || !Number.isInteger(item.sourceIndex)) {
    throw new Error("Incomplete list metadata: " + item.id);
  }
  if (!item.record || !Number.isFinite(item.record.losses) || item.record.losses > 1) {
    throw new Error("Non-qualifying record in index: " + item.id);
  }
  if (!Array.isArray(item.detachments)) throw new Error("Detachments are not an array: " + item.id);
}
if (!data.sources || !data.sources.listhammer) throw new Error("Listhammer source metadata is missing");
console.log("COMPETITIVE INDEX OK: " + data.records.length + " qualifying lists, " + ids.size + " unique IDs.");
