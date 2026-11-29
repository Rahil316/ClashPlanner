// ---------- Items ----------
function pItems(d, v) {
  ui.itemsV = sub("items", [["h"], ["b"]]) === "b" ? "b" : "h";
  // The hall itself isn't an upgrade to plan here (it sets the caps), so it's left out.
  const pool = d.sum.rows.filter(function (r) {
    return !UPG_HIDE[r.cat];
  });
  // Game order with merged categories (guardians with heroes, walls with traps), plus any category the order list
  // doesn't name (e.g. crafted) so no row is left out.
  const order = CP.CAT_ORDER.concat(
    pool.map(function (r) {
      return r.cat;
    }),
  )
    .filter(function (c) {
      return !UPG_HIDE[c];
    })
    .map(upgCatOf)
    .filter(function (c, i, a) {
      return a.indexOf(c) === i;
    });
  const cats = ["all"].concat(
    order.filter(function (c) {
      return pool.some(function (r) {
        return upgCat(r) === c && r.v === ui.itemsV;
      });
    }),
  );
  if (cats.indexOf(ui.itemsCat) < 0) ui.itemsCat = "all";
  if (!ui.itemsShut) ui.itemsShut = {};
  let rows = pool.filter(function (r) {
    return r.v === ui.itemsV;
  });
  if (ui.itemsCat !== "all")
    rows = rows.filter(function (r) {
      return upgCat(r) === ui.itemsCat;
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
  const rank = prioRank(d);
  const keyFn = {
    prio: function (r) {
      return rank[r.id] !== undefined ? rank[r.id] : Infinity;
    },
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
    ["prio", "Upgrade priority"],
    ["game", "Game order"],
    ["name", "Name"],
    ["behind", "Levels behind"],
    ["time", "Time left"],
    ["cost", "Cost left"],
    ["pct", "% done"],
  ];
  const statusOpts = [
    ["notmax", "Not maxed"],
    ["all", "Everything"],
    ["running", "Upgrading now"],
    ["maxed", "Maxed"],
    ["missing", "Needs data"],
  ];
  const byOpts = [
    ["worker", "Builder and lab"],
    ["cat", "Category"],
    ["none", "No groups"],
  ];
  const catOpts = cats.map(function (c) {
    return [c, c === "all" ? "All" : upgCatLabel(c)];
  });
  const by = ui.itemsBy;
  const list = function (rs, hideCat) {
    return (
      '<div class="ulist">' +
      rs
        .map(function (r) {
          return itemRow(r, hideCat);
        })
        .join("") +
      "</div>"
    );
  };
  const oneCat = function (rs) {
    return rs.every(function (r) {
      return r.cat === rs[0].cat;
    });
  };
  let html =
    subtabs("items", [
      ["h", "Home village"],
      ["b", "Builder Base"],
    ]) +
    '<section class="panel ufilt"><header><h1>Upgrades</h1><span class="sub">' +
    rows.length +
    " shown</span></header>" +
    '<input type="search" id="items-q" placeholder="Search by name" value="' +
    esc(ui.q) +
    '" data-input="itemsQ" aria-label="Search upgrades">' +
    '<div class="selrow">' +
    selField("items-cat", "itemsCat", "Category", ui.itemsCat, catOpts) +
    selField("items-status", "status", "Show", ui.status, statusOpts) +
    selField("items-by", "itemsBy", "Group by", by, byOpts) +
    '<div class="f sortf">' +
    selField("items-sort", "sortKey", "Sort", ui.sortKey, sortOpts) +
    '<button class="btn icon" data-act="sortDir" aria-label="' +
    (ui.sortDir > 0
      ? "Low to high. Tap for high to low"
      : "High to low. Tap for low to high") +
    '" title="' +
    (ui.sortDir > 0 ? "Low to high" : "High to low") +
    '">' +
    (ui.sortDir > 0 ? "↑" : "↓") +
    "</button></div></div></section>";
  if (!rows.length)
    return (
      html +
      '<section class="panel"><p class="muted">Nothing matches. Try “Everything” under Show, or clear the search.</p></section>'
    );
  if (by === "none")
    return (
      html + '<section class="panel">' + list(rows, oneCat(rows)) + "</section>"
    );
  if (by === "cat") {
    order.forEach(function (c) {
      const rs = rows.filter(function (r) {
        return upgCat(r) === c;
      });
      if (!rs.length) return;
      const k = ui.itemsV + ":c:" + c;
      const open = !ui.itemsShut[k];
      const all = pool.filter(function (r) {
        return r.v === ui.itemsV && upgCat(r) === c;
      });
      const maxed = all.filter(function (r) {
        return r.cap && !r.missing && r.behind === 0;
      }).length;
      html += grpHtml(
        k,
        open,
        c,
        upgCatLabel(c),
        maxed +
          " of " +
          all.length +
          " maxed" +
          (rs.length !== all.length ? " · " + rs.length + " shown" : ""),
        null,
        "",
        open ? list(rs, oneCat(rs)) : "",
      );
    });
    return html;
  }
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
  const all = pool.filter(function (r) {
    return r.v === ui.itemsV;
  });
  UPG_GROUPS[ui.itemsV].forEach(function (g) {
    const gid = g[0];
    const rs = rows.filter(function (r) {
      return upgGroup(r) === gid;
    });
    if (!rs.length) return;
    const k = ui.itemsV + ":" + gid;
    const open = !ui.itemsShut[k];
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
      if (UPG_HIDE[c.cat]) return;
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
    const pct = agg.tTot
      ? Math.round((1000 * agg.tDone) / agg.tTot) / 10
      : agg.sumMax
        ? Math.round((1000 * agg.sumL) / agg.sumMax) / 10
        : null;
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
    if (rs.length !== gRows.length) stats.push(rs.length + " shown");
    const meta = [];
    if (agg.tTot > agg.tDone)
      meta.push(
        esc(
          durShort(agg.tTot - agg.tDone) +
            " of work left" +
            (agg.guessed ? " (some guessed)" : ""),
        ),
      );
    if (g[2] && d.sch.laneEnd[g[2]])
      meta.push(esc("queue done " + day(d.sch.laneEnd[g[2]])));
    const costTxt = costStr(cost);
    if (costTxt !== "—") meta.push(costTxt);
    html += grpHtml(
      k,
      open,
      g[3],
      g[1],
      stats.join(" · "),
      pct,
      meta.join(" · "),
      open ? list(rs, oneCat(rs)) : "",
      g[2],
    );
  });
  return html;
}
// A labelled dropdown (label above, select below), used for the filter rows.
function selField(id, ch, label, cur, opts) {
  return (
    '<label class="f" for="' +
    id +
    '"><span>' +
    esc(label) +
    '</span><select id="' +
    id +
    '" data-change="' +
    ch +
    '">' +
    opts
      .map(function (o) {
        return (
          '<option value="' +
          esc(o[0]) +
          '"' +
          (cur === o[0] ? " selected" : "") +
          ">" +
          esc(o[1]) +
          "</option>"
        );
      })
      .join("") +
    "</select></label>"
  );
}
// A collapsible group: icon, name with a short status line, % done (if known) and a bar; when open, a detail
// line (work left, queue end, cost) and the rows.
function grpHtml(k, open, ico, name, stats, pct, meta, body, lane) {
  return (
    '<section class="panel ugrp' +
    (lane ? " lane-" + lane : "") +
    '"><button class="ugh" data-act="itemsGrp" data-k="' +
    esc(k) +
    '" aria-expanded="' +
    open +
    '">' +
    catIcon(ico, "sm") +
    '<span class="ugt"><span class="ugn">' +
    esc(name) +
    '</span><span class="ugs">' +
    esc(stats) +
    "</span></span>" +
    (pct !== null
      ? '<span class="ugp">' + pct.toFixed(1) + "%</span>"
      : '<span class="ugp"></span>') +
    '<span class="chev" aria-hidden="true">›</span>' +
    (pct !== null
      ? '<span class="track"><span class="fill' +
        (pct < 70 ? " lo" : "") +
        '" style="width:' +
        pct +
        '%"></span></span>'
      : "") +
    "</button>" +
    (open && meta ? '<div class="ugm">' + meta + "</div>" : "") +
    body +
    "</section>"
  );
}
// Left out of the Upgrades page: the Town Hall and Builder Hall set the caps rather than being something to max.
const UPG_HIDE = { townhall: 1 };
// Categories shown together on the Upgrades page (filter and Group by → Category). Rows keep their own label.
const UPG_CAT_MERGE = { guardian: "hero", wall: "trap" };
const UPG_CAT_LABEL = { hero: "Heroes & guardians", trap: "Traps & walls" };
function upgCatOf(c) {
  return UPG_CAT_MERGE[c] || c;
}
function upgCat(r) {
  return upgCatOf(r.cat);
}
function upgCatLabel(c) {
  return UPG_CAT_LABEL[c] || CP.CAT_LABEL[c] || c;
}
// Upgrade priority: when the plan starts each item (running ones first, then by planned start), so the list
// reads in the same order as the Plan queues. Items not scheduled (e.g. equipment) follow their queue position.
function prioRank(d) {
  const rank = {};
  (d.sch ? d.sch.tasks : []).forEach(function (t) {
    if (rank[t.id] === undefined || t.start < rank[t.id]) rank[t.id] = t.start;
  });
  Object.keys(d.prio || {}).forEach(function (lane) {
    if (!Array.isArray(d.prio[lane])) return;
    d.prio[lane].forEach(function (p, i) {
      if (p && rank[p.id] === undefined) rank[p.id] = 1e15 + i;
    });
  });
  return rank;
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
// One upgrade as a card: name and count, % done on the right, the levels, then behind · cost · time.
function itemRow(r, hideCat) {
  const cnt =
    r.countCap !== null && r.countCap !== undefined
      ? ' <span class="muted">' +
        r.have +
        "/" +
        (r.countAfterMerges !== undefined ? r.countAfterMerges : r.countCap) +
        "</span>"
      : "";
  const maxed = r.cap && !r.missing && !r.behind;
  const info = [];
  if (!hideCat) info.push(esc(CP.CAT_LABEL[r.cat] || r.cat));
  if (r.behind) info.push(r.behind + " behind");
  const c = costStr(r.cost);
  if (c !== "—") info.push(c);
  if (r.secs) info.push(esc(CP.fmtDur(r.secs)));
  return (
    '<button class="urow' +
    (maxed ? " maxed" : "") +
    '" data-act="openItem" data-id="' +
    esc(r.id) +
    '"><span class="un">' +
    esc(r.name) +
    cnt +
    (r.unv ? ' <span class="pill warn">unverified</span>' : "") +
    (r.unknownCost ? ' <span class="pill warn">missing data</span>' : "") +
    (r.cat === "equipment" ? tierPill(r.id) : "") +
    '</span><span class="upc">' +
    (maxed
      ? '<span class="pill max">max</span>'
      : r.locked || !r.sumMax
        ? "—"
        : Math.floor((100 * r.sumL) / r.sumMax) + "%") +
    '</span><span class="ulv">' +
    levelsStr(r) +
    (r.cap && !maxed ? ' <span class="muted">→ max ' + r.cap + "</span>" : "") +
    "</span>" +
    (info.length ? '<span class="uin">' + info.join(" · ") + "</span>" : "") +
    "</button>"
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
        esc(LANE_LABEL[laneKey] || "Hero equipment") +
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
