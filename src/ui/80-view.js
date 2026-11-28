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
      JSON.stringify({ tab: ui.tab, sub: ui.sub }),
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
  } catch (e) {}
  const p = readHash();
  if (p) {
    ui.tab = p[0];
    if (p[1]) ui.sub[p[0]] = p[1];
    else if (p[0] === "tools") ui.sub.tools = "";
  }
})();
