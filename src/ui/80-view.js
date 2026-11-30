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
  navNote();
  if (location.hash !== h) {
    try {
      history.replaceState(history.state, "", h);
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
        plan: { lane: ui.planLane, tlv: ui.tlVil, tlw: ui.tlWork },
        cal: { lanes: ui.calLanes, days: ui.calDays },
      }),
    );
  } catch (e) {}
}
// ---------- Back button ----------
// The path through pages and sub-tabs (NAV, newest last) so the phone's back button steps back through it instead
// of leaving the app. Kept in sessionStorage so it survives a refresh. saveView() records each change of view.
const NAV_KEY = "clashPlanner.nav";
let NAV = [];
let navLast = null;
let navBacking = false;
try {
  NAV = JSON.parse(sessionStorage.getItem(NAV_KEY) || "[]") || [];
  if (!Array.isArray(NAV)) NAV = [];
} catch (e) {}
function navKey() {
  return { tab: ui.tab, sub: ui.sub[ui.tab] || "" };
}
function navSame(a, b) {
  return a && b && a.tab === b.tab && a.sub === b.sub;
}
function navNote() {
  const k = navKey();
  if (navLast && !navSame(navLast, k) && !navBacking) {
    if (!navSame(NAV[NAV.length - 1], navLast)) NAV.push(navLast);
    if (NAV.length > 50) NAV = NAV.slice(-50);
    // Coming back to a page already in the path drops the loop (Home → Plan → Home is just Home).
    for (let i = NAV.length - 1; i >= 0; i--)
      if (navSame(NAV[i], k)) {
        NAV = NAV.slice(0, i);
        break;
      }
    try {
      sessionStorage.setItem(NAV_KEY, JSON.stringify(NAV));
    } catch (e) {}
  }
  if (!navSame(navLast, k)) ui.qEdit = false;
  navLast = k;
}
function showView(k) {
  navBacking = true;
  try {
    ui.tab = k.tab;
    ui.sub[k.tab] = k.sub;
    saveView();
  } finally {
    navBacking = false;
  }
  try {
    sessionStorage.setItem(NAV_KEY, JSON.stringify(NAV));
  } catch (e) {}
  render();
  const m = document.getElementById("main");
  if (m) m.scrollTop = 0;
  showSelectedTab();
}
// One step back: close whatever is open on top, else the previous page, else Home. Returns false at the start
// (Home with nothing behind it), where the next back leaves the app.
function navBack() {
  if (document.getElementById("sheet")) {
    closeSheet();
    return true;
  }
  if (ui.vsheet) {
    vsheetOpen(false);
    return true;
  }
  if (ui.drawer) {
    drawerOpen(false);
    return true;
  }
  if (ui.qEdit && ui.tab === "plan") {
    ui.qEdit = false;
    render();
    return true;
  }
  if (NAV.length) {
    showView(NAV.pop());
    return true;
  }
  if (ui.tab !== "home") {
    showView({ tab: "home", sub: ui.sub.home || "" });
    return true;
  }
  return false;
}
// The phone's back button: a spare history entry on top ("top") catches it. Back lands on the entry below ("base"),
// the app steps back itself and puts the spare entry back. At the start, the installed app asks for a second press
// within 2 s; a browser tab just leaves. Armed on the first tap, since browsers skip history entries a page adds
// without the user touching it. Not inside Claude (FRAMED): the page there shares the host's history.
const IS_APP =
  (window.matchMedia && matchMedia("(display-mode: standalone)").matches) ||
  navigator.standalone === true;
let navArmed = false;
let exitTimer = null;
function navArm() {
  if (navArmed || FRAMED) return;
  try {
    history.replaceState({ cp: "base" }, "", location.hash || "#" + ui.tab);
    history.pushState({ cp: "top" }, "", location.hash);
    navArmed = true;
  } catch (e) {}
}
["pointerdown", "keydown"].forEach(function (t) {
  document.addEventListener(t, navArm, { capture: true, passive: true });
});
window.addEventListener("popstate", function (ev) {
  if (!navArmed || !ev.state || ev.state.cp !== "base") return;
  navArmed = false;
  const stepped = navBack();
  // Point this entry's URL at the page now shown, so the hashchange that follows the back changes nothing.
  saveView();
  if (stepped) {
    navArm();
    return;
  }
  if (!IS_APP) {
    history.back();
    return;
  }
  // Now on the bottom entry: one more back closes the app. Re-arm if it doesn't come within 2 s.
  toastAct("Press back again to exit");
  clearTimeout(exitTimer);
  exitTimer = setTimeout(navArm, 2000);
});
// Settings and Backup used to be sub-tabs of Data.
function oldView(p) {
  if (p[0] === "files" && (p[1] === "settings" || p[1] === "backup"))
    return ["settings", p[1] === "backup" ? "backup" : "general"];
  // Magic items and the book finder moved from Tools to Plan → Magic items.
  if (p[0] === "tools" && (p[1] === "items" || p[1] === "books"))
    return ["plan", "magic"];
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
      if (
        sv.tab === "tools" &&
        (ui.sub.tools === "items" || ui.sub.tools === "books")
      ) {
        ui.tab = "plan";
        ui.sub.plan = "magic";
        ui.sub.tools = "";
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
    if (["h", "b", "all"].indexOf(pl.tlv) >= 0) ui.tlVil = pl.tlv;
    if (["all", "build", "research", "other"].indexOf(pl.tlw) >= 0)
      ui.tlWork = pl.tlw;
    // Calendar filters: which workers, how many days the agenda covers.
    const cl = (sv && sv.cal) || {};
    if (cl.lanes && typeof cl.lanes === "object")
      Object.keys(ui.calLanes).forEach(function (k) {
        if (typeof cl.lanes[k] === "boolean") ui.calLanes[k] = cl.lanes[k];
      });
    if ([14, 30, 60, 90].indexOf(cl.days) >= 0) ui.calDays = cl.days;
    // Upgrades filters, sort and closed groups.
    const it = (sv && sv.items) || {};
    if (typeof it.cat === "string") ui.itemsCat = it.cat;
    if (
      ["notmax", "all", "running", "maxed", "missing"].indexOf(it.status) >= 0
    )
      ui.status = it.status;
    if (["worker", "cat", "none"].indexOf(it.by) >= 0) ui.itemsBy = it.by;
    // "default" was Game order; priority is the default now, Game order is "game".
    if (typeof it.sort === "string")
      ui.sortKey = it.sort === "default" ? "prio" : it.sort;
    if (it.dir === 1 || it.dir === -1) ui.sortDir = it.dir;
    if (it.shut && typeof it.shut === "object") ui.itemsShut = it.shut;
  } catch (e) {}
  const p = readHash();
  if (p) {
    ui.tab = p[0];
    if (p[1]) ui.sub[p[0]] = p[1];
    else if (p[0] === "tools") ui.sub.tools = "";
  }
  navLast = navKey();
})();
