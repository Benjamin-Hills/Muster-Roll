import { writeFile } from "node:fs/promises";

const BASE = "https://raw.githubusercontent.com/N041M/grimstat-corpus/main/";
const MAX_MONTHS = 3;
const OUT = "www/competitive-index.json";

async function json(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "The-Spoon-Rack-competitive-lists/1.0" },
    signal: AbortSignal.timeout(45000)
  });
  if (!response.ok) throw new Error(`Fetch failed (${response.status}): ${url}`);
  return response.json();
}
const norm = value => String(value ?? "").toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim();
const detKey = values => (values || []).map(norm).sort().join("|");
const slugFromUrl = value => {
  const match = /\/events\/([^/?#]+)/.exec(value || "");
  return match ? match[1] : "";
};
function recordOf(list) {
  const valid = record =>
    record &&
    ["wins", "losses", "draws"].every(key =>
      Number.isInteger(record[key]) && record[key] >= 0
    ) &&
    record.wins + record.losses + record.draws > 0;

  // A placing, event attendance, or a partial record is not a match result.
  // Require a complete W-L-D record and at least one played game.
  if (valid(list.record)) return list.record;
  if (Array.isArray(list.games) && list.games.length) {
    const record = { wins: 0, losses: 0, draws: 0 };
    for (const game of list.games) {
      const result = norm(game.result || game.outcome || game.record || "");
      if (["win", "won", "victory", "w"].includes(result)) record.wins++;
      else if (["loss", "lost", "defeat", "l"].includes(result)) record.losses++;
      else if (["draw", "drawn", "tie", "d"].includes(result)) record.draws++;
      else return null;
    }
    return valid(record) ? record : null;
  }
  return null;
}
function normalizeList(list, source, month, sourceFile, sourceIndex, event, placing, placeMatch) {
  const record = recordOf(list);
  if (!record || record.losses > 1 || !list.faction) return null;
  const sourceInfo = list.source || {};
  const eventUrl = event?.url || sourceInfo.url || list.eventUrl || "";
  return {
    id: source.id + ":" + month + ":" + sourceIndex,
    source: source.name,
    month,
    sourceFile,
    sourceIndex,
    heading: list.heading || list.title || "",
    listName: list.listName || list.name || "",
    faction: list.faction,
    detachments: list.detachments || [],
    disposition: list.forceDisposition || list.disposition || "",
    record: { wins: record.wins || 0, losses: record.losses || 0, draws: record.draws || 0 },
    placing: Number.isFinite(placing) ? placing : null,
    placeMatch: placeMatch || "source",
    event: event?.name || sourceInfo.title || list.event || "",
    eventDate: event?.date || sourceInfo.published || list.eventDate || "",
    eventUrl,
    sourceUrl: sourceInfo.url || eventUrl,
    rtt: !!(list.rtt || event?.rtt)
  };
}

const rootIndex = await json(BASE + "index.json");
const listhammerIndex = await json(BASE + "listhammer/index.json");
const listhammerFiles = (listhammerIndex.files || []).slice(0, MAX_MONTHS);
const records = [];
const monthStats = {};

for (const file of listhammerFiles) {
  const [listDoc, resultDoc] = await Promise.all([
    json(BASE + "listhammer/" + file.name),
    json(BASE + "listhammer/results-" + file.month + ".json")
  ]);
  const events = resultDoc.events || [];
  const eventBySlug = new Map(events.map(event => [event.slug, event]));
  const lists = listDoc.lists || [];
  let qualifying = 0;

  lists.forEach((list, sourceIndex) => {
    const slug = slugFromUrl(list.source?.url);
    const event = eventBySlug.get(slug);
    const record = recordOf(list);
    let placing = null;
    let placeMatch = "none";

    if (event && record) {
      const candidates = (event.standings || []).map((standing, index) => ({ standing, index }))
        .filter(({ standing }) =>
          norm(standing.faction) === norm(list.faction) &&
          detKey(standing.detachments) === detKey(list.detachments) &&
          norm(standing.disposition) === norm(list.forceDisposition) &&
          standing.wins === record.wins &&
          standing.losses === record.losses &&
          standing.draws === record.draws
        );
      if (candidates.length === 1) {
        placing = candidates[0].index + 1;
        placeMatch = "exact";
      } else if (candidates.length > 1) {
        placeMatch = "ambiguous";
      }
    }

    const normalized = normalizeList(
      list,
      { id: "listhammer", name: "Listhammer" },
      file.month,
      "listhammer/" + file.name,
      sourceIndex,
      event,
      placing,
      placeMatch
    );
    if (normalized) {
      records.push(normalized);
      qualifying++;
    }
  });
  monthStats[file.month] = { lists: lists.length, qualifying };
}

// MiniHeadQuarters' CC BY collection is published at the corpus root when available.
// Do not invent a W-L record from placing alone: the agreed browser includes only 0-loss
// and 1-loss lists, so an entry without a usable record is deliberately excluded.
let miniHeadquartersCount = 0;
for (const file of (rootIndex.files || []).slice(0, MAX_MONTHS)) {
  const month = file.month || (/\d{4}-\d{2}/.exec(file.name || "") || [])[0] || "unknown";
  const doc = await json(BASE + file.name);
  const lists = doc.lists || [];
  lists.forEach((list, sourceIndex) => {
    const normalized = normalizeList(
      list,
      { id: "miniheadquarters", name: "MiniHeadQuarters" },
      month,
      file.name,
      sourceIndex,
      list.event || list.tournament || null,
      list.placing ?? list.rank ?? null,
      "source"
    );
    if (normalized) {
      records.push(normalized);
      miniHeadquartersCount++;
    }
  });
}

records.sort((a, b) =>
  String(b.eventDate).localeCompare(String(a.eventDate)) ||
  String(a.faction).localeCompare(String(b.faction)) ||
  String(a.heading).localeCompare(String(b.heading))
);

const generatedAt = [rootIndex.generatedAt, listhammerIndex.generatedAt]
  .filter(Boolean).sort().at(-1) || new Date().toISOString();

const output = {
  format: "spoon-rack-competitive-index",
  version: 1,
  generatedAt,
  upstream: {
    repository: "N041M/grimstat-corpus",
    rootGeneratedAt: rootIndex.generatedAt || null,
    listhammerGeneratedAt: listhammerIndex.generatedAt || null
  },
  sources: {
    listhammer: {
      name: "Listhammer",
      url: "https://listhammer.info",
      records: records.filter(item => item.source === "Listhammer").length,
      months: monthStats
    },
    miniheadquarters: {
      name: "MiniHeadQuarters",
      url: "https://miniheadquarters.com",
      records: miniHeadquartersCount,
      status: miniHeadquartersCount ? "available" : "not-currently-published"
    }
  },
  records
};

await writeFile(OUT, JSON.stringify(output));
console.log(`Wrote ${records.length} competitive lists (${miniHeadquartersCount} MiniHeadQuarters).`);
