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
    ["queue", "Queue order"],
    ["timeline", "Timeline"],
    ["magic", "Items in effect", fxOn || undefined],
    ["rules", "Rules & dates"],
  ]);
  if (cur === "magic") return html + magicHtml(d, v);
  if (cur !== "rules")
    html +=
      '<div class="chips lanechips" role="group" aria-label="Queue">' +
      lanes
        .map(function (l) {
          return (
            '<button class="chip" data-act="planLane" data-v="' +
            l[0] +
            '" aria-pressed="' +
            (ui.planLane === l[0]) +
            '">' +
            esc(l[1]) +
            (l[0] !== "ore" && d.sch.laneEnd[l[0]]
              ? ' <span class="muted tiny">' +
                esc(day(d.sch.laneEnd[l[0]])) +
                "</span>"
              : "") +
            "</button>"
          );
        })
        .join("") +
      "</div>";
  if (cur === "queue") html += queueHtml(d, ui.planLane);
  else if (cur === "timeline") html += scheduleHtml(d, ui.planLane);
  else
    html +=
      '<section class="panel"><header><h2>When each queue finishes</h2><span class="sub">game timers from the Database</span></header><div class="kpis">' +
      ["builder", "lab", "pet", "bb", "bblab"]
        .map(function (l) {
          return kpi(
            LANE_LABEL[l],
            d.sch.laneEnd[l] ? day(d.sch.laneEnd[l]) : "—",
            "queue finishes",
          );
        })
        .join("") +
      "</div></section>" +
      '<section class="panel"><header><h2>Rules and boosts</h2></header><div class="fields">' +
      fld(
        "Builders",
        "builders",
        s.builders || d.sch.builders,
        "number",
        "Home builders, incl. B.O.B",
      ) +
      fld(
        "Heroes upgrading at once",
        "maxHeroes",
        s.maxHeroes,
        "number",
        "2 keeps 4 free for war",
      ) +
      fld(
        "Builder time %",
        "builderPct",
        s.builderPct,
        "number",
        "80 = Gold Pass 20%",
      ) +
      fld("Lab time %", "labPct", s.labPct, "number") +
      fld("Pet time %", "petPct", s.petPct, "number") +
      fld(
        "Cost %",
        "costPct",
        s.costPct,
        "number",
        "For upgrades started before the date below",
      ) +
      fld(
        "Discount until",
        "discountUntil",
        s.discountUntil,
        "datetime-local",
      ) +
      fld("Builder Base builders", "bbBuilders", s.bbBuilders, "number") +
      fld(
        "Unknown time (days)",
        "unknownDays",
        s.unknownDays,
        "number",
        "Used when a time is missing",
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
    '<section class="panel"><header><h2>Queue order</h2><button class="btn sm" data-act="resetPrio" data-lane="' +
    lane +
    '">Reset to suggested</button></header>';
  if (lane === "builder")
    h +=
      '<p class="small muted">Heroes near the top take builders first, up to ' +
      esc(V().settings.maxHeroes) +
      " at a time. Each hero upgrades one level at a time.</p>";
  h += prioNote(lane);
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
        return (
          '<div class="qi"><span class="idx">' +
          (i + 1) +
          "</span><span>" +
          esc(r.name) +
          (r.cat === "equipment" ? tierPill(r.id) : "") +
          ' <span class="muted tiny">' +
          esc(CP.CAT_LABEL[r.cat] || "") +
          " · L" +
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
          '<span class="ctl"><button class="btn icon sm" title="Move to top" aria-label="Move to top" data-act="prioMove" data-lane="' +
          lane +
          '" data-i="' +
          i +
          '" data-to="top">⤒</button><button class="btn icon sm" aria-label="Move up" data-act="prioMove" data-lane="' +
          lane +
          '" data-i="' +
          i +
          '" data-to="up">↑</button><button class="btn icon sm" aria-label="Move down" data-act="prioMove" data-lane="' +
          lane +
          '" data-i="' +
          i +
          '" data-to="down">↓</button><button class="btn icon sm" aria-label="Remove" data-act="prioRemove" data-lane="' +
          lane +
          '" data-i="' +
          i +
          '">✕</button></span></div>'
        );
      })
      .join("") +
    "</div>";
  if (candidates.length || removed.length) {
    h +=
      '<div class="row"><select id="prio-add" aria-label="Add to queue">' +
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
    '<div class="row">' +
    (types
      ? '<div class="chips" role="group" aria-label="Show">' +
        types
          .map(function (o) {
            return (
              '<button class="chip" data-act="tlType" data-v="' +
              o[0] +
              '" aria-pressed="' +
              (tt === o[0]) +
              '">' +
              o[1] +
              "</button>"
            );
          })
          .join("") +
        "</div>"
      : "") +
    '<input type="text" id="tl-q" data-input="tlQ" placeholder="Find in timeline" value="' +
    esc(ui.tlQ) +
    '" aria-label="Find in timeline"></div><div class="list">';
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
      (t.running ? "" : "start " + esc(when(t.start)) + " · ") +
      "done " +
      esc(when(t.end)) +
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
    '<p class="small muted">Suggested order follows community upgrade guides for Town Hall ' +
    esc(st.th) +
    ', then the planner\u2019s own order. <a href="#settings/about" data-act="goSub" data-tab="settings" data-v="about">Sources</a></p>'
  );
}
