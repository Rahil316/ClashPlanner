// ---------- Magic items (Plan) ----------
// Magic items you used since the export (potions, books, hammers, helpers) change the timeline. The export can't show
// them, so they're logged here per village (v.magic) and fed to the scheduler via CP.magicEffects in deriveFor().
// Helpers assigned in game are read from the export and counted automatically (setting autoHelpers).
// Books and hammers aren't logged: they finish an upgrade outright, and the next export shows it. Only items that
// change how fast running upgrades go are tracked (potions, helpers, other boosts). Older logs with books still count.
const MAGIC_GROUPS = [
  ["Potions", ["builderPotion", "researchPotion", "petPotion", "clockPotion"]],
  ["Helpers", ["apprentice", "assistant"]],
  ["Other", ["otherBoost"]],
];
// What can be logged from a worker's + button on Overview.
const LANE_ITEMS = {
  builder: ["builderPotion", "apprentice", "otherBoost"],
  lab: ["researchPotion", "assistant", "otherBoost"],
  pet: ["petPotion", "otherBoost"],
  bb: ["clockPotion", "otherBoost"],
  bblab: ["clockPotion", "otherBoost"],
};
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
// Plan → Magic items: what you have (Inventory), what's working now (In effect) and where your items would save the
// most time (Recommended).
function magicHtml(d, v) {
  return (
    magicInvHtml(v) + magicOnHtml(d, v) + magicRecoHtml(d, v) + magicOldHtml(d)
  );
}
// The export doesn't carry the magic items you own, so they're counted by hand here (v.profile.items, by name).
const INV_GROUPS = [
  [
    "Potions",
    ["Builder Potion", "Research Potion", "Pet Potion", "Clock Tower Potion"],
  ],
  [
    "Books",
    [
      "Book of Building",
      "Book of Fighting",
      "Book of Spells",
      "Book of Heroes",
      "Book of Everything",
    ],
  ],
  [
    "Hammers",
    [
      "Hammer of Building",
      "Hammer of Fighting",
      "Hammer of Spells",
      "Hammer of Heroes",
    ],
  ],
  ["Other", ["Wall Ring", "Hero Potion"]],
];
function invTotalText(v) {
  const inv = v.profile.items;
  const total = INV_GROUPS.reduce(function (n, g) {
    return (
      n +
      g[1].reduce(function (m, k) {
        return m + (+inv[k] || 0);
      }, 0)
    );
  }, 0);
  return total ? total + " items" : "not in the export, so count them here";
}
function magicInvHtml(v) {
  const inv = v.profile.items;
  return (
    '<section class="panel"><header><h2>Inventory</h2><span class="sub" id="inv-total">' +
    esc(invTotalText(v)) +
    "</span></header>" +
    INV_GROUPS.map(function (g) {
      return (
        '<h3 class="small muted invh">' +
        esc(g[0]) +
        '</h3><div class="invgrid">' +
        g[1]
          .map(function (n) {
            return (
              '<label class="invrow" for="mi-' +
              n.replace(/\W/g, "") +
              '"><span>' +
              esc(n) +
              '</span><input type="number" min="0" inputmode="numeric" id="mi-' +
              n.replace(/\W/g, "") +
              '" data-mi="' +
              esc(n) +
              '" value="' +
              esc(inv[n] || "") +
              '" placeholder="0"></label>'
            );
          })
          .join("") +
        "</div>"
      );
    }).join("") +
    boostEditHtml() +
    "</section>"
  );
}
function magicOnHtml(d, v) {
  const st = d.state;
  const fx = d.fx;
  const on = fx.used.filter(function (u) {
    return u.on;
  });
  const auto = v.settings.autoHelpers !== "off";
  let h =
    '<section class="panel"><header><h2>In effect</h2><button class="btn sm primary" data-act="magicNew">Add item used</button></header>' +
    '<p class="small muted">Potions and helpers since the export from ' +
    esc(when(st.ts)) +
    ". They move your timeline, start-next suggestions and reminders. Books and hammers aren't needed here: they finish the upgrade, and your next export shows it.</p>";
  // How much sooner each queue finishes than the same plan without them.
  if (on.length || fx.auto.length) {
    const base = CP.schedule(
      st,
      d.db,
      d.prio,
      Object.assign({}, d.settings, { effects: null }),
      d.sum,
    );
    const gain = ["builder", "lab", "pet", "bb", "bblab"]
      .filter(function (l) {
        return (
          base.laneEnd[l] &&
          d.sch.laneEnd[l] &&
          base.laneEnd[l] - d.sch.laneEnd[l] >= 60000
        );
      })
      .map(function (l) {
        return (
          LANE_LABEL[l] +
          " " +
          CP.fmtDur((base.laneEnd[l] - d.sch.laneEnd[l]) / 1000) +
          " sooner"
        );
      });
    if (gain.length)
      h += '<p class="small"><b>' + esc(gain.join(" · ")) + "</b></p>";
  }
  const rows = on.map(function (u) {
    const m = u.m;
    const missed = m.target && !d.sch.applied[m.target];
    return (
      '<div class="li">' +
      catIcon(u.def.kind === "helper" ? "helper" : "spell", "sm") +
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
  });
  if (auto)
    fx.auto.forEach(function (a) {
      const r = d.sum.rows.find(function (x) {
        return x.id === a.id;
      });
      rows.push(
        '<div class="li">' +
          catIcon("helper", "sm") +
          '<div><div class="t">' +
          esc(a.n) +
          ' <span class="muted">L' +
          a.lvl +
          ' · from your export</span></div><div class="s">On ' +
          esc(r ? r.name : a.id) +
          " " +
          a.from +
          " → " +
          (a.from + 1) +
          " · " +
          a.lvl +
          " h off per day · next help " +
          esc(when(a.first)) +
          '</div></div><div class="r"></div></div>',
      );
    });
  h += rows.length
    ? '<div class="list">' + rows.join("") + "</div>"
    : '<p class="muted small">Nothing in effect. Used a potion or moved a helper in game after the export? Add it so the plan counts it.</p>';
  h +=
    '<label class="optrow small" for="auto-helpers"><span></span><span>Count helpers assigned in the export (their level in hours off their upgrade, once a day)</span><input type="checkbox" id="auto-helpers" data-change="autoHelpers"' +
    (auto ? " checked" : "") +
    "></label>";
  return h + "</section>";
}
// Where the items you own would do the most. Potions: when every worker they speed up is busy and nothing finishes
// during the boost, heroes and key defenses preferred (CP.potionPlan). Books and hammers: the kind of upgrade that
// finishes last, then a running upgrade if it saves at least half of the longest one (CP.bookPick).
const HAMMER_BOOK = {
  "Hammer of Building": "building",
  "Hammer of Fighting": "fighting",
  "Hammer of Spells": "spells",
  "Hammer of Heroes": "heroes",
};
const BOOK_KIND = {
  "Book of Building": "building",
  "Book of Fighting": "fighting",
  "Book of Spells": "spells",
  "Book of Heroes": "heroes",
  "Book of Everything": "everything",
};
const POTION_LANES = {
  builderPotion: ["builder"],
  researchPotion: ["lab"],
  petPotion: ["pet"],
  clockPotion: ["bb", "bblab"],
};
// Who a potion speeds up, for the advice text.
const POTION_WHO = {
  builderPotion: ["your builders", "every builder"],
  researchPotion: ["the Laboratory", "the Laboratory"],
  petPotion: ["the Pet House", "the Pet House"],
  clockPotion: [
    "the Builder Base builders and Star Lab",
    "every Builder Base builder and the Star Lab",
  ],
};
const BOOK_GROUP_LABEL = {
  heroes: "Heroes",
  pets: "Pets",
  buildings: "Buildings",
  research: "Research",
  guardians: "Guardians",
};
const BOOK_GROUP_ONE = { research: 1 }; // "Research finishes", "Heroes finish"
// "Grand Warden, Inferno Tower ×2 and 3 more", heroes and key defenses first.
function magicNames(ts, weight) {
  const by = {};
  const order = [];
  ts.slice()
    .sort(function (a, b) {
      return weight(b) - weight(a);
    })
    .forEach(function (t) {
      if (!by[t.name]) order.push(t.name);
      by[t.name] = (by[t.name] || 0) + 1;
    });
  const out = order.slice(0, 3).map(function (n) {
    return n + (by[n] > 1 ? " ×" + by[n] : "");
  });
  if (order.length > 3) out.push(order.length - 3 + " more");
  return out.length > 1
    ? out.slice(0, -1).join(", ") + " and " + out[out.length - 1]
    : out.join("");
}
function potionReco(d, k, f, key, now) {
  const b = CP.boostOf(k, {}, APP.ov.magic);
  const lanes = POTION_LANES[k].filter(function (l) {
    return f[l];
  });
  if (!lanes.length) return null;
  const p = CP.potionPlan(d.sch, lanes, b, now, { key: key });
  if (!p) return null;
  const m = p.best;
  const busy = POTION_WHO[k][0] + (p.slots > 1 ? " are" : " is") + " busy";
  if (!m)
    return {
      now: false,
      secs: 0,
      what: "Hold it: for the next 7 days something always finishes during the boost, and you'd have to start the next upgrade while it runs.",
    };
  const isNow = m.at === p.now.at;
  const saves = " Saves about " + CP.fmtDur(m.secs) + ".";
  const speeds = "Speeds up " + magicNames(m.on, p.weight) + ".";
  if (!m.ideal)
    return {
      now: isNow,
      secs: m.secs,
      what:
        "In the next 7 days " +
        POTION_WHO[k][1] +
        " is never all busy without something finishing during the boost. Best " +
        (isNow ? "now" : when(m.at)) +
        ": " +
        speeds +
        saves,
    };
  const vip = m.on.filter(function (t) {
    return p.weight(t) > 1;
  });
  let why = "";
  if (!isNow) {
    const n = p.now;
    if (n.ends.length) {
      const e = n.ends.reduce(function (a, t) {
        return t.end < a.end ? t : a;
      });
      why =
        " Not now: " +
        e.name +
        " would finish " +
        CP.fmtDur((e.end - now) / 1000 / b.x) +
        " into the boost and you'd have to start the next upgrade while it runs.";
    } else if (n.idle)
      why = " Not now: " + (n.idle > 1 ? n.idle + " are" : "one is") + " free.";
    else if (vip.length)
      why =
        " Now works too, but waiting puts it on " +
        magicNames(vip, p.weight) +
        ".";
  }
  // Upgrades the plan has started by now that the export doesn't show: start them first. Speeds up then names only
  // what's left, so no name shows twice. Heroes and key defenses lead each list.
  const rest = m.on.filter(function (t) {
    return m.start.indexOf(t) < 0;
  });
  return {
    now: isNow,
    secs: m.secs,
    what:
      (isNow
        ? m.start.length
          ? "Start " + magicNames(m.start, p.weight) + " first, then use it. "
          : "Good time now: "
        : "Best " + when(m.at) + ": ") +
      (isNow && m.start.length
        ? busy.charAt(0).toUpperCase() + busy.slice(1)
        : busy) +
      " and nothing finishes during the boost." +
      (rest.length
        ? " Speeds up " +
          (rest.length < m.on.length ? "also " : "") +
          magicNames(rest, p.weight) +
          "."
        : "") +
      saves +
      why,
  };
}
// "Heroes finish last (Aug 2028; Pets Jan 2028)." when a book fits several kinds of upgrade.
function bookWhy(r) {
  if (r.groups.length < 2) return "";
  return (
    " " +
    BOOK_GROUP_LABEL[r.group] +
    (BOOK_GROUP_ONE[r.group] ? " finishes" : " finish") +
    " last (" +
    df.format(new Date(r.end)) +
    "; " +
    r.groups
      .slice(1)
      .map(function (g) {
        return (
          BOOK_GROUP_LABEL[g.key] +
          " " +
          (g.end ? df.format(new Date(g.end)) : "done")
        );
      })
      .join(", ") +
    ")."
  );
}
function magicReco(d, v) {
  const inv = v.profile.items;
  const f = freeNow(d);
  const now = Date.now();
  const out = [];
  // Key defenses: the defenses the researched upgrade order names for this Town Hall (data/priorities.json).
  const key = {};
  CP.prioFor(PRIO, d.state.th).builder.forEach(function (n) {
    key[n] = 1;
  });
  Object.keys(POTION_LANES).forEach(function (k) {
    const def = CP.MAGIC[k];
    const n = +inv[def.n] || 0;
    if (!n) return;
    const r = potionReco(d, k, f, key, now);
    if (!r) return;
    out.push({
      n: def.n,
      have: n,
      icon: "spell",
      lane: POTION_LANES[k][0],
      now: r.now,
      secs: r.secs,
      what: r.what,
    });
  });
  Object.keys(BOOK_KIND).forEach(function (n) {
    const have = +inv[n] || 0;
    if (!have) return;
    const r = CP.bookPick(BOOK_KIND[n], d.sum, d.sch, d.settings, now);
    if (!r) return;
    const o = r.pick;
    out.push({
      n: n,
      have: have,
      icon: "equipment",
      now: !!o.running,
      secs: o.secs,
      what:
        (o.running
          ? "Use on "
          : o.later
            ? "Save it for "
            : "Start, then use on ") +
        o.name +
        " " +
        o.from +
        " → " +
        o.to +
        (o.running
          ? " (upgrading now)"
          : o.later
            ? " (planned " + df.format(new Date(o.at)) + ")"
            : "") +
        ". Saves " +
        CP.fmtDur(o.secs) +
        "." +
        (!o.running && r.run
          ? " Worth more than using it now on " +
            r.run.name +
            " (" +
            CP.fmtDur(r.run.secs) +
            " left)."
          : "") +
        bookWhy(r),
    });
  });
  Object.keys(HAMMER_BOOK).forEach(function (n) {
    const have = +inv[n] || 0;
    if (!have) return;
    const r = CP.bookPick(HAMMER_BOOK[n], d.sum, d.sch, d.settings, now, {
      hammer: true,
    });
    if (!r) return;
    const o = r.pick;
    out.push({
      n: n,
      have: have,
      icon: "equipment",
      now: true,
      secs: o.secs,
      what:
        "Use on " +
        o.name +
        " " +
        o.from +
        " → " +
        o.to +
        ": done at once, no builder needed. Saves " +
        CP.fmtDur(o.secs) +
        "." +
        bookWhy(r),
    });
  });
  if (+inv["Wall Ring"] > 0)
    out.push({
      n: "Wall Ring",
      have: +inv["Wall Ring"],
      icon: "wall",
      now: false,
      secs: 0,
      what: "Each one upgrades a wall piece. Tools → Wall calculator shows how many you'd need.",
    });
  return out.sort(function (a, b2) {
    return b2.now - a.now || b2.secs - a.secs;
  });
}
function magicRecoHtml(d, v) {
  const rs = magicReco(d, v);
  return (
    '<section class="panel" id="magic-reco"><header><h2>Recommended use</h2><span class="sub">for your inventory</span></header>' +
    (rs.length
      ? '<div class="list">' +
        rs
          .map(function (r) {
            return (
              '<div class="li' +
              (r.lane ? " lane-" + r.lane : "") +
              '">' +
              catIcon(r.icon, "sm") +
              '<div><div class="t">' +
              esc(r.n) +
              ' <span class="muted">×' +
              r.have +
              "</span>" +
              (r.now ? ' <span class="pill max">use now</span>' : "") +
              '</div><div class="s">' +
              esc(r.what) +
              "</div></div></div>"
            );
          })
          .join("") +
        "</div>" +
        staleNote(d)
      : '<p class="muted small">Count your potions, books and hammers under Inventory and this shows where each saves the most time.</p>') +
    "</section>"
  );
}
function magicOldHtml(d) {
  const old = d.fx.used.filter(function (u) {
    return !u.on;
  });
  if (!old.length) return "";
  return (
    '<section class="panel"><header><h2>Already in your export</h2><button class="btn sm" data-act="magicClearOld">Clear these</button></header><p class="small muted">Used before the export was copied, so its timers already include them.</p><div class="list">' +
    old
      .map(function (u) {
        return (
          '<div class="li done">' +
          catIcon(u.def.kind === "helper" ? "helper" : "spell", "sm") +
          '<div><div class="t">' +
          esc(u.def.n) +
          '</div><div class="s">' +
          esc(when(u.m.at)) +
          " · " +
          esc(magicWhat(u.def, u.m)) +
          '</div></div><div class="r"></div></div>'
        );
      })
      .join("") +
    "</div></section>"
  );
}
// The add form keeps its draft in ui.mf so changing the item can redraw the fields that depend on it.
function magicForm(draft) {
  const d = derive();
  const v = V();
  const mf = (ui.mf = Object.assign(
    { item: "builderPotion", at: Date.now(), target: "", lane: "builder" },
    draft || ui.mf || {},
  ));
  const only = mf.forLane ? LANE_ITEMS[mf.forLane] : null;
  const def = CP.MAGIC[mf.item];
  const local = new Date(mf.at - new Date(mf.at).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  let f =
    '<label class="f" style="grid-column:1/-1"><span>Item</span><select id="mf-item" data-change="mfItem">' +
    MAGIC_GROUPS.map(function (g) {
      const ks = g[1].filter(function (k) {
        return !only || only.indexOf(k) >= 0;
      });
      if (!ks.length) return "";
      return (
        '<optgroup label="' +
        esc(g[0]) +
        '">' +
        ks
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
    if (def.pickLane && !mf.forLane)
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
    // Known items: their speed and length are fixed (edit them in Plan → Magic items); only "Other boost" asks.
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
          ": speeds up every upgrade running there. Different in your game? Change it in Plan → Magic items."
      : def.kind === "helper"
        ? "From this time, takes its level in hours off that upgrade once a day until it's done."
        : def.idle
          ? "That copy goes up one level at once, without using a builder or the lab."
          : "That upgrade counts as done at the time you used it.";
  sheet(
    "<header><h2>" +
      (mf.forLane
        ? "Item used · " + esc(LANE_LABEL[mf.forLane])
        : "Add item used") +
      '</h2><button class="btn sm" data-act="closeSheet">Close</button></header><div class="fields">' +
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
      rec.lane = mf.forLane || mf.lane || "builder";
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
