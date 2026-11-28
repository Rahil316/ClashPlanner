// ---------- Items in effect (Plan) ----------
// Magic items you used since the export (potions, books, hammers, helpers) change the timeline. The export can't show
// them, so they're logged here per village (v.magic) and fed to the scheduler via CP.magicEffects in deriveFor().
// Helpers assigned in game are read from the export and counted automatically (setting autoHelpers).
const MAGIC_GROUPS = [
  ["Potions", ["builderPotion", "researchPotion", "petPotion", "clockPotion"]],
  [
    "Books",
    [
      "bookBuilding",
      "bookFighting",
      "bookSpells",
      "bookHeroes",
      "bookEverything",
    ],
  ],
  [
    "Hammers",
    ["hammerBuilding", "hammerFighting", "hammerSpells", "hammerHeroes"],
  ],
  ["Helpers", ["apprentice", "assistant"]],
  ["Other", ["otherBoost"]],
];
const HELPER_CATS = {
  builder: [
    "hero",
    "guardian",
    "defense",
    "trap",
    "army",
    "resource",
    "other",
    "townhall",
  ],
  lab: ["troop", "spell", "siege"],
};
function fxPills(t) {
  return (t.fx || [])
    .map(function (n) {
      return ' <span class="pill fx">' + esc(n) + "</span>";
    })
    .join("");
}
function magicWhat(def, m) {
  if (def.kind === "boost") {
    const lanes = def.pickLane && m.lane ? [m.lane] : def.lanes;
    const b = CP.boostOf(
      Object.keys(CP.MAGIC).find(function (k) {
        return CP.MAGIC[k] === def;
      }),
      m,
      def.pickLane ? null : APP.ov.magic,
    );
    return (
      lanes
        .map(function (l) {
          return LANE_LABEL[l];
        })
        .join(" and ") +
      " " +
      b.x +
      "× for " +
      b.mins +
      " min"
    );
  }
  if (def.kind === "helper")
    return (m.name || "an upgrade") + " · " + (+m.lvl || 1) + " h off per day";
  return m.name || "an upgrade";
}
// Upgrades an item can be used on, as [key, label]. Keys match CP.magicEffects / CP.schedule.
function magicTargets(d, def, at) {
  const out = [];
  const soon = at + 86400000;
  const cats =
    def.kind === "helper"
      ? HELPER_CATS[def.lanes[0]]
      : (CP.BOOKS[def.book] || {}).cats || [];
  const ok = function (t) {
    return cats.indexOf(t.cat) >= 0 && t.lane !== "bb" && t.lane !== "bblab";
  };
  if (def.idle) {
    // Hammers: one level up on a copy that isn't upgrading.
    d.sum.rows.forEach(function (r) {
      if (r.v !== "h" || cats.indexOf(r.cat) < 0 || !r.cap) return;
      const idle = r.entries
        .filter(function (x) {
          return !x.timer && x.lvl < r.cap;
        })
        .sort(function (a, b) {
          return a.lvl - b.lvl;
        })[0];
      if (idle)
        out.push([
          "p:" + r.id + "|" + (idle.lvl + 1),
          r.name + " " + idle.lvl + " → " + (idle.lvl + 1),
        ]);
    });
    return out;
  }
  d.sch.tasks.forEach(function (t) {
    if (!ok(t)) return;
    if (t.running && t.timer)
      out.push([
        "r:" + t.id + "|" + t.from + "|" + t.timer,
        t.name +
          " " +
          t.from +
          " → " +
          t.to +
          " (running, done " +
          when(t.end) +
          ")",
      ]);
    else if (
      !t.running &&
      t.start <= soon &&
      !out.some(function (o) {
        return o[0] === "p:" + t.id + "|" + t.to;
      })
    )
      out.push([
        "p:" + t.id + "|" + t.to,
        t.name + " " + t.from + " → " + t.to + " (started after the export)",
      ]);
  });
  return out;
}
function magicHtml(d, v) {
  const st = d.state;
  const fx = d.fx;
  const on = fx.used.filter(function (u) {
    return u.on;
  });
  const old = fx.used.filter(function (u) {
    return !u.on;
  });
  const auto = v.settings.autoHelpers !== "off";
  let h =
    '<section class="panel"><header><div><h1>Items in effect</h1><div class="sub">Magic items used since the export from ' +
    esc(when(st.ts)) +
    ". They move your timeline, start-next suggestions and reminders.</div></div>" +
    '<button class="btn primary" data-act="magicNew">Add item used</button></header>';
  // What the items change, lane by lane, against the same plan without them.
  if (on.length || fx.auto.length) {
    const base = CP.schedule(
      st,
      d.db,
      d.prio,
      Object.assign({}, d.settings, { effects: null }),
      d.sum,
    );
    const rows = ["builder", "lab", "pet", "bb", "bblab"].filter(function (l) {
      return (
        base.laneEnd[l] &&
        d.sch.laneEnd[l] &&
        base.laneEnd[l] - d.sch.laneEnd[l] >= 60000
      );
    });
    h += rows.length
      ? '<div class="kpis">' +
        rows
          .map(function (l) {
            return kpi(
              LANE_LABEL[l] + " queue done",
              day(d.sch.laneEnd[l]),
              CP.fmtDur((base.laneEnd[l] - d.sch.laneEnd[l]) / 1000) +
                " sooner",
            );
          })
          .join("") +
        "</div>"
      : '<p class="small muted">These don\'t change when any queue finishes.</p>';
  }
  h +=
    '<div class="list">' +
    (on.length
      ? on
          .map(function (u) {
            const m = u.m;
            const missed = m.target && !d.sch.applied[m.target];
            return (
              '<div class="li">' +
              catIcon(
                u.def.kind === "helper"
                  ? "helper"
                  : u.def.kind === "boost"
                    ? "spell"
                    : "equipment",
              ) +
              '<div><div class="t">' +
              esc(u.def.n) +
              '</div><div class="s">' +
              esc(when(m.at)) +
              " · " +
              esc(magicWhat(u.def, m)) +
              "</div>" +
              (missed
                ? '<div class="s"><span class="pill warn">not counted</span> That upgrade isn\'t in the plan any more. Remove this, or import a fresh export.</div>'
                : "") +
              '</div><div class="r"><button class="btn sm" data-act="magicDel" data-id="' +
              esc(m.id) +
              '" aria-label="Remove ' +
              esc(u.def.n) +
              '">Remove</button></div></div>'
            );
          })
          .join("")
      : '<p class="muted small">Nothing logged since this export. Used a potion, book, hammer or moved a helper in game? Add it so the plan counts it.</p>') +
    "</div></section>";
  // Helpers from the export.
  h +=
    '<section class="panel"><header><h2>Helpers from your export</h2><label class="row small" for="auto-helpers"><input type="checkbox" id="auto-helpers" data-change="autoHelpers"' +
    (auto ? " checked" : "") +
    "> Count them</label></header>";
  if (!auto)
    h +=
      "<p class=\"small muted\">Helpers aren't counted. Turn this on to take their daily hours off the upgrades they're assigned to.</p>";
  else if (fx.auto.length)
    h +=
      '<div class="list">' +
      fx.auto
        .map(function (a) {
          const r = d.sum.rows.find(function (x) {
            return x.id === a.id;
          });
          return (
            '<div class="li">' +
            catIcon("helper") +
            '<div><div class="t">' +
            esc(a.n) +
            ' <span class="muted">L' +
            a.lvl +
            '</span></div><div class="s">On ' +
            esc(r ? r.name : a.id) +
            " " +
            a.from +
            " → " +
            (a.from + 1) +
            " · " +
            a.lvl +
            " h off per day · next help " +
            esc(when(a.first)) +
            '</div></div><div class="r"></div></div>'
          );
        })
        .join("") +
      "</div>";
  else
    h +=
      "<p class=\"small muted\">The export doesn't show Builder's Apprentice or Lab Assistant assigned to anything. If you assigned one after the export, add it above.</p>";
  h +=
    '<p class="tiny muted">Each helper works once a day on its upgrade: its level in hours, until the upgrade is done. A helper you add above replaces what the export shows for it.</p></section>';
  if (old.length)
    h +=
      '<section class="panel"><header><h2>Already in your export</h2><button class="btn sm" data-act="magicClearOld">Clear these</button></header><p class="small muted">Used before the export was copied, so its timers already include them.</p><div class="list">' +
      old
        .map(function (u) {
          return (
            '<div class="li done"><span class="dot"></span><div><div class="t">' +
            esc(u.def.n) +
            '</div><div class="s">' +
            esc(when(u.m.at)) +
            " · " +
            esc(magicWhat(u.def, u.m)) +
            '</div></div><div class="r"></div></div>'
          );
        })
        .join("") +
      "</div></section>";
  return h;
}
// The add form keeps its draft in ui.mf so changing the item can redraw the fields that depend on it.
function magicForm(draft) {
  const d = derive();
  const v = V();
  const mf = (ui.mf = Object.assign(
    { item: "builderPotion", at: Date.now(), target: "", lane: "builder" },
    draft || ui.mf || {},
  ));
  const def = CP.MAGIC[mf.item];
  const local = new Date(mf.at - new Date(mf.at).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  let f =
    '<label class="f" style="grid-column:1/-1"><span>Item</span><select id="mf-item" data-change="mfItem">' +
    MAGIC_GROUPS.map(function (g) {
      return (
        '<optgroup label="' +
        esc(g[0]) +
        '">' +
        g[1]
          .map(function (k) {
            const n = CP.MAGIC[k].n;
            const have = +(v.profile.items[n] || 0);
            return (
              '<option value="' +
              k +
              '"' +
              (mf.item === k ? " selected" : "") +
              ">" +
              esc(n) +
              (have ? " (" + have + " left)" : "") +
              "</option>"
            );
          })
          .join("") +
        "</optgroup>"
      );
    }).join("") +
    "</select></label>" +
    '<label class="f"><span>Used at</span><input type="datetime-local" id="mf-at" value="' +
    esc(local) +
    '"></label>';
  if (def.kind === "boost") {
    if (def.pickLane)
      f +=
        '<label class="f"><span>Speeds up</span><select id="mf-lane">' +
        ["builder", "lab", "pet", "bb", "bblab"]
          .map(function (l) {
            return (
              '<option value="' +
              l +
              '"' +
              (mf.lane === l ? " selected" : "") +
              ">" +
              esc(LANE_LABEL[l]) +
              "</option>"
            );
          })
          .join("") +
        "</select></label>";
    // Known items: their speed and length are fixed (edit them in Tools → Magic items); only "Other boost" asks.
    if (def.pickLane)
      f +=
        '<label class="f"><span>Speed (×)</span><input type="number" min="1" step="0.5" id="mf-x" value="' +
        esc(mf.x || def.x) +
        '"></label>' +
        '<label class="f"><span>Minutes</span><input type="number" min="1" id="mf-mins" value="' +
        esc(mf.mins || def.mins) +
        '"></label>';
  } else {
    const opts = magicTargets(d, def, mf.at);
    if (def.kind === "helper") {
      const he = d.state.items[CP.HELPERS[def.helper].id];
      const lvl = mf.lvl || (he && he.entries[0] ? he.entries[0].lvl : 1);
      f +=
        '<label class="f"><span>Helper level</span><input type="number" min="1" id="mf-lvl" value="' +
        esc(lvl) +
        '"></label>';
    }
    f +=
      '<label class="f" style="grid-column:1/-1"><span>' +
      (def.idle
        ? "Upgraded with it"
        : def.kind === "helper"
          ? "Assigned to"
          : "Finished with it") +
      "</span>" +
      (opts.length
        ? '<select id="mf-target">' +
          opts
            .map(function (o) {
              return (
                '<option value="' +
                esc(o[0]) +
                '"' +
                (mf.target === o[0] ? " selected" : "") +
                ">" +
                esc(o[1]) +
                "</option>"
              );
            })
            .join("") +
          "</select>"
        : '<span class="small muted">Nothing it can be used on in this plan.</span>') +
      "</label>";
  }
  const hint =
    def.kind === "boost"
      ? def.pickLane
        ? "Speeds up every upgrade running there for that time."
        : magicWhat(def, {}) +
          ": speeds up every upgrade running there. Different in your game? Change it in Tools → Magic items."
      : def.kind === "helper"
        ? "From this time, takes its level in hours off that upgrade once a day until it's done."
        : def.idle
          ? "That copy goes up one level at once, without using a builder or the lab."
          : "That upgrade counts as done at the time you used it.";
  sheet(
    '<header><h2>Add item used</h2><button class="btn sm" data-act="closeSheet">Close</button></header><div class="fields">' +
      f +
      '</div><p class="small muted">' +
      esc(hint) +
      "</p>" +
      '<div class="row"><button class="btn primary" data-act="magicSave">Add</button></div>',
  );
}
// Reads the form fields back into ui.mf.
function magicRead() {
  const g = function (id) {
    const el = document.getElementById(id);
    return el ? el.value : undefined;
  };
  const mf = ui.mf || {};
  const at = g("mf-at");
  if (g("mf-item")) mf.item = g("mf-item");
  if (at) mf.at = new Date(at).getTime();
  ["target", "lane", "x", "mins", "lvl"].forEach(function (k) {
    const val = g("mf-" + k);
    if (val !== undefined) mf[k] = val;
  });
  return mf;
}
function magicSave() {
  const mf = magicRead();
  const def = CP.MAGIC[mf.item];
  const v = V();
  const d = derive();
  if (!def || !mf.at || isNaN(mf.at)) {
    toast("Pick the item and when you used it.");
    return;
  }
  const rec = { id: "m" + Date.now(), item: mf.item, at: mf.at };
  if (def.kind === "boost") {
    if (def.pickLane) {
      rec.x = +mf.x || def.x;
      rec.mins = +mf.mins || def.mins;
      rec.lane = mf.lane || "builder";
    }
  } else {
    if (!mf.target) {
      toast("Pick the upgrade it was used on.");
      return;
    }
    const o = magicTargets(d, def, mf.at).find(function (x) {
      return x[0] === mf.target;
    });
    rec.target = mf.target;
    rec.name = o ? o[1].replace(/ \(.*\)$/, "") : "";
    if (def.kind === "helper") rec.lvl = +mf.lvl || 1;
  }
  v.magic.push(rec);
  const have = +(v.profile.items[def.n] || 0);
  if (have > 0) v.profile.items[def.n] = have - 1;
  ui.mf = null;
  save();
  closeSheet();
  render();
  toast(
    def.n +
      " added" +
      (rec.at < d.state.ts
        ? ", but it was used before the export, so it's already counted"
        : "") +
      (have > 0 ? " · " + (have - 1) + " left" : ""),
  );
}
