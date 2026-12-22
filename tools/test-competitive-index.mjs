import fs from "node:fs";

const BASE = "https://raw.githubusercontent.com/N041M/grimstat-corpus/main/";
const data = JSON.parse(fs.readFileSync("www/competitive-index.json", "utf8"));
if (data.format !== "spoon-rack-competitive-index" || data.version !== 1) {
  throw new Error("Unexpected competitive index format");
}
if (!Array.isArray(data.records) || data.records.length === 0) {
  throw new Error("Competitive index contains no lists");
}
const ids = new Set();
const byFile = new Map();
for (const item of data.records) {
  if (!item.id || ids.has(item.id)) throw new Error("Missing or duplicate list id: " + item.id);
  ids.add(item.id);
  if (!item.faction || !item.sourceFile || !Number.isInteger(item.sourceIndex) || item.sourceIndex < 0) {
    throw new Error("Incomplete list metadata: " + item.id);
  }
  if (!item.record ||
      !["wins", "losses", "draws"].every(key => Number.isInteger(item.record[key]) && item.record[key] >= 0) ||
      item.record.wins + item.record.losses + item.record.draws < 1 ||
      item.record.losses > 1) {
    throw new Error("Non-qualifying or invalid record in index: " + item.id);
  }
  if (!Array.isArray(item.detachments)) throw new Error("Detachments are not an array: " + item.id);
  if (item.rounds !== item.record.wins + item.record.losses + item.record.draws || item.rounds < 1) {
    throw new Error("Incorrect recorded round count: " + item.id);
  }
  if (item.source !== "Listhammer") {
    throw new Error("Unknown source in index: " + item.id);
  }
  if (!byFile.has(item.sourceFile)) byFile.set(item.sourceFile, []);
  byFile.get(item.sourceFile).push(item);
}
if (!data.sources || !data.sources.listhammer || data.sources.miniheadquarters) {
  throw new Error("Source metadata must contain Listhammer only");
}

const norm = value => String(value ?? "").toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim();
for (const [file, items] of byFile) {
  const response = await fetch(BASE + file, { signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error("Could not verify source file " + file + " (" + response.status + ")");
  const doc = await response.json();
  if (!Array.isArray(doc.lists)) throw new Error("Source file has no lists array: " + file);
  for (const item of items) {
    const sourceList = doc.lists[item.sourceIndex];
    if (!sourceList || typeof sourceList.listText !== "string" || !sourceList.listText.trim()) {
      throw new Error("Original list text missing for " + item.id);
    }
    if (norm(sourceList.faction) !== norm(item.faction)) {
      throw new Error("Faction mismatch between index and source list: " + item.id);
    }
    const record = sourceList.record;
    if (!record ||
        !["wins", "losses", "draws"].every(key => Number.isInteger(record[key])) ||
        ["wins", "losses", "draws"].some(key => record[key] !== item.record[key])) {
      throw new Error("Missing, incomplete, or mismatched source result: " + item.id);
    }
  }
}
console.log("COMPETITIVE INDEX OK: " + data.records.length + " qualifying lists, " + ids.size +
  " unique IDs, " + byFile.size + " source files checked; every indexed original list is reachable.");
