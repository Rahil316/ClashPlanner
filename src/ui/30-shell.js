// ---------- shell ----------
function initials(name) {
  const w = String(name || "?")
    .trim()
    .split(/\s+/);
  return (
    (w[0] || "?")[0] + (w[1] ? w[1][0] : (w[0] || "")[1] || "")
  ).toUpperCase();
}
function avatar(vid, size) {
  const v = APP.villages[vid];
  return (
    '<span class="avatar' +
    (size ? " " + size : "") +
    '" style="background:' +
    vColor(vid) +
    '" aria-hidden="true">' +
    esc(v ? initials(v.name) : "+") +
    "</span>"
  );
}
function sub(page, items) {
  const cur = ui.sub[page];
  return items.some(function (x) {
    return x[0] === cur;
  })
    ? cur
    : items[0][0];
}
function subtabs(page, items) {
  const cur = sub(page, items);
  return (
    '<div class="subtabs" role="tablist" aria-label="Sections of this page">' +
    items
      .map(function (x) {
        return (
          '<button role="tab" aria-selected="' +
          (cur === x[0]) +
          '" data-act="sub" data-page="' +
          page +
          '" data-v="' +
          x[0] +
          '">' +
          esc(x[1]) +
          (x[2] ? ' <b class="badge">' + x[2] + "</b>" : "") +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
// Re-rendering replaces the whole page, so keep scroll positions (page, tab bars, chip rows, tables, drawer) across it.
const KEEP_SCROLL = [
  "#main",
  ".subtabs",
  ".chips",
  ".tablewrap",
  ".nav",
  ".drawer",
];
function grabScroll() {
  const o = {};
  KEEP_SCROLL.forEach(function (q) {
    o[q] = Array.prototype.map.call(
      document.querySelectorAll(q),
      function (el) {
        return [el.scrollLeft, el.scrollTop];
      },
    );
  });
  return o;
}
function putScroll(o) {
  KEEP_SCROLL.forEach(function (q) {
    const a = o[q] || [];
    document.querySelectorAll(q).forEach(function (el, i) {
      if (a[i]) {
        el.scrollLeft = a[i][0];
        el.scrollTop = a[i][1];
      }
    });
  });
}
function showSelectedTab() {
  document.querySelectorAll(".subtabs").forEach(function (bar) {
    const b = bar.querySelector('[aria-selected="true"]');
    if (!b) return;
    const br = bar.getBoundingClientRect(),
      bb = b.getBoundingClientRect();
    const l = bb.left - br.left + bar.scrollLeft,
      r = l + bb.width;
    if (l < bar.scrollLeft) bar.scrollLeft = l - 12;
    else if (r > bar.scrollLeft + bar.clientWidth)
      bar.scrollLeft = r - bar.clientWidth + 12;
  });
}
let rendering = false;
function render() {
  const keep = grabScroll();
  rendering = true;
  try {
    renderNow();
  } finally {
    rendering = false;
    remCache = null;
  }
  putScroll(keep);
}
function renderNow() {
  const d = derive();
  const v = V();
  applyTheme();
  const st = d.state;
  document.getElementById("app").innerHTML =
    '<header class="topbar"><button class="ibtn menu-btn" data-act="drawer" aria-label="Menu">' +
    icon('<path d="M4 7h16M4 12h16M4 17h16"/>') +
    "</button>" +
    '<button class="vswitch" data-act="vsheet" aria-haspopup="dialog" aria-expanded="' +
    !!ui.vsheet +
    '" aria-label="' +
    esc(
      v ? "Village: " + v.name + ". Switch or add a village" : "Add a village",
    ) +
    '">' +
    (v
      ? avatar(v.id)
      : '<span class="avatar" style="background:var(--muted)" aria-hidden="true">+</span>') +
    '<span class="title"><span class="tname"><span class="tn">' +
    esc(v ? v.name : "Clash Planner") +
    '</span><span class="chev" aria-hidden="true">' +
    icon('<path d="M6 9l6 6 6-6"/>') +
    '</span></span><span class="tsub">' +
    (v
      ? (st ? "TH" + st.th + " · " : "") + esc(v.tag)
      : "Add a village to start") +
    "</span></span></button>" +
    topActs() +
    "</header>" +
    '<nav class="nav" aria-label="Sections">' +
    TABS.filter(function (t) {
      return !t.menu;
    })
      .map(function (t) {
        const n = t.id === "reminders" ? dueCount() : 0;
        return (
          '<button class="' +
          (t.more ? "more" : t.top ? "top" : "") +
          '" data-tab="' +
          t.id +
          '"' +
          (ui.tab === t.id ? ' aria-current="page"' : "") +
          (n ? ' aria-label="' + t.label + ", " + n + ' due"' : "") +
          '><span class="nico">' +
          icon(t.icon) +
          (n
            ? '<b class="badge" aria-hidden="true">' +
              (n > 99 ? "99+" : n) +
              "</b>"
            : "") +
          "</span><span>" +
          t.label +
          "</span></button>"
        );
      })
      .join("") +
    "</nav>" +
    '<main class="main" id="main">' +
    storageBar() +
    offerBar() +
    body(d, v) +
    "</main>";
  if (ui.drawer) drawerOpen(true);
  if (ui.vsheet) vsheetOpen(true);
}
// Calendar and Reminders as icon buttons on the right of the header (phones only; the side rail has them on wide screens).
function topActs() {
  return (
    '<div class="tacts">' +
    TABS.filter(function (t) {
      return t.top;
    })
      .map(function (t) {
        const n = t.id === "reminders" ? dueCount() : 0;
        return (
          '<button class="ibtn" data-tab="' +
          t.id +
          '"' +
          (ui.tab === t.id ? ' aria-current="page"' : "") +
          ' aria-label="' +
          t.label +
          (n ? ", " + n + " due" : "") +
          '" title="' +
          t.label +
          '">' +
          icon(t.icon) +
          (n
            ? '<b class="badge" aria-hidden="true">' +
              (n > 99 ? "99+" : n) +
              "</b>"
            : "") +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
// Saving fails once browser storage is full (each export is ~11 KB and all are kept). Say so plainly and offer a fix.
function storageBar() {
  if (saveOK) return "";
  return (
    '<div class="notice bad" role="alert"><b>Your last change was not saved: this browser\'s storage is full.</b> Save a backup file now, then thin out old exports (keeps everything from the last 60 days and one export a week before that).' +
    '<div class="row" style="margin-top:8px"><button class="btn sm primary" data-act="exportApp">Save backup file</button><button class="btn sm" data-act="thinSnaps">Thin old exports</button></div></div>'
  );
}
function thinSnaps() {
  const cutoff = Date.now() - 60 * 86400000;
  let removed = 0;
  Object.values(APP.villages).forEach(function (v) {
    const keep = [];
    const weeks = {};
    v.snaps.forEach(function (sn, i) {
      if (sn.ts >= cutoff || i === v.snaps.length - 1 || i === 0) {
        keep.push(sn);
        return;
      }
      const wk = Math.floor(sn.ts / (7 * 86400000));
      if (weeks[wk]) {
        removed++;
        return;
      }
      weeks[wk] = 1;
      keep.push(sn);
    });
    v.snaps = keep;
  });
  return removed;
}
function offerBar() {
  const o = ui.offer;
  if (!o) return "";
  return (
    '<div class="offer" role="status"><div><b>' +
    (o.vname
      ? "Newer export for " + esc(o.vname)
      : "New village " + esc(o.tag)) +
    '</b> is on your clipboard <span class="muted small">(exported ' +
    esc(when(o.ts)) +
    ')</span></div><div class="row"><button class="btn sm primary" data-act="offerYes">Import</button><button class="btn sm" data-act="offerNo">Not now</button></div></div>'
  );
}
function applyTheme() {
  const t = APP.prefs.theme;
  const r = document.documentElement;
  if (t === "light" || t === "dark") r.setAttribute("data-theme", t);
  else if (r.getAttribute("data-cp-theme")) r.removeAttribute("data-theme");
  r.setAttribute("data-cp-theme", t || "system");
}
function vsheetHtml() {
  const vs = Object.values(APP.villages);
  const age = function (v) {
    if (!v.snaps.length) return "no export";
    const a = (Date.now() - v.snaps[v.snaps.length - 1].ts) / 1000;
    return "export " + CP.fmtDur(a) + " ago";
  };
  const th = function (v) {
    const d = deriveFor(v.id);
    return d.state ? "TH" + d.state.th : "";
  };
  return (
    '<div class="vsheet"><header><h2>Villages</h2><div class="hact">' +
    (CAN_CLIP
      ? '<button class="btn sm" data-act="pasteClip" title="Paste village export from clipboard">' +
        icon(
          '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h2"/>',
        ) +
        "<span>Paste</span></button>"
      : "") +
    '<button class="btn sm primary" data-act="goSub" data-tab="files" data-v="import">Add village</button></div></header>' +
    (ui.ask
      ? '<p class="small muted">Which village do you want to open?</p>'
      : "") +
    '<div class="vlist">' +
    vs
      .map(function (v) {
        return (
          '<div class="vrow' +
          (v.id === APP.cur ? " cur" : "") +
          '"><button class="vedit" data-act="editV" data-id="' +
          esc(v.id) +
          '" aria-label="Edit ' +
          esc(v.name) +
          '">' +
          avatar(v.id) +
          '<span class="pen">' +
          icon('<path d="M4 20h4L19 9l-4-4L4 16z"/>') +
          "</span></button>" +
          '<button class="vmain" data-act="switchV" data-id="' +
          esc(v.id) +
          '"' +
          (v.id === APP.cur ? ' aria-current="true"' : "") +
          '><span><span class="t">' +
          esc(v.name) +
          '</span><span class="s">' +
          esc([th(v), v.tag, age(v)].filter(Boolean).join(" · ")) +
          "</span>" +
          vAttnHtml(v) +
          "</span>" +
          (v.id === APP.cur
            ? '<span class="vtick" aria-hidden="true">' +
              icon('<path d="M5 12l5 5 9-10"/>') +
              "</span>"
            : "") +
          "</button></div>"
        );
      })
      .join("") +
    "</div>" +
    (vs.length
      ? ""
      : '<p class="small muted">No villages yet. In game, open Settings → More Settings and copy your village data, then paste it here.</p>') +
    "</div>"
  );
}
// Whether a village needs a look: its due reminders (finished upgrades, free slots, its own reminders, the same ones
// the Reminders badge counts, so marking them done clears it) and how many workers are free since the export.
function vAttn(v) {
  if (!v.snaps.length) return { cls: "off", txt: "No export yet" };
  const d = deriveFor(v.id);
  if (!d.sch) return { cls: "bad", txt: "Export can't be read" };
  const now = Date.now();
  const due = allReminders().filter(function (r) {
    return r.vid === v.id && !r.done && r.at <= now;
  }).length;
  const f = freeNow(d);
  const idle = Object.keys(f).reduce(function (n, l) {
    return n + f[l].free;
  }, 0);
  if (due)
    return {
      cls: "warn",
      txt:
        due +
        " due" +
        (idle
          ? " · " + idle + " worker" + (idle > 1 ? "s" : "") + " free"
          : ""),
    };
  return { cls: "good", txt: idle ? "Nothing due" : "All workers busy" };
}
function vAttnHtml(v) {
  let a;
  try {
    a = vAttn(v);
  } catch (e) {
    return "";
  }
  return (
    '<span class="vatt ' +
    a.cls +
    '"><i aria-hidden="true"></i>' +
    esc(a.txt) +
    "</span>"
  );
}
function drawerHtml() {
  return (
    '<div class="drawer"><header><h2 class="brand">Clash <b>Planner</b></h2></header>' +
    '<h3>Go to</h3><div class="dnav">' +
    TABS.map(function (t) {
      return (
        '<button data-tab="' +
        t.id +
        '"' +
        (ui.tab === t.id ? ' aria-current="page"' : "") +
        ">" +
        icon(t.icon) +
        "<span>" +
        t.label +
        "</span></button>"
      );
    }).join("") +
    "</div>" +
    (UNDO.length || REDO.length
      ? '<h3>Undo</h3><div class="row">' +
        (UNDO.length
          ? '<button class="btn" data-act="undo">Undo: ' +
            esc(UNDO[UNDO.length - 1].label) +
            "</button>"
          : "") +
        (REDO.length
          ? '<button class="btn" data-act="redo">Redo: ' +
            esc(REDO[REDO.length - 1].label) +
            "</button>"
          : "") +
        "</div>"
      : "") +
    '<p class="tiny muted"><a href="#settings/about" data-act="goSub" data-tab="settings" data-v="about">About</a> · ' +
    esc(verLabel()) +
    " · everything stays on this device</p></div>" +
    // Close floats outside the menu, on the dimmed page to its right.
    '<button class="drawer-close" data-act="drawerClose" aria-label="Close menu">' +
    icon('<path d="M6 6l12 12M18 6L6 18"/>') +
    "</button>"
  );
}
// Villages open as a sheet that drops down under the header (tap the village name). The header stays visible, so
// tapping the name again closes it.
function vsheetOpen(on) {
  const ex = document.getElementById("vsheet-bg");
  if (ex) ex.remove();
  ui.vsheet = !!on;
  const btn = document.querySelector(".vswitch");
  if (btn) btn.setAttribute("aria-expanded", String(!!on));
  if (!on) {
    ui.ask = false;
    return;
  }
  const top = document.querySelector(".topbar");
  const bg = document.createElement("div");
  bg.className = "vsheet-bg";
  bg.id = "vsheet-bg";
  bg.style.top = (top ? top.getBoundingClientRect().bottom : 0) + "px";
  bg.setAttribute("role", "dialog");
  bg.setAttribute("aria-modal", "true");
  bg.setAttribute("aria-label", "Villages");
  bg.innerHTML = vsheetHtml();
  bg.addEventListener("click", function (ev) {
    if (ev.target === bg) vsheetOpen(false);
  });
  document.body.appendChild(bg);
}
function drawerOpen(on) {
  const ex = document.getElementById("drawer-bg");
  if (ex) ex.remove();
  ui.drawer = !!on;
  if (!on) return;
  vsheetOpen(false);
  const bg = document.createElement("div");
  bg.className = "drawer-bg";
  bg.id = "drawer-bg";
  bg.setAttribute("role", "dialog");
  bg.setAttribute("aria-modal", "true");
  bg.setAttribute("aria-label", "Menu");
  bg.innerHTML = drawerHtml();
  bg.addEventListener("click", function (ev) {
    if (ev.target === bg) drawerOpen(false);
  });
  document.body.appendChild(bg);
}
function body(d, v) {
  if (ui.tab === "settings") return pSettings(d, v);
  if (!v && ui.tab !== "database") return pFiles(d, v);
  if (d.err && ui.tab !== "files" && ui.tab !== "database")
    return (
      '<div class="notice bad">Could not read this village\'s latest export: ' +
      esc(d.err) +
      ". Import a fresh export in Data.</div>" +
      pFiles(d, v)
    );
  switch (ui.tab) {
    case "home":
      return pHome(d, v);
    case "items":
      return pItems(d, v);
    case "plan":
      return pPlan(d, v);
    case "calendar":
      return pCalendar(d, v);
    case "reminders":
      return pReminders(d, v);
    case "tools":
      return pTools(d, v);
    case "database":
      return pDatabase(d, v);
    case "files":
      return pFiles(d, v);
  }
  return "";
}
