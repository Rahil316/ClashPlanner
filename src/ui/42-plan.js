// ---------- Plan ----------
function pPlan(d, v) {
  const s = v.settings;
  const lanes = [
    ["builder", "Builders"],
    ["lab", "Laboratory"],
    ["pet", "Pet House"],
    ["bb", "Builder Base"],
    ["bblab", "Star Lab"],
    ["ore", "Ore"],
  ];
  const fxOn =
    d.fx.used.filter(function (u) {
      return u.on;
    }).length + d.fx.auto.length;
  const cur = sub("plan", [["queue"], ["timeline"], ["magic"], ["rules"]]);
  let html = subtabs("plan", [
    ["queue", "Queue"],
    ["timeline", "Timeline"],
    ["magic", "Items used", fxOn || undefined],
    ["rules", "Rules"],
  ]);
  if (cur === "magic") return html + magicHtml(d, v);
  // Queue and Timeline work on one lane at a time, picked here (kept with the view).
  if (cur !== "rules")
    html +=
      '<div class="lanepick">' +
      selField(
        "plan-lane",
        "planLane",
        "Queue",
        ui.planLane,
        lanes.map(function (l) {
          return [
            l[0],
            l[1] +
              (l[0] !== "ore" && d.sch.laneEnd[l[0]]
                ? " · done " + day(d.sch.laneEnd[l[0]])
                : ""),
          ];
        }),
      ) +
      "</div>";
  if (cur === "queue") html += queueHtml(d, ui.planLane);
  else if (cur === "timeline") html += scheduleHtml(d, ui.planLane);
  else
    html +=
      '<section class="panel"><header><h2>When each queue finishes</h2><span class="sub">with the rules below</span></header><div class="list">' +
      ["builder", "lab", "pet", "bb", "bblab"]
        .filter(function (l) {
          return d.sch.laneEnd[l];
        })
        .map(function (l) {
          return (
            '<button class="li click" data-act="planQueue" data-lane="' +
            l +
            '"><div><div class="t">' +
            esc(LANE_LABEL[l]) +
            '</div></div><div class="r"><b>' +
            esc(day(d.sch.laneEnd[l])) +
            '</b><div class="s">' +
            esc(
              d.sch.laneEnd[l] > Date.now()
                ? "in " + durShort((d.sch.laneEnd[l] - Date.now()) / 1000)
                : "done",
            ) +
            "</div></div></button>"
          );
        })
        .join("") +
      "</div></section>" +
      '<section class="panel"><header><h2>Workers</h2></header><div class="fields">' +
      fld(
        "Home builders",
        "builders",
        s.builders || d.sch.builders,
        "number",
        "Including B.O.B",
      ) +
      fld(
        "Heroes at once",
        "maxHeroes",
        s.maxHeroes,
        "number",
        "2 keeps 4 free for war",
      ) +
      fld("Builder Base builders", "bbBuilders", s.bbBuilders, "number") +
      "</div></section>" +
      '<section class="panel"><header><h2>Speed</h2><span class="sub">% of the game time</span></header><div class="fields">' +
      fld(
        "Builders",
        "builderPct",
        s.builderPct,
        "number",
        "80 = Gold Pass 20%",
      ) +
      fld("Laboratory", "labPct", s.labPct, "number") +
      fld("Pet House", "petPct", s.petPct, "number") +
      "</div></section>" +
      '<section class="panel"><header><h2>Discount</h2></header><div class="fields">' +
      fld(
        "Cost %",
        "costPct",
        s.costPct,
        "number",
        "For upgrades started before the date below",
      ) +
      fld("Until", "discountUntil", s.discountUntil, "datetime-local") +
      "</div></section>" +
      '<section class="panel"><header><h2>Missing data</h2></header><div class="fields">' +
      fld(
        "Unknown time (days)",
        "unknownDays",
        s.unknownDays,
        "number",
        "Used when the database has no time for a level",
      ) +
      "</div></section>";
  return html;
}
function fld(label, key, val, type, hint) {
  return (
    '<label class="f"><span>' +
    esc(label) +
    '</span><input type="' +
    type +
    '" id="set-' +
    key +
    '" data-setting="' +
    key +
    '" value="' +
    esc(val === undefined || val === null ? "" : val) +
    '">' +
    (hint ? '<span class="tiny">' + esc(hint) + "</span>" : "") +
    "</label>"
  );
}
function queueHtml(d, lane) {
  const list = d.prio[lane] || [];
  const byId = {};
  d.sum.rows.forEach(function (r) {
    byId[r.id] = r;
  });
  const removed = (d.prio.removed || {})[lane] || [];
  const candidates = d.sum.rows.filter(function (r) {
    if (
      !r.cap ||
      list.some(function (p) {
        return p.id === r.id;
      })
    )
      return false;
    if (lane === "ore") return r.cat === "equipment" && r.behind > 0;
    if (lane === "bb")
      return (
        r.v === "b" && r.cat !== "troop" && r.cat !== "wall" && r.behind > 0
      );
    if (lane === "bblab")
      return r.v === "b" && r.cat === "troop" && r.behind > 0;
    if (r.v !== "h" || r.behind <= 0) return false;
    return (
      (
        {
          builder: [
            "hero",
            "guardian",
            "defense",
            "trap",
            "army",
            "resource",
            "other",
          ],
          lab: ["troop", "spell", "siege"],
          pet: ["pet"],
        }[lane] || []
      ).indexOf(r.cat) >= 0 && r.id !== CP.ID.WALL
    );
  });
  let h =
    '<section class="panel"><header><h2>Order</h2><span class="sub">' +
    list.length +
    " in queue</span>" +
    '<button class="btn sm" data-act="resetPrio" data-lane="' +
    lane +
    '">Reset to suggested</button></header>' +
    '<p class="small muted">' +
    (lane === "builder"
      ? "Heroes near the top take builders first, up to " +
        esc(V().settings.maxHeroes) +
        " at a time, one level at a time. "
      : "") +
    prioNote(lane) +
    "</p>";
  h +=
    '<div class="queue">' +
    list
      .map(function (p, i) {
        const r = byId[p.id];
        if (!r) return "";
        const cur = r.entries.length
          ? Math.min.apply(
              null,
              r.entries.map(function (x) {
                return x.lvl;
              }),
            )
          : 0;
        let opts = "";
        for (let L = cur + 1; L <= r.cap; L++)
          opts +=
            '<option value="' +
            L +
            '"' +
            (L === Math.min(p.target || r.cap, r.cap) ? " selected" : "") +
            ">to " +
            L +
            "</option>";
        const first = i === 0,
          last = i === list.length - 1;
        const mv = function (to, label, glyph, off) {
          return (
            '<button class="btn icon sm" aria-label="' +
            label +
            ": " +
            esc(r.name) +
            '" title="' +
            label +
            '" data-act="' +
            (to === "x" ? "prioRemove" : "prioMove") +
            '" data-lane="' +
            lane +
            '" data-i="' +
            i +
            '"' +
            (to === "x" ? "" : ' data-to="' + to + '"') +
            (off ? " disabled" : "") +
            ">" +
            glyph +
            "</button>"
          );
        };
        return (
          '<div class="qi"><span class="idx">' +
          (i + 1) +
          '</span><span class="qn">' +
          esc(r.name) +
          (r.cat === "equipment" ? tierPill(r.id) : "") +
          '<span class="qs">' +
          esc(CP.CAT_LABEL[r.cat] || "") +
          " · now L" +
          cur +
          (r.entries.length > 1 ? "+" : "") +
          "</span></span>" +
          '<select aria-label="Target level for ' +
          esc(r.name) +
          '" data-change="prioTarget" data-lane="' +
          lane +
          '" data-i="' +
          i +
          '">' +
          opts +
          "</select>" +
          '<span class="ctl">' +
          mv("top", "Move to top", "⤒", first) +
          mv("up", "Move up", "↑", first) +
          mv("down", "Move down", "↓", last) +
          mv("x", "Remove", "✕") +
          "</span></div>"
        );
      })
      .join("") +
    "</div>";
  if (candidates.length || removed.length) {
    h +=
      '<div class="qadd"><select id="prio-add" aria-label="Add to queue">' +
      candidates
        .map(function (r) {
          return (
            '<option value="' + esc(r.id) + '">' + esc(r.name) + "</option>"
          );
        })
        .join("") +
      '</select><button class="btn sm" data-act="prioAdd" data-lane="' +
      lane +
      '">Add to queue</button></div>';
  }
  return h + "</section>";
}
function scheduleHtml(d, lane) {
  if (lane === "ore") return oreHtml(d);
  const types = {
    builder: [
      ["all", "All"],
      ["hero", "Heroes"],
      ["bld", "Buildings"],
      ["trap", "Traps"],
    ],
    lab: [
      ["all", "All"],
      ["troop", "Troops"],
      ["spell", "Spells"],
      ["siege", "Sieges"],
    ],
  }[lane];
  const allT = d.sch.tasks.filter(function (t) {
    return t.lane === lane;
  });
  const tt = types ? ui.tlType : "all";
  let tasks = allT.filter(function (t) {
    if (tt === "all") return true;
    if (tt === "bld")
      return (
        ["defense", "army", "resource", "other", "townhall"].indexOf(t.cat) >= 0
      );
    return t.cat === tt;
  });
  if (ui.tlQ) {
    const q = ui.tlQ.toLowerCase();
    tasks = tasks.filter(function (t) {
      return t.name.toLowerCase().indexOf(q) >= 0;
    });
  }
  const show = ui.showAll ? tasks : tasks.slice(0, 40);
  let h =
    '<section class="panel"><header><h2>Timeline</h2><span class="sub">' +
    tasks.length +
    " upgrades" +
    (tasks.length ? " · last " + day(tasks[tasks.length - 1].end) : "") +
    "</span></header>" +
    '<div class="selrow">' +
    '<label class="f" for="tl-q"><span>Find</span><input type="search" id="tl-q" data-input="tlQ" placeholder="Name" value="' +
    esc(ui.tlQ) +
    '"></label>' +
    (types ? selField("tl-type", "tlType", "Show", tt, types) : "") +
    '</div><div class="list">';
  let month = "";
  show.forEach(function (t) {
    const m = mf.format(new Date(t.end));
    if (m !== month) {
      month = m;
      h +=
        '<div class="li" style="grid-template-columns:1fr"><h3>' +
        esc(m) +
        "</h3></div>";
    }
    const cost =
      t.cost === null || t.cost === undefined
        ? t.running
          ? ""
          : "? cost"
        : amt(t.cost, t.res);
    h +=
      '<div class="li lane-' +
      t.lane +
      '"><span class="dot"></span><div><div class="t">' +
      esc(t.name) +
      " " +
      t.from +
      " → " +
      t.to +
      (t.running ? ' <span class="pill run">running</span>' : "") +
      fxPills(t) +
      (t.unknown ? ' <span class="pill warn">time guessed</span>' : "") +
      '</div><div class="s">' +
      (t.running ? "" : esc(sday(t.start)) + " → ") +
      "done " +
      esc(sdt(t.end)) +
      '</div></div><div class="r">' +
      CP.fmtDur(t.secs) +
      '<div class="s">' +
      cost +
      "</div></div></div>";
  });
  h += "</div>";
  if (tasks.length > 40)
    h +=
      '<button class="btn sm" data-act="showAll">' +
      (ui.showAll ? "Show first 40" : "Show all " + tasks.length) +
      "</button>";
  return h + "</section>";
}
function oreHtml(d) {
  const v = V();
  const inc = v.profile.ore.income || [33000, 2000, 150];
  const plan = CP.orePlan(d.sum, d.prio.ore, inc);
  let h =
    '<section class="panel"><header><h2>Ore plan</h2><span class="sub">at your monthly income</span></header><div class="fields">' +
    ["Shiny", "Glowy", "Starry"]
      .map(function (n, i) {
        return (
          '<label class="f"><span>' +
          resIcon(n.toLowerCase()) +
          " " +
          n +
          ' Ore / month</span><input type="number" id="inc-' +
          i +
          '" data-ore="' +
          i +
          '" value="' +
          esc(inc[i]) +
          '"></label>'
        );
      })
      .join("") +
    "</div>";
  h +=
    '<div class="tablewrap"><table><thead><tr><th>Equipment</th><th class="n">Levels</th><th class="n">' +
    resIcon("shiny") +
    '</th><th class="n">' +
    resIcon("glowy") +
    '</th><th class="n">' +
    resIcon("starry") +
    '</th><th class="n">Done after</th></tr></thead><tbody>' +
    plan
      .map(function (p) {
        return (
          "<tr><td>" +
          esc(p.name) +
          '<div class="muted tiny">' +
          esc((p.hero || "").replace(/-/g, " ")) +
          '</div></td><td class="n">' +
          p.from +
          "→" +
          p.to +
          '</td><td class="n">' +
          CP.fmtNum(p.ore[0]) +
          '</td><td class="n">' +
          CP.fmtNum(p.ore[1]) +
          '</td><td class="n">' +
          CP.fmtNum(p.ore[2]) +
          '</td><td class="n">' +
          p.months.toFixed(1) +
          " mo</td></tr>"
        );
      })
      .join("") +
    "</tbody></table></div>";
  return h + "</section>";
}
// Where "Reset to suggested" gets its order: community guides for this Town Hall (data/priorities.json).
function prioNote(lane) {
  const sec = { builder: ["builder", "heroes"], lab: ["lab"], pet: ["pet"] }[
    lane
  ];
  const st = derive().state;
  if (!sec || !st) return "";
  const po = CP.prioFor(PRIO, st.th);
  if (
    !sec.some(function (k) {
      return po[k].length;
    })
  )
    return "";
  return (
    "Suggested order follows community guides for Town Hall " +
    esc(st.th) +
    ', then the planner\u2019s own order. <a href="#settings/about" data-act="goSub" data-tab="settings" data-v="about">Sources</a>'
  );
}
