// ---------- Items ----------
function pItems(d, v) {
  ui.itemsV = sub("items", [["h"], ["b"]]) === "b" ? "b" : "h";
  // Game order, plus any category the order list doesn't name (e.g. guardian, crafted) so no row is left out.
  const order = CP.CAT_ORDER.concat(
    d.sum.rows
      .map(function (r) {
        return r.cat;
      })
      .filter(function (c, i, a) {
        return CP.CAT_ORDER.indexOf(c) < 0 && a.indexOf(c) === i;
      }),
  );
  const cats = ["all"].concat(
    order.filter(function (c) {
      return d.sum.rows.some(function (r) {
        return r.cat === c && r.v === ui.itemsV;
      });
    }),
  );
  let rows = d.sum.rows.filter(function (r) {
    return r.v === ui.itemsV;
  });
  if (ui.itemsCat !== "all")
    rows = rows.filter(function (r) {
      return r.cat === ui.itemsCat;
    });
  const isMax = function (r) {
    return r.cap && !r.missing && r.behind === 0;
  };
  rows = rows.filter(function (r) {
    switch (ui.status) {
      case "notmax":
        return (
          r.behind > 0 ||
          (r.missing && !r.locked) ||
          r.running.length ||
          r.cat === "unknown"
        );
      case "running":
        return r.running.length > 0;
      case "maxed":
        return isMax(r) && !r.running.length;
      case "missing":
        return (
          (r.missing && !r.locked) ||
          r.unknownCost ||
          r.unv ||
          r.cat === "unknown"
        );
      default:
        return true;
    }
  });
  if (ui.q) {
    const q = ui.q.toLowerCase();
    rows = rows.filter(function (r) {
      return r.name.toLowerCase().indexOf(q) >= 0;
    });
  }
  const costNum = function (r) {
    const c = r.cost || {};
    return r.cat === "equipment"
      ? (c.starry || 0) * 1000 + (c.glowy || 0) * 10 + (c.shiny || 0) / 100
      : Object.keys(c).reduce(function (s2, k) {
          return s2 + (k === "D" ? c[k] * 100 : c[k]);
        }, 0);
  };
  const keyFn = {
    name: function (r) {
      return r.name.toLowerCase();
    },
    behind: function (r) {
      return r.behind;
    },
    time: function (r) {
      return r.secs;
    },
    cost: costNum,
    pct: function (r) {
      return r.sumMax ? r.sumL / r.sumMax : 1;
    },
    cat: function (r) {
      return CP.CAT_ORDER.indexOf(r.cat) * 1000;
    },
  }[ui.sortKey];
  if (keyFn)
    rows = rows.slice().sort(function (a, b) {
      const x = keyFn(a),
        y = keyFn(b);
      return (
        (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name)) * ui.sortDir
      );
    });
  const sortOpts = [
    ["default", "Default order"],
    ["name", "Name"],
    ["behind", "Levels behind"],
    ["time", "Time left"],
    ["cost", "Cost left"],
    ["pct", "% done"],
  ];
  const statusOpts = [
    ["notmax", "Not maxed"],
    ["all", "All"],
    ["running", "Upgrading or researching"],
    ["maxed", "Maxed"],
    ["missing", "Needs data"],
  ];
  const th = function (label, key, cls) {
    const on = ui.sortKey === key;
    return (
      "<th" +
      (cls ? ' class="' + cls + '"' : "") +
      '><button class="thsort" data-act="sortBy" data-v="' +
      key +
      '" aria-label="Sort by ' +
      esc(label) +
      '">' +
      esc(label) +
      (on ? (ui.sortDir > 0 ? " ▲" : " ▼") : "") +
      "</button></th>"
    );
  };
  const grouped = ui.itemsGroup;
  // The category line under each name is shown unless every row in the table has the same category.
  const table = function (list) {
    const oneCat = list.every(function (r) {
      return r.cat === list[0].cat;
    });
    return (
      '<div class="tablewrap"><table><thead><tr>' +
      th("Item", "name") +
      "<th>Levels</th>" +
      th("% done", "pct", "n") +
      th("Behind", "behind", "n") +
      th("Cost left", "cost", "n") +
      th("Time left", "time", "n") +
      "</tr></thead><tbody>" +
      list
        .map(function (r) {
          return itemRow(r, grouped && oneCat);
        })
        .join("") +
      "</tbody></table></div>"
    );
  };
  let html =
    subtabs("items", [
      ["h", "Home village"],
      ["b", "Builder Base"],
    ]) +
    '<section class="panel"><header><h1>Upgrades</h1></header>' +
    '<div class="chips" role="group" aria-label="Category">' +
    cats
      .map(function (c) {
        return (
          '<button class="chip" data-act="itemsCat" data-v="' +
          c +
          '" aria-pressed="' +
          (ui.itemsCat === c) +
          '">' +
          esc(c === "all" ? "All" : CP.CAT_LABEL[c] || c) +
          "</button>"
        );
      })
      .join("") +
    "</div>" +
    '<div class="row"><input type="text" id="items-q" placeholder="Search" value="' +
    esc(ui.q) +
    '" data-input="itemsQ" aria-label="Search upgrades">' +
    '<label class="row small" for="items-status">Show <select id="items-status" data-change="status">' +
    statusOpts
      .map(function (o) {
        return (
          '<option value="' +
          o[0] +
          '"' +
          (ui.status === o[0] ? " selected" : "") +
          ">" +
          o[1] +
          "</option>"
        );
      })
      .join("") +
    "</select></label>" +
    '<label class="row small" for="items-sort">Sort <select id="items-sort" data-change="sortKey">' +
    sortOpts
      .map(function (o) {
        return (
          '<option value="' +
          o[0] +
          '"' +
          (ui.sortKey === o[0] ? " selected" : "") +
          ">" +
          o[1] +
          "</option>"
        );
      })
      .join("") +
    "</select></label>" +
    '<button class="btn sm" data-act="sortDir" aria-label="Reverse sort order">' +
    (ui.sortDir > 0 ? "↑ Low to high" : "↓ High to low") +
    "</button>" +
    '<label class="row small" for="items-group"><input type="checkbox" id="items-group" data-change="itemsGroup"' +
    (grouped ? " checked" : "") +
    "> Group by builder and lab</label></div>" +
    '<span class="muted small">' +
    rows.length +
    " shown · tap a row for levels · tap a column title to sort</span>";
  if (!grouped) return html + table(rows) + "</section>";
  html += "</section>";
  if (!rows.length)
    return (
      html +
      '<section class="panel"><p class="muted">Nothing matches.</p></section>'
    );
  // One section per place that does the work (Builders, Laboratory, Pet House, Blacksmith…), with the same
  // progress numbers as Home → Progress added up over its categories, plus when that queue finishes.
  const st = d.state;
  const hall = ui.itemsV === "b" ? st.bh : st.th;
  const P = hall
    ? CP.progressDetail(
        st,
        d.db,
        v.manual,
        ui.itemsV,
        hall,
        (+v.settings.unknownDays || 7) * CP.DAY,
      )
    : { cats: [] };
  const all = d.sum.rows.filter(function (r) {
    return r.v === ui.itemsV;
  });
  UPG_GROUPS[ui.itemsV].forEach(function (g) {
    const gid = g[0];
    const list = rows.filter(function (r) {
      return upgGroup(r) === gid;
    });
    if (!list.length) return;
    const k = ui.itemsV + ":" + gid;
    const open = !(ui.itemsShut && ui.itemsShut[k]);
    const gRows = all.filter(function (r) {
      return upgGroup(r) === gid;
    });
    const cost = {};
    gRows.forEach(function (r) {
      Object.keys(r.cost || {}).forEach(function (rk) {
        cost[rk] = (cost[rk] || 0) + (r.cost[rk] || 0);
      });
    });
    const agg = {
      tDone: 0,
      tTot: 0,
      sumL: 0,
      sumMax: 0,
      items: 0,
      maxed: 0,
      guessed: false,
    };
    P.cats.forEach(function (c) {
      if (upgGroup({ v: ui.itemsV, cat: c.cat }) !== gid) return;
      agg.tDone += c.tDone;
      agg.tTot += c.tTot;
      agg.sumL += c.sumL;
      agg.sumMax += c.sumMax;
      agg.guessed = agg.guessed || c.guessed;
      agg.items += c.items.length;
      agg.maxed += c.items.filter(function (it) {
        return it.pct >= 100;
      }).length;
    });
    const has = agg.tTot || agg.sumMax;
    const pct = agg.tTot
      ? Math.round((1000 * agg.tDone) / agg.tTot) / 10
      : agg.sumMax
        ? Math.round((1000 * agg.sumL) / agg.sumMax) / 10
        : 0;
    const stats = [];
    stats.push(
      agg.items
        ? agg.maxed + " of " + agg.items + " maxed"
        : gRows.length + " item" + (gRows.length > 1 ? "s" : ""),
    );
    // Running jobs, not items: three Inferno Towers upgrading at once are three builders. Same count as Home → Running.
    const nowMs = Date.now();
    const busy = g[2]
      ? d.sch.tasks.filter(function (t) {
          return t.running && t.lane === g[2] && t.end > nowMs;
        }).length
      : gRows.reduce(function (n, r) {
          return n + r.running.length;
        }, 0);
    if (busy) stats.push(busy + " " + jobWord(g[2]));
    if (agg.tTot > agg.tDone)
      stats.push(
        durShort(agg.tTot - agg.tDone) +
          " left" +
          (agg.guessed ? " (some guessed)" : ""),
      );
    if (g[2] && d.sch.laneEnd[g[2]])
      stats.push("queue done " + day(d.sch.laneEnd[g[2]]));
    if (list.length !== gRows.length) stats.push(list.length + " shown");
    const costTxt = costStr(cost);
    html +=
      '<section class="panel ugrp' +
      (g[2] ? " lane-" + g[2] : "") +
      '"><button class="bar pbar" data-act="itemsGrp" data-k="' +
      esc(k) +
      '" aria-expanded="' +
      open +
      '">' +
      catIcon(g[3], "sm") +
      '<span class="pl">' +
      esc(g[1]) +
      ' <span class="tiny muted">' +
      esc(stats.join(" · ")) +
      (costTxt !== "—" ? " · " + costTxt : "") +
      "</span></span>" +
      (has
        ? '<div class="track"><div class="fill' +
          (pct < 70 ? " lo" : "") +
          '" style="width:' +
          pct +
          '%"></div></div><span class="v">' +
          pct.toFixed(1) +
          "%</span>"
        : '<span class="v"></span>') +
      '<span class="chev" aria-hidden="true">›</span></button>' +
      (open ? table(list) : "") +
      "</section>";
  });
  return html;
}
// Upgrades page groups: [id, label, schedule lane (for queue end and wording), icon]. Walls take a builder too.
const UPG_GROUPS = {
  h: [
    ["builder", "Builders", "builder", "townhall"],
    ["lab", "Laboratory", "lab", "spell"],
    ["pet", "Pet House", "pet", "pet"],
    ["smith", "Blacksmith", "", "equipment"],
    ["helper", "Helpers", "", "helper"],
    ["other", "Other", "", "other"],
  ],
  b: [
    ["bb", "Builder Base builders", "bb", "townhall"],
    ["bblab", "Star Laboratory", "bblab", "troop"],
    ["other", "Other", "", "other"],
  ],
};
const UPG_BUILD = {
  townhall: 1,
  army: 1,
  defense: 1,
  trap: 1,
  resource: 1,
  other: 1,
  wall: 1,
  hero: 1,
  guardian: 1,
};
function upgGroup(r) {
  if (r.v === "b")
    return r.cat === "troop" ? "bblab" : UPG_BUILD[r.cat] ? "bb" : "other";
  if (UPG_BUILD[r.cat]) return "builder";
  return (
    {
      troop: "lab",
      spell: "lab",
      siege: "lab",
      pet: "pet",
      equipment: "smith",
      helper: "helper",
    }[r.cat] || "other"
  );
}
function itemRow(r, hideCat) {
  const cnt =
    r.countCap !== null && r.countCap !== undefined
      ? ' <span class="muted tiny">' +
        r.have +
        "/" +
        (r.countAfterMerges !== undefined ? r.countAfterMerges : r.countCap) +
        "</span>"
      : "";
  return (
    '<tr class="click" data-act="openItem" data-id="' +
    esc(r.id) +
    '"><td>' +
    esc(r.name) +
    cnt +
    (r.unv ? ' <span class="pill warn">unverified</span>' : "") +
    (r.unknownCost ? ' <span class="pill warn">missing data</span>' : "") +
    (r.cat === "equipment" ? tierPill(r.id) : "") +
    (hideCat
      ? ""
      : '<div class="muted tiny">' +
        esc(CP.CAT_LABEL[r.cat] || r.cat) +
        "</div>") +
    "</td><td>" +
    levelsStr(r) +
    (r.cap ? ' <span class="muted tiny">max ' + r.cap + "</span>" : "") +
    '</td><td class="n">' +
    (r.locked || !r.sumMax
      ? "—"
      : Math.floor((100 * r.sumL) / r.sumMax) + "%") +
    '</td><td class="n">' +
    (r.behind ||
      (r.cap && !r.missing ? '<span class="pill max">max</span>' : "")) +
    '</td><td class="n">' +
    costStr(r.cost) +
    '</td><td class="n">' +
    (r.secs ? CP.fmtDur(r.secs) : "—") +
    "</td></tr>"
  );
}
function openItem(id) {
  const d = derive();
  const r = d.sum.rows.find(function (x) {
    return x.id === id;
  });
  if (!r) return;
  const e = r.e;
  const v = V();
  let h =
    "<header><h2>" +
    esc(r.name) +
    '</h2><button class="btn sm" data-act="closeSheet">Close</button></header>';
  h +=
    '<div class="row">' +
    levelsStr(r) +
    ' <span class="muted small">TH' +
    d.state.th +
    " max: L" +
    (r.cap || "?") +
    "</span></div>";
  if (e && e.L.length) {
    h +=
      '<div class="tablewrap"><table><thead><tr><th class="n">Level</th><th class="n">Cost</th><th class="n">Time</th><th>Needs</th></tr></thead><tbody>' +
      e.L.map(function (row) {
        const cur = r.entries.some(function (x) {
          return x.lvl === row[0];
        });
        const need = Object.keys(row[4] || {})
          .map(function (k) {
            return (
              ({
                t: "TH",
                l: "Lab",
                h: "Hero Hall",
                p: "Pet House",
                s: "Blacksmith",
                b: "BH",
                sl: "Star Lab",
                ss: "Sparky",
              }[k] || k) +
              " " +
              row[4][k]
            );
          })
          .join(", ");
        const cost = Array.isArray(row[1])
          ? ["shiny", "glowy", "starry"]
              .map(function (k, j) {
                return row[1][j] ? amt(row[1][j], k) : "";
              })
              .join(" ")
          : row[1] === null
            ? "?"
            : amt(row[1], row[2]);
        return (
          "<tr" +
          (row.ov ? ' class="ov"' : "") +
          '><td class="n">' +
          row[0] +
          (cur ? " ◂" : "") +
          (row[0] > r.cap ? ' <span class="muted tiny">later TH</span>' : "") +
          '</td><td class="n">' +
          cost +
          '</td><td class="n">' +
          CP.fmtDur(row[3]) +
          '</td><td class="small">' +
          esc(need) +
          "</td></tr>"
        );
      }).join("") +
      "</tbody></table></div>";
  }
  const lane = {
    hero: "builder",
    defense: "builder",
    trap: "builder",
    army: "builder",
    resource: "builder",
    other: "builder",
    troop: "lab",
    spell: "lab",
    siege: "lab",
    pet: "pet",
    equipment: "ore",
  }[r.cat];
  const laneKey = r.v === "b" ? (r.cat === "troop" ? "bblab" : "bb") : lane;
  h +=
    '<div class="row">' +
    (laneKey
      ? '<button class="btn primary" data-act="prioTop" data-lane="' +
        laneKey +
        '" data-id="' +
        esc(r.id) +
        '">Move to top of ' +
        esc(LANE_LABEL[laneKey] || "Ore") +
        " queue</button>"
      : "") +
    '<button class="btn" data-act="editDb" data-id="' +
    esc(r.id) +
    '">Correct database values</button></div>';
  const m = v.manual[r.id] || {};
  h +=
    '<details><summary>Set level by hand</summary><p class="small muted">Use this when the export is missing or wrong for this item. Leave blank to use the export.</p><div class="fields"><label class="f"><span>Level</span><input type="number" id="man-lvl" value="' +
    esc(m.lvl !== undefined ? m.lvl : "") +
    '"></label><label class="f"><span>Count</span><input type="number" id="man-cnt" value="' +
    esc(m.cnt || "") +
    '"></label></div><div class="row"><button class="btn" data-act="saveManual" data-id="' +
    esc(r.id) +
    '">Save level</button><button class="btn" data-act="clearManual" data-id="' +
    esc(r.id) +
    '">Use export</button></div></details>';
  sheet(h);
}
