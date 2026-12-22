(function () {
  "use strict";
  var BASE = "https://raw.githubusercontent.com/N041M/grimstat-corpus/main/";
  var state = { data: null, loading: false, error: "", page: 1, pageSize: 48, selected: null, raw: null };
  var $ = function (id) { return document.getElementById(id); };
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function date(value) {
    if (!value) return "";
    var d = new Date(value + (String(value).length === 10 ? "T12:00:00" : ""));
    return isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  function recordText(r) {
    return (r.wins || 0) + "-" + (r.losses || 0) + ((r.draws || 0) ? "-" + r.draws : "");
  }
  function roundsOf(item) {
    if (Number.isInteger(item.rounds)) return item.rounds;
    var r = item.record || {};
    return (r.wins || 0) + (r.losses || 0) + (r.draws || 0);
  }
  function addStyles() {
    if ($("competitiveStyles")) return;
    var s = document.createElement("style");
    s.id = "competitiveStyles";
    s.textContent = [
      "#pCompetitive{max-width:1100px;margin:0 auto}",
      ".comp-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:4px 0 14px}",
      ".comp-head h2{margin:0 0 4px}.comp-head p{margin:0;color:var(--mute)}",
      ".comp-updated{font-size:12px;color:var(--mute);margin:8px 0 14px}",
      ".comp-source-note{border:1px solid var(--line);background:var(--panel);border-radius:12px;padding:10px 12px;margin:10px 0 14px;font-size:13px;color:var(--mute)}",
      ".comp-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:12px 0 16px}",
      ".comp-filters label{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--mute)}",
      ".comp-filters input,.comp-filters select{min-width:0;width:100%;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);font:inherit}",
      ".comp-count{font-size:13px;color:var(--mute);margin:0 0 10px}",
      ".comp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}",
      ".comp-card{min-width:0;border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:13px;display:flex;flex-direction:column;gap:8px}",
      ".comp-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}",
      ".comp-card h3{font-size:16px;line-height:1.25;margin:0}.comp-card .comp-faction{font-size:12px;color:var(--mute);margin-top:3px}",
      ".comp-record{white-space:nowrap;font-weight:700;font-size:14px;border:1px solid var(--line);border-radius:8px;padding:5px 8px;font-variant-numeric:tabular-nums}",
      ".comp-tags{display:flex;flex-wrap:wrap;gap:5px}.comp-tag{font-size:11px;padding:4px 7px;border-radius:6px;background:var(--bg);border:1px solid var(--line)}",
      ".comp-event{font-size:12px;color:var(--mute);line-height:1.4}.comp-event b{color:var(--ink);font-weight:600}",
      ".comp-card-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:auto;padding-top:4px}",
      ".comp-card-actions button{border:0;border-radius:8px;padding:8px 11px;background:var(--accent);color:white;font:inherit;font-size:12px;font-weight:600;cursor:pointer}",
      ".comp-card-actions a{font-size:12px;color:var(--accent)}",
      ".comp-detail{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:14px;margin:14px 0}",
      ".comp-detail h3{margin:0 0 6px;font-size:17px}.comp-detail pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:420px;overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:10px;font:12px/1.45 ui-monospace,monospace}",
      ".comp-detail-actions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.comp-detail-actions button{border:0;border-radius:8px;padding:9px 12px;background:var(--accent);color:#fff;font:inherit;font-weight:600;cursor:pointer}.comp-detail-actions button.alt{background:var(--bg);border:1px solid var(--line);color:var(--ink)}",
      ".comp-more{display:block;margin:16px auto;padding:10px 16px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);font:inherit;cursor:pointer}",
      ".comp-original{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:12px;margin:12px 0}.comp-original summary{cursor:pointer;font-weight:600}.comp-original pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:360px;overflow:auto;font:12px/1.45 ui-monospace,monospace}",
      "@media(max-width:680px){.comp-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.comp-grid{grid-template-columns:1fr}}",
      "@media(max-width:390px){.comp-filters{grid-template-columns:1fr}}"
    ].join("\n");
    document.head.appendChild(s);
  }
  async function loadData(force) {
    if (state.loading) return;
    state.loading = true;
    state.error = "";
    drawShell();
    try {
      var response = await fetch("./competitive-index.json" + (force ? "?refresh=" + Date.now() : ""), { cache: force ? "reload" : "no-cache" });
      if (!response.ok) throw new Error("Could not load competitive list data (" + response.status + ").");
      var data = await response.json();
      if (!data || data.format !== "spoon-rack-competitive-index" || !Array.isArray(data.records)) throw new Error("The competitive list data file is not in the expected format.");
      state.data = data;
      state.page = 1;
    } catch (error) {
      state.error = error && error.message ? error.message : "Could not load competitive list data.";
    }
    state.loading = false;
    drawShell();
  }
  function shell() {
    return '<div class="comp-head"><div><h2>Competitive lists</h2><p>Browse undefeated and one-loss tournament lists, then bring one into your own builder.</p></div><button class="btn alt" id="compRefresh">Reload data</button></div>' +
      '<div id="compUpdated" class="comp-updated"></div><div id="compSourceNote"></div>' +
      '<div class="comp-filters">' +
      '<label>Search<input id="compSearch" type="search" placeholder="List, event, faction or detachment"></label>' +
      '<label>Faction<select id="compFaction"><option value="">All factions</option></select></label>' +
      '<label>Detachment<select id="compDetachment"><option value="">All detachments</option></select></label>' +
      '<label>Force Disposition<select id="compDisposition"><option value="">All dispositions</option></select></label>' +
      '<label>Record<select id="compRecord"><option value="all">Undefeated and one loss</option><option value="0">Undefeated only</option><option value="1">One loss only</option></select></label>' +
      '<label>Rounds<select id="compRounds"><option value="all">All round counts</option><option value="3">3 rounds (RTT)</option><option value="4">4+ rounds (GT)</option></select></label>' +
      '<label>Event month<select id="compMonth"><option value="">All available months</option></select></label>' +
      '</div><div id="compCount" class="comp-count"></div><div id="compDetail"></div><div id="compResults" class="comp-grid"></div><button id="compMore" class="comp-more" hidden>Show more lists</button>';
  }
  function drawShell() {
    var root = $("competitiveRoot");
    if (!root) return;
    addStyles();
    if (!root.dataset.ready) {
      root.innerHTML = shell();
      root.dataset.ready = "1";
      $("compRefresh").addEventListener("click", function () { loadData(true); });
      ["compSearch", "compFaction", "compDetachment", "compDisposition", "compRecord", "compRounds", "compMonth"].forEach(function (id) {
        $(id).addEventListener(id === "compSearch" ? "input" : "change", function () { state.page = 1; drawResults(); });
      });
      $("compResults").addEventListener("click", handleCardAction);
      $("compDetail").addEventListener("click", handleDetailAction);
      $("compMore").addEventListener("click", function () { state.page++; drawResults(); });
    }
    $("compUpdated").textContent = state.loading ? "Loading the latest published list index…" : state.data ? "Data published: " + date(state.data.generatedAt) + " · " + state.data.records.length.toLocaleString("en-GB") + " qualifying lists in this index." : "";
    if (state.error) {
      $("compSourceNote").innerHTML = '<div class="comp-source-note">' + esc(state.error) + '</div>';
      $("compResults").innerHTML = "";
      $("compCount").textContent = "";
      return;
    }
    if (!state.data) {
      $("compSourceNote").innerHTML = "";
      $("compResults").innerHTML = "";
      $("compCount").textContent = "";
      return;
    }
    var note = "Source: <a href=\"https://listhammer.info\" target=\"_blank\" rel=\"noopener\">Listhammer</a>. Lists are split by recorded game count: exactly three rounds (RTT-size) or four-plus rounds (GT-size). Original event links are retained. <a href=\"https://github.com/Wooden-Spoon-Warriors/The-Spoon-Rack/actions/workflows/refresh-competitive-lists.yml\" target=\"_blank\" rel=\"noopener\">Run a manual source refresh in GitHub</a>.";
    $("compSourceNote").innerHTML = '<div class="comp-source-note">' + note + '</div>';
    fillSelects();
    drawResults();
  }
  function fillSelects() {
    var records = state.data.records;
    var choices = [
      ["compFaction", Array.from(new Set(records.map(function (r) { return r.faction; }).filter(Boolean))).sort()],
      ["compDetachment", Array.from(new Set(records.flatMap(function (r) { return r.detachments || []; }))).sort()],
      ["compDisposition", Array.from(new Set(records.map(function (r) { return r.disposition; }).filter(Boolean))).sort()],
      ["compMonth", Array.from(new Set(records.map(function (r) { return r.month; }).filter(Boolean))).sort().reverse()]
    ];
    choices.forEach(function (item) {
      var el = $(item[0]), old = el.value, first = el.options[0].outerHTML;
      el.innerHTML = first + item[1].map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + '</option>'; }).join("");
      if (item[1].indexOf(old) >= 0) el.value = old;
    });
  }
  function filtered() {
    var records = state.data.records, q = ($("compSearch").value || "").trim().toLowerCase();
    var faction = $("compFaction").value, det = $("compDetachment").value, disp = $("compDisposition").value;
    var loss = $("compRecord").value, rounds = $("compRounds").value, month = $("compMonth").value;
    return records.filter(function (r) {
      if (faction && r.faction !== faction) return false;
      if (det && (r.detachments || []).indexOf(det) < 0) return false;
      if (disp && r.disposition !== disp) return false;
      if (loss !== "all" && String(r.record.losses) !== loss) return false;
      if (rounds === "3" && roundsOf(r) !== 3) return false;
      if (rounds === "4" && roundsOf(r) < 4) return false;
      if (month && r.month !== month) return false;
      if (q) {
        var hay = [r.heading, r.listName, r.faction, r.event, r.disposition, (r.detachments || []).join(" ")].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function drawResults() {
    if (!state.data || !$("compResults")) return;
    var rows = filtered();
    var start = (state.page - 1) * state.pageSize;
    var visible = rows.slice(0, state.page * state.pageSize);
    $("compCount").textContent = rows.length.toLocaleString("en-GB") + " matching lists";
    $("compResults").innerHTML = visible.map(function (r) {
      var name = r.listName || r.heading || "Competitive army list";
      var record = recordText(r.record);
      var place = r.placing && r.placeMatch === "exact" ? " · " + r.placing + ordinal(r.placing) + " place" : "";
      return '<article class="comp-card"><div class="comp-card-head"><div><h3>' + esc(name) + '</h3><div class="comp-faction">' + esc(r.faction) + '</div></div><span class="comp-record">' + esc(record) + '</span></div>' +
        '<div class="comp-tags">' + (r.detachments || []).map(function (d) { return '<span class="comp-tag">' + esc(d) + '</span>'; }).join("") + (r.disposition ? '<span class="comp-tag">' + esc(r.disposition) + '</span>' : "") + '</div>' +
        '<div class="comp-event"><b>' + esc(r.event || "Tournament") + '</b>' + (r.eventDate ? " · " + esc(date(r.eventDate)) : "") + esc(place) + '<br>' + esc(roundsOf(r) + (roundsOf(r) === 1 ? " round" : " rounds")) + (r.rtt ? " · RTT" : "") + '</div>' +
        '<div class="comp-card-actions"><button data-view="' + esc(r.id) + '">View list and import</button>' + (r.sourceUrl ? '<a href="' + esc(r.sourceUrl) + '" target="_blank" rel="noopener">Original source</a>' : "") + '</div></article>';
    }).join("");
    if (!visible.length) $("compResults").innerHTML = '<div class="comp-source-note">No lists match those filters.</div>';
    $("compMore").hidden = visible.length >= rows.length;
    $("compMore").textContent = "Show more lists (" + Math.max(0, rows.length - visible.length).toLocaleString("en-GB") + " remaining)";
  }
  function ordinal(n) { return n % 100 >= 11 && n % 100 <= 13 ? "th" : ({1:"st",2:"nd",3:"rd"})[n % 10] || "th"; }
  async function handleCardAction(event) {
    var button = event.target.closest("[data-view]");
    if (!button) return;
    var rec = state.data.records.find(function (r) { return r.id === button.dataset.view; });
    if (!rec) return;
    state.selected = rec;
    state.raw = null;
    $("compDetail").innerHTML = '<div class="comp-detail"><b>Loading original submitted list…</b></div>';
    try {
      var response = await fetch(BASE + rec.sourceFile, { cache: "force-cache" });
      if (!response.ok) throw new Error("The source list file could not be reached (" + response.status + ").");
      var doc = await response.json();
      var item = doc.lists && doc.lists[rec.sourceIndex];
      if (!item || !item.listText) throw new Error("The original list text was not found in the source file.");
      state.raw = item.listText;
      drawDetail();
    } catch (error) {
      $("compDetail").innerHTML = '<div class="comp-detail">' + esc(error.message || "Could not load the original list.") + '</div>';
    }
    $("compDetail").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function drawDetail() {
    var r = state.selected;
    if (!r || !state.raw) return;
    $("compDetail").innerHTML = '<div class="comp-detail"><h3>' + esc(r.listName || r.heading || "Competitive list") + '</h3>' +
      '<div class="comp-event">' + esc(r.faction) + ' · ' + esc(recordText(r.record)) + (r.event ? ' · ' + esc(r.event) : '') + '</div>' +
      '<div class="comp-detail-actions"><button id="compImport">Import as a new Spoon Rack list</button><button class="alt" id="compClose">Close</button>' +
      (r.sourceUrl ? '<a href="' + esc(r.sourceUrl) + '" target="_blank" rel="noopener">Open original event</a>' : '') + '</div>' +
      '<pre>' + esc(state.raw) + '</pre></div>';
  }
  async function handleDetailAction(event) {
    if (event.target.id === "compClose") { $("compDetail").innerHTML = ""; state.selected = null; state.raw = null; return; }
    if (event.target.id !== "compImport" || !state.selected || !state.raw) return;
    var button = event.target;
    button.disabled = true;
    button.textContent = "Importing…";
    try {
      var api = window.MusterTest;
      if (!api || !api.importCompetitive) throw new Error("The list builder is still loading. Try again in a moment.");
      var result = api.importCompetitive(state.selected, state.raw);
      if (result.error) throw new Error(result.error);
      if (window.SpoonRackCompetitiveShowOriginal) window.SpoonRackCompetitiveShowOriginal(api.getCurrentImport());
    } catch (error) {
      button.disabled = false;
      button.textContent = "Import as a new Spoon Rack list";
      var msg = document.createElement("p");
      msg.textContent = error.message || "Import failed.";
      $("compDetail").prepend(msg);
    }
  }
  window.SpoonRackCompetitiveRender = function () {
    drawShell();
    if (!state.data && !state.loading) loadData(false);
  };
  window.SpoonRackCompetitiveShowOriginal = function (info) {
    var old = $("competitiveOriginal");
    if (!info || !info.raw) { if (old) old.remove(); return; }
    if (!old) {
      old = document.createElement("section");
      old.id = "competitiveOriginal";
      old.className = "comp-original";
      var setup = document.querySelector("#pBuild .setup");
      if (setup && setup.parentNode) setup.parentNode.insertBefore(old, setup.nextSibling);
    }
    var meta = info.meta || {};
    var pointsNote = "Current points: " + meta.importedPoints + " / " + (meta.currentLimit || 2000) + ". " +
      (meta.pointsStatus === "over" ? "Over the current limit by " + meta.pointsDelta + " pts." :
       meta.pointsStatus === "under" ? meta.pointsDelta * -1 + " pts under the current limit." :
       "Exactly on the current points limit.") +
      (meta.sourcePoints != null ? " Original submitted total: " + meta.sourcePoints + " pts." : " Original submitted total not stated separately.");
    var issueCount = (meta.legalityIssues || []).length;
    var legalityNote = issueCount ? "Builder checks found " + issueCount + " issue(s). Review the list warnings below."
      : "Builder checks found no legality issues.";
    old.innerHTML = '<details open><summary>Original competitive list and import notes</summary>' +
      '<p><b>' + esc(pointsNote) + '</b><br>' + esc(legalityNote) + '</p>' +
      (meta.warnings && meta.warnings.length ? '<p><b>Check these items:</b><br>' + meta.warnings.map(esc).join("<br>") + '</p>' : '<p>Units were matched against the current Spoon Rack game data. Please check the imported list before using it.</p>') +
      (meta.sourceUrl ? '<p><a href="' + esc(meta.sourceUrl) + '" target="_blank" rel="noopener">Open original source</a></p>' : '') +
      '<pre>' + esc(info.raw) + '</pre></details>';
  };
  document.addEventListener("DOMContentLoaded", function () {
    var home = $("competitiveHomeBtn");
    if (home) home.addEventListener("click", function () { if (window.SpoonRackGo) window.SpoonRackGo("competitive"); });
  });
  if (document.readyState !== "loading") {
    var home = $("competitiveHomeBtn");
    if (home) home.addEventListener("click", function () { if (window.SpoonRackGo) window.SpoonRackGo("competitive"); });
  }
})();