// ---------- Tools ----------
// Tools opens on a list of cards; each tool is its own page with a back button. ui.sub.tools = "" is the list.
const TOOLS = [
  {
    id: "equip",
    name: "Hero equipment",
    desc: "Best pair for each hero, what to spend ore on, and what to unlock next.",
    icon: CAT_ICON.equipment,
  },
  {
    id: "books",
    name: "Where to use a book",
    desc: "Which upgrade a book or hammer saves the most time on.",
    icon: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 1h13v-3M9 7h6"/>',
  },
  {
    id: "report",
    name: "Progress report",
    desc: "What finished and what started between two of your exports.",
    icon: '<path d="M4 20V4M4 20h16"/><path d="M8 16l4-5 3 3 5-6"/>',
    need: function (v) {
      return v.snaps.length > 1;
    },
  },
  {
    id: "walls",
    name: "Wall calculator",
    desc: "Gold and Elixir left for walls, in storage refills and Wall Rings.",
    icon: CAT_ICON.wall,
  },
  {
    id: "items",
    name: "Magic items",
    desc: "Count your potions, books, hammers and rings. The export doesn't include them.",
    icon: CAT_ICON.spell,
  },
  {
    id: "helpers",
    name: "Helpers",
    desc: "Helper levels and what it costs to max them.",
    icon: CAT_ICON.helper,
  },
  {
    id: "crafted",
    name: "Crafted defenses",
    desc: "Module levels of your Crafting Station defenses.",
    icon: CAT_ICON.crafted,
  },
];
function toolsOn(v) {
  return TOOLS.filter(function (t) {
    return !t.need || t.need(v);
  });
}
function toolsList(v) {
  return (
    '<div class="toolgrid">' +
    toolsOn(v)
      .map(function (t) {
        return (
          '<button class="toolcard" data-act="sub" data-page="tools" data-v="' +
          t.id +
          '"><span class="cico">' +
          icon(t.icon) +
          '</span><span><span class="t">' +
          esc(t.name) +
          '</span><span class="s">' +
          esc(t.desc) +
          '</span></span><span class="chev" aria-hidden="true">' +
          icon('<path d="M9 6l6 6-6 6"/>') +
          "</span></button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function toolHead(t) {
  return (
    '<div class="pagehead"><button class="btn sm back" data-act="sub" data-page="tools" data-v="" aria-label="Back to all tools">' +
    icon('<path d="M15 6l-6 6 6 6"/>') +
    "<span>Tools</span></button><h1>" +
    esc(t.name) +
    "</h1></div>"
  );
}
function pTools(d, v) {
  const tool = toolsOn(v).find(function (t) {
    return t.id === ui.sub.tools;
  });
  if (!tool) return toolsList(v);
  const tcur = tool.id;
  if (tcur === "equip") return toolHead(tool) + equipHtml(d, v);
  let h = toolHead(tool) + '<div class="grid2">';
  // books
  const opts = CP.bookOptions(ui.toolBook, d.sum, d.settings);
  if (tcur === "books")
    h +=
      '<section class="panel"><header><h2>Where to use a book</h2></header><div class="chips">' +
      Object.keys(CP.BOOKS)
        .map(function (k) {
          return (
            '<button class="chip" data-act="toolBook" data-v="' +
            k +
            '" aria-pressed="' +
            (ui.toolBook === k) +
            '">' +
            esc(CP.BOOKS[k].label) +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      '<p class="small muted">A book finishes the time left. Biggest saving first. Running = use now; next = start it, then book it; later = a longer step further up the levels.</p><div class="list">' +
      (opts.length
        ? opts
            .map(function (o) {
              return (
                '<div class="li"><span class="pill ' +
                (o.running ? "run" : "") +
                '">' +
                (o.running ? "running" : o.later ? "later" : "next") +
                '</span><div><div class="t">' +
                esc(o.name) +
                " " +
                o.from +
                " → " +
                o.to +
                '</div></div><div class="r">' +
                CP.fmtDur(o.secs) +
                "</div></div>"
              );
            })
            .join("")
        : '<p class="muted">Nothing left to use it on.</p>') +
      "</div></section>";
  // walls
  const s = v.settings;
  const w = CP.wallCalc(d.sum, d.db, {
    wallDiscount: (+s.wallPct || 100) / 100,
  });
  if (w && tcur === "walls")
    h +=
      '<section class="panel"><header><h2>Wall calculator</h2><span class="sub">to L' +
      w.cap +
      '</span></header><div class="fields">' +
      fld("Cost %", "wallPct", s.wallPct, "number", "75 = 25% off") +
      "</div>" +
      '<div class="kpis">' +
      kpi(
        "Gold/Elixir left",
        CP.fmtNum(w.total),
        w.per
          .map(function (p) {
            return p.cnt + "×L" + p.lvl;
          })
          .join(", "),
      ) +
      kpi(
        "Refills (both)",
        w.fillsBoth || "—",
        "one refill = " + CP.fmtNum(w.gold) + " + " + CP.fmtNum(w.elixir),
      ) +
      kpi("Refills (one)", w.fillsGold || "—", "Gold or Elixir only") +
      kpi(
        "Wall Rings",
        w.rings ? CP.fmtNum(w.rings) : "—",
        "if you used rings for everything",
      ) +
      "</div></section>";
  // progress report
  if (v.snaps.length > 1 && tcur === "report") {
    const n = v.snaps.length;
    const ia = ui.diffA === null ? n - 2 : ui.diffA,
      ib = ui.diffB === null ? n - 1 : ui.diffB;
    const so = function (sel) {
      return v.snaps
        .map(function (sn, i) {
          return (
            '<option value="' +
            i +
            '"' +
            (i === sel ? " selected" : "") +
            ">" +
            esc(when(sn.ts)) +
            "</option>"
          );
        })
        .join("");
    };
    let df2 = null;
    try {
      df2 = CP.diff(
        CP.parseExport(v.snaps[ia].raw, d.db),
        CP.parseExport(v.snaps[ib].raw, d.db),
        d.db,
      );
    } catch (e) {}
    h +=
      '<section class="panel"><header><h2>Progress report</h2></header><div class="row"><select id="diff-a" data-change="diffA" aria-label="From export">' +
      so(ia) +
      '</select><span>→</span><select id="diff-b" data-change="diffB" aria-label="To export">' +
      so(ib) +
      "</select></div>" +
      (df2 ? diffHtml(df2) : "") +
      "</section>";
  }
  // crafted + helpers
  const st = d.state;
  if (tcur === "crafted" && !st.crafting)
    h +=
      '<section class="panel"><p class="muted">No Crafting Station in this export.</p></section>';
  if (st.crafting && tcur === "crafted") {
    h +=
      '<section class="panel"><header><h2>Crafted defenses</h2><span class="sub">module levels</span></header><div class="tablewrap"><table><thead><tr><th>Defense</th><th>Modules</th></tr></thead><tbody>' +
      st.crafting
        .map(function (t) {
          const e = d.db.ent(t.data);
          const nm = e ? e.n : "#" + t.data;
          return (
            "<tr><td>" +
            esc(nm) +
            "</td><td>" +
            t.modules
              .map(function (m) {
                const me =
                  e && e.mods
                    ? e.mods.find(function (x) {
                        return x.id === m.data;
                      })
                    : null;
                return (
                  '<span class="pill">' +
                  esc(me ? me.n : "#" + m.data) +
                  " " +
                  m.lvl +
                  "/" +
                  (me ? me.L.length : "?") +
                  "</span>"
                );
              })
              .join(" ") +
            "</td></tr>"
          );
        })
        .join("") +
      "</tbody></table></div></section>";
  }
  const helpers = d.sum.rows.filter(function (r) {
    return r.cat === "helper";
  });
  if (!helpers.length && tcur === "helpers")
    h +=
      '<section class="panel"><p class="muted">No helpers in this export.</p></section>';
  if (helpers.length && tcur === "helpers")
    h +=
      '<section class="panel"><header><h2>Helpers</h2></header><div class="list">' +
      helpers
        .map(function (r) {
          return (
            '<div class="li"><span class="pill ' +
            (r.behind ? "" : "max") +
            '">L' +
            (r.entries[0] ? r.entries[0].lvl : 0) +
            "/" +
            r.cap +
            '</span><div class="t">' +
            esc(r.name) +
            '</div><div class="r small">' +
            (r.behind ? costStr(r.cost) : "max") +
            "</div></div>"
          );
        })
        .join("") +
      "</div></section>";
  // magic items inventory
  const inv = v.profile.items;
  const mi = [
    "Book of Building",
    "Book of Fighting",
    "Book of Spells",
    "Book of Heroes",
    "Book of Everything",
    "Hammer of Building",
    "Hammer of Fighting",
    "Hammer of Spells",
    "Hammer of Heroes",
    "Builder Potion",
    "Research Potion",
    "Pet Potion",
    "Hero Potion",
    "Wall Ring",
  ];
  if (tcur === "items")
    h +=
      '<section class="panel"><header><h2>Magic items</h2><span class="sub">your inventory (not in the export)</span></header><p class="small muted">Used a potion, book or hammer? <a href="#plan/magic" data-act="magicGo">Add it to Items in effect</a> so your timeline counts it (it also takes one off here).</p><div class="fields">' +
      mi
        .map(function (n) {
          const k = n.replace(/\W/g, "");
          return (
            '<label class="f"><span>' +
            esc(n) +
            '</span><input type="number" min="0" id="mi-' +
            k +
            '" data-mi="' +
            esc(n) +
            '" value="' +
            esc(inv[n] || "") +
            '"></label>'
          );
        })
        .join("") +
      "</div>" +
      boostEditHtml() +
      "</section>";
  return h + "</div>";
}
// Speed and length of each potion, used for every logged use. Game values by default; edited only here, tucked away.
function boostEditHtml() {
  const ov = APP.ov.magic || {};
  const keys = Object.keys(CP.MAGIC).filter(function (k) {
    const m = CP.MAGIC[k];
    return m.kind === "boost" && !m.pickLane;
  });
  const changed = keys.some(function (k) {
    return ov[k];
  });
  return (
    '<details class="boostedit"' +
    (changed ? " open" : "") +
    "><summary>Potion effects" +
    (changed ? ' <span class="pill run">edited</span>' : "") +
    '</summary><p class="small muted">The usual game values. Change one only if your game shows something else; it applies to every use you log. Clear a box to go back to the game value.</p><div class="fields">' +
    keys
      .map(function (k) {
        const m = CP.MAGIC[k],
          o = ov[k] || {};
        const inp = function (f, label, step) {
          return (
            '<label class="f"><span>' +
            esc(m.n) +
            " · " +
            label +
            '</span><input type="number" min="1" step="' +
            step +
            '" data-mfx="' +
            k +
            '" data-k="' +
            f +
            '" placeholder="' +
            m[f] +
            '" value="' +
            esc(o[f] || "") +
            '"></label>'
          );
        };
        return inp("x", "speed (×)", "0.5") + inp("mins", "minutes", "1");
      })
      .join("") +
    "</div></details>"
  );
}
