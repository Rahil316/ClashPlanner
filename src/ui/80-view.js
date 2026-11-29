function slug(s) {
  return String(s || "village")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
// The open page and sub-tab survive a refresh or reopening the app: kept in the URL hash (#plan/timeline) and in localStorage.
const VIEW_KEY = "clashPlanner.view";
function saveView() {
  const h = "#" + ui.tab + (ui.sub[ui.tab] ? "/" + ui.sub[ui.tab] : "");
  if (location.hash !== h) {
    try {
      history.replaceState(null, "", h);
    } catch (e) {}
  }
  try {
    localStorage.setItem(
      VIEW_KEY,
      JSON.stringify({
        tab: ui.tab,
        sub: ui.sub,
        rem: {
          v: ui.remV,
          w: ui.remW,
          wk: ui.remWk,
          planned: ui.remPlanned,
          done: ui.remDone,
        },
        items: {
          cat: ui.itemsCat,
          status: ui.status,
          by: ui.itemsBy,
          sort: ui.sortKey,
          dir: ui.sortDir,
          shut: ui.itemsShut,
        },
        plan: { lane: ui.planLane },
      }),
    );
  } catch (e) {}
}
// Settings and Backup used to be sub-tabs of Data.
function oldView(p) {
  if (p[0] === "files" && (p[1] === "settings" || p[1] === "backup"))
    return ["settings", p[1] === "backup" ? "backup" : "general"];
  return p;
}
function readHash() {
  const p = oldView(location.hash.slice(1).split("/"));
  return TABS.some(function (t) {
    return t.id === p[0];
  })
    ? p
    : null;
}
function go(tab) {
  drawerOpen(false);
  vsheetOpen(false);
  // Tapping Tools while already on a tool goes back to the list of tools.
  if (tab === "tools" && ui.tab === "tools") ui.sub.tools = "";
  ui.tab = tab;
  saveView();
  render();
  const m = document.getElementById("main");
  if (m) m.scrollTop = 0;
}
window.addEventListener("hashchange", function () {
  drawerOpen(false);
  vsheetOpen(false);
  const p = readHash();
  // #tools alone is the list of tools; other pages keep their last sub-tab.
  if (p && p[0] === "tools" && !p[1]) p[1] = "";
  if (p && (p[0] !== ui.tab || (p[1] !== undefined && p[1] !== ui.sub[p[0]]))) {
    ui.tab = p[0];
    if (p[1] !== undefined) ui.sub[p[0]] = p[1];
    saveView();
    render();
  }
});
(function restoreView() {
  try {
    const sv = JSON.parse(localStorage.getItem(VIEW_KEY) || "null");
    if (
      sv &&
      TABS.some(function (t) {
        return t.id === sv.tab;
      })
    ) {
      ui.tab = sv.tab;
      ui.sub = sv.sub || {};
      if (sv.tab === "files") {
        const p = oldView(["files", ui.sub.files]);
        ui.tab = p[0];
        if (p[0] === "settings") ui.sub.settings = p[1];
      }
    }
    // Reminder filters (village, time window, planned, done) are kept with the view.
    const rm = (sv && sv.rem) || {};
    if (typeof rm.v === "string") ui.remV = rm.v;
    if (
      REM_WINDOWS.some(function (o) {
        return o[0] === rm.w;
      })
    )
      ui.remW = rm.w;
    if (
      REM_WORKERS.some(function (o) {
        return o[0] === rm.wk;
      })
    )
      ui.remWk = rm.wk;
    if (typeof rm.planned === "boolean") ui.remPlanned = rm.planned;
    if (typeof rm.done === "boolean") ui.remDone = rm.done;
    const pl = (sv && sv.plan) || {};
    if (["builder", "lab", "pet", "bb", "bblab", "ore"].indexOf(pl.lane) >= 0)
      ui.planLane = pl.lane;
    // Upgrades filters, sort and closed groups.
    const it = (sv && sv.items) || {};
    if (typeof it.cat === "string") ui.itemsCat = it.cat;
    if (
      ["notmax", "all", "running", "maxed", "missing"].indexOf(it.status) >= 0
    )
      ui.status = it.status;
    if (["worker", "cat", "none"].indexOf(it.by) >= 0) ui.itemsBy = it.by;
    if (typeof it.sort === "string") ui.sortKey = it.sort;
    if (it.dir === 1 || it.dir === -1) ui.sortDir = it.dir;
    if (it.shut && typeof it.shut === "object") ui.itemsShut = it.shut;
  } catch (e) {}
  const p = readHash();
  if (p) {
    ui.tab = p[0];
    if (p[1]) ui.sub[p[0]] = p[1];
    else if (p[0] === "tools") ui.sub.tools = "";
  }
})();
