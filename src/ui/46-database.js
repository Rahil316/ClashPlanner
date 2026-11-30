// ---------- Database ----------
function pDatabase(d, v) {
  const views = [
    ["health", "Data health"],
    ["map", "Key map"],
    ["edit", "Edit entries"],
  ];
  if (ui.dbView && !ui.sub.database) ui.sub.database = ui.dbView;
  ui.dbView = sub("database", views);
  let h =
    subtabs("database", views) +
    '<section class="panel"><header><h1>Database</h1><span class="sub">' +
    esc(BASE.source) +
    " · version " +
    esc(BASE.version) +
    "</span></header></section>";
  if (ui.dbView === "map") return h + pKeyMap(d, v);
  if (ui.dbView === "edit") return h + pDbEdit(d, v);
  return h + pHealth(d, v);
}
function sevPill(sev) {
  return (
    '<span class="pill ' +
    (sev === "error" ? "warn" : sev === "warn" ? "run" : "") +
    '">' +
    (sev === "error" ? "error" : sev === "warn" ? "warning" : "info") +
    "</span>"
  );
}
function issueLi(x) {
  return (
    '<div class="li">' +
    sevPill(x.sev) +
    '<div><div class="t">' +
    esc(x.name) +
    '</div><div class="s">' +
    esc(x.msg) +
    "</div></div>" +
    (x.id && x.kind !== "finished" && d0().db.ent(x.id)
      ? '<button class="btn sm" data-act="editDb" data-id="' +
        esc(x.id) +
        '">Fix</button>'
      : "<span></span>") +
    "</div>"
  );
}
function d0() {
  return derive();
}
function allUnknown(d) {
  const all = {};
  Object.values(APP.villages).forEach(function (vv) {
    try {
      const st = CP.parseExport(vv.snaps[vv.snaps.length - 1].raw, d.db);
      st.unknown.forEach(function (u) {
        all[u.id] = Object.assign({ villages: [] }, all[u.id] || u);
        all[u.id].villages.push(vv.name);
      });
    } catch (e) {}
  });
  return all;
}
function pHealth(d, v) {
  // Broken entries first (bad values, often from an edit), then what is missing.
  const gaps = CP.validateDB(d.db).concat(CP.dbGaps(d.db));
  const warns = d.state
    ? CP.villageWarnings(d.state, d.sum, d.db, d.sch, v.manual)
    : [];
  const unk = allUnknown(d);
  const cnt = function (arr, sev) {
    return arr.filter(function (x) {
      return x.sev === sev;
    }).length;
  };
  let h =
    '<section class="panel"><header><h2>Summary</h2><span class="sub">' +
    esc(v ? v.name : "") +
    '</span></header><div class="kpis">' +
    kpi(
      "Missing keys",
      Object.keys(unk).length,
      "IDs in your exports with no entry",
    ) +
    kpi(
      "Village warnings",
      cnt(warns, "error") + cnt(warns, "warn"),
      cnt(warns, "info") + " more notes",
    ) +
    kpi(
      "Database gaps",
      cnt(gaps, "error") + cnt(gaps, "warn"),
      "missing costs, times or levels",
    ) +
    kpi(
      "Database notes",
      cnt(gaps, "info"),
      "TH19 coverage, unverified entries",
    ) +
    "</div></section>";
  // missing keys
  h +=
    '<section class="panel"><header><h2>Missing keys</h2><span class="sub">name them so they count</span></header>';
  const keys = Object.values(unk);
  h += keys.length
    ? '<div class="list">' +
      keys
        .map(function (u) {
          const nm = APP.ov.names[u.id] || {};
          const k = String(u.id).replace(/\W/g, "");
          return (
            '<div class="li" style="grid-template-columns:1fr"><div class="row"><span class="pill warn">#' +
            esc(u.id) +
            '</span><span class="small muted">' +
            esc(u.sec) +
            " · L" +
            esc(u.lvl || "?") +
            " · in " +
            esc(u.villages.join(", ")) +
            '</span></div><div class="fields"><label class="f"><span>Name</span><input type="text" id="nm-' +
            k +
            '" value="' +
            esc(nm.n || "") +
            '" placeholder="e.g. Squad Barracks"></label><label class="f"><span>Type</span><select id="nc-' +
            k +
            '">' +
            CP.CAT_ORDER.map(function (c) {
              return (
                '<option value="' +
                c +
                '"' +
                ((nm.c || guessCat(u.sec)) === c ? " selected" : "") +
                ">" +
                esc(CP.CAT_LABEL[c]) +
                "</option>"
              );
            }).join("") +
            '</select></label></div><div class="row"><button class="btn sm primary" data-act="saveName" data-id="' +
            esc(u.id) +
            '" data-sec="' +
            esc(u.sec || "") +
            '">Save name</button></div></div>'
          );
        })
        .join("") +
      "</div>"
    : '<p class="muted small">Every ID in your exports has an entry.</p>';
  const named = Object.keys(APP.ov.names);
  if (named.length)
    h +=
      "<details><summary>Names you gave (" +
      named.length +
      ')</summary><div class="list">' +
      named
        .map(function (id) {
          const nm = APP.ov.names[id];
          return (
            '<div class="li"><span class="pill">#' +
            esc(id) +
            '</span><div><div class="t">' +
            esc(nm.n) +
            '</div><div class="s">' +
            esc(CP.CAT_LABEL[nm.c] || nm.c) +
            '</div></div><button class="btn sm danger" data-act="unName" data-id="' +
            esc(id) +
            '">Remove</button></div>'
          );
        })
        .join("") +
      "</div></details>";
  h += "</section>";
  // village warnings
  h +=
    '<section class="panel"><header><h2>Warnings for ' +
    esc(v ? v.name : "this village") +
    '</h2><span class="sub">from the latest export</span></header><div class="list">' +
    (warns.length
      ? warns.map(issueLi).join("")
      : '<p class="muted small">No warnings.</p>') +
    "</div></section>";
  // database gaps grouped
  // Every kind dbGaps and validateDB return must be here, or it is counted but never listed.
  const kinds = {
    invalid: "Broken entries",
    "no-levels": "Entries with no levels",
    cost: "Missing costs",
    time: "Missing times",
    gap: "Missing levels",
    unverified: "Unverified entries",
    th19: "No TH19 levels yet",
    count: "No TH19 building count",
  };
  const groups = {};
  gaps.forEach(function (g) {
    (groups[g.kind] = groups[g.kind] || []).push(g);
  });
  h +=
    '<section class="panel"><header><h2>Database gaps</h2><span class="sub">' +
    gaps.length +
    " items</span></header>" +
    Object.keys(kinds)
      .filter(function (k) {
        return groups[k];
      })
      .map(function (k) {
        const arr = groups[k];
        return (
          "<details" +
          (arr[0].sev !== "info" ? " open" : "") +
          "><summary>" +
          esc(kinds[k]) +
          " (" +
          arr.length +
          ')</summary><div class="list">' +
          arr.map(issueLi).join("") +
          "</div></details>"
        );
      })
      .join("") +
    '<p class="small muted">Costs and times come from the game’s own data (as of ' +
    esc(BASE.version) +
    "). If your in-game timer differs, correct the level with Fix or in Edit entries.</p></section>";
  return h;
}
function pKeyMap(d, v) {
  const rows0 = CP.keyMap(d.db, d.state, APP.ov);
  const f = ui.mapF;
  const q = (ui.mapQ || "").toLowerCase();
  const rows = rows0.filter(function (r) {
    if (ui.mapV !== "all" && r.v !== ui.mapV) return false;
    if (f === "mine" && !r.have) return false;
    if (f === "edited" && !r.edited) return false;
    if (f === "named" && r.src !== "named by you" && r.src !== "added")
      return false;
    if (f === "unv" && r.src !== "release notes") return false;
    if (f === "missing" && r.src !== "missing") return false;
    if (
      q &&
      r.name.toLowerCase().indexOf(q) < 0 &&
      r.key.indexOf(q) < 0 &&
      (CP.CAT_LABEL[r.cat] || "").toLowerCase().indexOf(q) < 0
    )
      return false;
    return true;
  });
  const fl = [
    ["all", "All"],
    ["mine", "In this village"],
    ["edited", "Edited"],
    ["named", "Named by you"],
    ["unv", "Unverified"],
    ["missing", "Missing"],
  ];
  let h =
    '<section class="panel"><header><h2>Key map</h2><span class="sub">' +
    rows.length +
    " of " +
    rows0.length +
    " keys</span></header>" +
    '<p class="small muted">Every export ID (the "data" number) and the entry it maps to. "Yours" shows the levels in ' +
    esc(v ? v.name : "this village") +
    "'s latest export.</p>" +
    '<div class="chips" role="group" aria-label="Filter keys">' +
    fl
      .map(function (x) {
        return (
          '<button class="chip" data-act="mapF" data-v="' +
          x[0] +
          '" aria-pressed="' +
          (f === x[0]) +
          '">' +
          x[1] +
          "</button>"
        );
      })
      .join("") +
    "</div>" +
    '<div class="row"><input type="text" id="map-q" data-input="mapQ" placeholder="Search name, key or type" value="' +
    esc(ui.mapQ || "") +
    '" aria-label="Search keys"><div class="chips" role="group" aria-label="Village">' +
    [
      ["all", "Both"],
      ["h", "Home"],
      ["b", "Builder Base"],
    ]
      .map(function (x) {
        return (
          '<button class="chip" data-act="mapV" data-v="' +
          x[0] +
          '" aria-pressed="' +
          (ui.mapV === x[0]) +
          '">' +
          x[1] +
          "</button>"
        );
      })
      .join("") +
    "</div></div>" +
    '<div class="tablewrap"><table><thead><tr><th class="n">Key</th><th>Entity</th><th class="n">Levels</th><th class="n">Yours</th><th>Source</th><th></th></tr></thead><tbody>' +
    rows
      .map(function (r) {
        const srcCls =
          r.src === "missing" ? "warn" : r.src === "built-in" ? "" : "run";
        return (
          '<tr><td class="n tiny">' +
          esc(r.key) +
          "</td><td>" +
          esc(r.name) +
          '<div class="muted tiny">' +
          esc(CP.CAT_LABEL[r.cat] || r.cat) +
          " · " +
          (r.v === "b" ? "Builder Base" : "Home") +
          (r.sec ? ' · export "' + esc(r.sec) + '"' : "") +
          '</div></td><td class="n">' +
          (r.levels
            ? r.levels + (r.top !== r.levels ? " (to " + r.top + ")" : "")
            : "—") +
          '</td><td class="n">' +
          (r.have
            ? esc(Array.from(new Set(r.have)).join(", "))
            : '<span class="muted">—</span>') +
          '</td><td><span class="pill ' +
          srcCls +
          '">' +
          esc(r.src) +
          "</span>" +
          (r.edited ? ' <span class="pill run">edited</span>' : "") +
          "</td><td>" +
          (r.src === "missing"
            ? '<button class="btn sm" data-act="dbView" data-v="health">Name it</button>'
            : '<button class="btn sm" data-act="editDb" data-id="' +
              esc(r.id) +
              '">Edit</button>') +
          "</td></tr>"
        );
      })
      .join("") +
    "</tbody></table></div></section>";
  return h;
}
function pDbEdit(d, v) {
  let h =
    '<section class="panel"><header><h2>Edit entries</h2></header>' +
    '<details><summary>What was corrected already</summary><ul class="small">' +
    BASE.notes
      .map(function (n) {
        return "<li>" + esc(n) + "</li>";
      })
      .join("") +
    "</ul></details>" +
    '<p class="small muted">Your edits are saved separately from the built-in data and go into your backup. Edited levels are highlighted.</p>' +
    '<input type="text" id="db-q" data-input="dbQ" placeholder="Search, e.g. Inferno" value="' +
    esc(ui.dbQ) +
    '" aria-label="Search the database">';
  const q = ui.dbQ.toLowerCase();
  const ents = d.db
    .all()
    .filter(function (e) {
      return e.c !== "crafted" && (!q || e.n.toLowerCase().indexOf(q) >= 0);
    })
    .sort(function (a, b) {
      return a.n.localeCompare(b.n);
    })
    .slice(0, q ? 40 : 0);
  if (ents.length)
    h +=
      '<div class="list">' +
      ents
        .map(function (e) {
          return (
            '<div class="li"><span class="pill">' +
            (e.v === "b" ? "BB" : "Home") +
            '</span><div><div class="t">' +
            esc(e.n) +
            (e.hasOv ? ' <span class="pill run">edited</span>' : "") +
            '</div><div class="s">' +
            esc(CP.CAT_LABEL[e.c] || e.c) +
            " · " +
            e.L.length +
            " levels · key " +
            esc(String(e.id).split(":")[0]) +
            '</div></div><button class="btn sm" data-act="editDb" data-id="' +
            esc(e.id) +
            '">Edit</button></div>'
          );
        })
        .join("") +
      "</div>";
  else if (q) h += '<p class="muted">No match.</p>';
  else
    h +=
      '<p class="muted small">Type a name to find an entry, or open one from Upgrades or the Key map.</p>';
  return h + "</section>";
}
function guessCat(sec) {
  return (
    {
      buildings: "army",
      traps: "trap",
      units: "troop",
      siege_machines: "siege",
      spells: "spell",
      heroes: "hero",
      pets: "pet",
      equipment: "equipment",
      helpers: "helper",
      buildings2: "other",
      units2: "troop",
    }[sec] || "unknown"
  );
}
function editDb(id) {
  const d = derive();
  const e = d.db.ent(id);
  if (!e) return;
  let h =
    "<header><h2>Edit " +
    esc(e.n) +
    '</h2><button class="btn sm" data-act="closeSheet">Close</button></header>' +
    '<p class="small muted">Type time as 7d, 10d 12h or 9.5 (days). Cost as 18.5M or 250K. Blank keeps the built-in value.</p>';
  const isEq = e.c === "equipment";
  h +=
    '<div class="tablewrap"><table><thead><tr><th class="n">Lvl</th><th>' +
    (isEq ? "Ore (built-in)" : "Cost") +
    "</th><th>Time</th><th>TH</th><th></th></tr></thead><tbody>" +
    e.L.map(function (r) {
      const k = r[0];
      return (
        "<tr" +
        (r.ov ? ' class="ov"' : "") +
        '><td class="n">' +
        k +
        "</td><td>" +
        (isEq
          ? esc(r[1].map(CP.fmtNum).join(" / "))
          : '<input type="text" id="ed-c-' +
            k +
            '" value="' +
            esc(r[1] === null ? "" : CP.fmtNum(r[1])) +
            '" aria-label="Cost level ' +
            k +
            '">') +
        '</td><td><input type="text" id="ed-t-' +
        k +
        '" value="' +
        esc(r[3] === null ? "" : CP.fmtDur(r[3])) +
        '" aria-label="Time level ' +
        k +
        '"></td><td><input type="number" id="ed-th-' +
        k +
        '" value="' +
        esc(
          (r[4] || {}).t !== undefined
            ? r[4].t
            : (r[4] || {}).b !== undefined
              ? r[4].b
              : "",
        ) +
        '" aria-label="Town Hall for level ' +
        k +
        '" style="width:64px"></td><td class="small muted">' +
        esc(CP.RES_LABEL[r[2]] || r[2] || "") +
        "</td></tr>"
      );
    }).join("") +
    "</tbody></table></div>" +
    '<div class="row"><button class="btn primary" data-act="saveDb" data-id="' +
    esc(id) +
    '">Save changes</button><button class="btn" data-act="addLevel" data-id="' +
    esc(id) +
    '">Add a level</button>' +
    (APP.ov.lv[id]
      ? '<button class="btn danger" data-act="resetDb" data-id="' +
        esc(id) +
        '">Undo my edits</button>'
      : "") +
    "</div>";
  sheet(h);
}
