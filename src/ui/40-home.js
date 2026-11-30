// ---------- Home ----------
function pHome(d, v) {
  const st = d.state,
    sum = d.sum,
    sch = d.sch;
  const running = sch.tasks
    .filter(function (t) {
      return t.running;
    })
    .sort(function (a, b) {
      return a.end - b.end;
    });
  const unk = st.unknown.filter(function (u) {
    return !APP.ov.names[u.id];
  });
  const tabs = [
    ["overview", "Overview"],
    ["running", "Running", running.length],
    ["progress", "Progress"],
  ];
  if (v.snaps.length > 1) tabs.push(["changes", "Changes"]);
  const cur = sub("home", tabs);
  let html = subtabs("home", tabs);
  if (unk.length && cur === "overview")
    html +=
      '<div class="notice">This export has ' +
      unk.length +
      " ID" +
      (unk.length > 1 ? "s" : "") +
      " the database doesn't know (" +
      unk
        .map(function (u) {
          return esc(u.id);
        })
        .join(", ") +
      '). <a href="#database" data-act="dbView" data-v="health">Name them in Database</a> so they show up properly.</div>';
  if (cur === "overview") {
    const next = nextFree(d);
    const age = (Date.now() - st.ts) / 1000;
    // One slim line for the export; the village name and tag are in the header, the dates in Progress.
    html +=
      '<div class="expbar"><span>Export from ' +
      esc(when(st.ts)) +
      (age > 86400
        ? ' <span class="pill warn">' + CP.fmtDur(age) + " old</span>"
        : "") +
      "</span>" +
      (CAN_CLIP
        ? '<button class="btn sm" data-act="pasteClip">Paste new</button>'
        : '<button class="btn sm" data-act="goSub" data-tab="files" data-v="import">Import new</button>') +
      "</div>";
    html += workersHtml(d) + dayAgendaHtml(d);
    const nowMs = Date.now();
    const freeTxt = freeSummary(freeNow(d), ["builder", "lab", "pet"]);
    html +=
      '<section class="panel"><header><h2>Start next</h2><span class="sub">' +
      (freeTxt
        ? '<span class="pill warn">' + esc(freeTxt) + "</span>"
        : "from your Plan order") +
      '</span></header><div class="list">' +
      (next.length
        ? next
            .map(function (t) {
              const now = t.start <= nowMs;
              return (
                '<div class="li lane-' +
                t.lane +
                '">' +
                catIcon(t.cat, "sm") +
                '<div><div class="t">' +
                esc(t.name) +
                " " +
                t.from +
                " → " +
                t.to +
                '</div><div class="s">' +
                LANE_ONE[t.lane] +
                (now ? " free now" : " frees " + when(t.start)) +
                " · takes " +
                CP.fmtDur(t.secs) +
                (t.cost ? " · " + amt(t.cost, t.res) : "") +
                '</div></div><div class="r' +
                (now ? " due" : "") +
                '">' +
                (now ? "start now" : rel(t.start)) +
                "</div></div>"
              );
            })
            .join("")
        : '<p class="muted">Your queues are empty.</p>') +
      "</div>" +
      (freeTxt ? staleNote(d) : "") +
      "</section>";
  } else if (cur === "running") {
    html += runningHtml(d, v, running);
  } else if (cur === "progress") {
    html +=
      doneByHtml(d, v) +
      '<div class="grid2">' +
      progPanel(d, v, "h") +
      (st.bh ? progPanel(d, v, "b") : "") +
      "</div>";
  } else if (cur === "changes") {
    html += changesHtml(d, v);
  }
  return html;
}
// Progress: when each queue is done with the plan as it stands (moved here from Overview).
function doneByHtml(d, v) {
  const sch = d.sch,
    st = d.state;
  const heroesBehind = d.sum.rows
    .filter(function (r) {
      return r.cat === "hero" && r.v === "h";
    })
    .reduce(function (s2, r) {
      return s2 + r.behind;
    }, 0);
  const hall = sch.tasks.find(function (t) {
    return t.hall && t.lane === "builder";
  });
  const k = [];
  if (sch.capEnd.builder)
    k.push(
      kpi(
        "Max TH" + st.th + " (builders)",
        day(sch.capEnd.builder),
        sch.builders +
          " builders · " +
          v.settings.maxHeroes +
          " heroes at once",
      ),
    );
  if (hall)
    k.push(
      kpi("Town Hall " + hall.to, day(hall.end), "started " + day(hall.start)),
    );
  if (sch.laneEnd.lab)
    k.push(
      kpi("Laboratory done", day(sch.laneEnd.lab), "every queued research"),
    );
  if (sch.laneEnd.pet)
    k.push(kpi("Pets done", day(sch.laneEnd.pet), "Pet House queue"));
  k.push(kpi("Hero levels left", heroesBehind, "to TH" + st.th + " caps"));
  if (sch.capEnd.bb)
    k.push(
      kpi("Builder Base done", day(sch.capEnd.bb), "BH" + st.bh + " builders"),
    );
  if (sch.laneEnd.bblab)
    k.push(
      kpi("Star Lab done", day(sch.laneEnd.bblab), "every queued research"),
    );
  return (
    '<section class="panel"><header><h2>When it\'s done</h2><span class="sub">with your Plan and Rules</span></header><div class="kpis">' +
    k.join("") +
    "</div></section>"
  );
}
// Overview: what happens in the next 24 hours in this village: upgrades finishing (with what starts after), planned
// starts that don't follow a finish, and your own reminders (overdue ones too). Grouped Today / Tomorrow.
const hmf = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
function dayAgendaHtml(d) {
  const now = Date.now(),
    to = now + 86400000;
  const ev = [];
  d.sch.tasks.forEach(function (t) {
    if (t.end > now && t.end <= to) ev.push({ at: t.end, t: t, k: "done" });
    if (
      !t.running &&
      t.start > now &&
      t.start <= to &&
      !d.sch.tasks.some(function (o) {
        return o.then === t;
      })
    )
      ev.push({ at: t.start, t: t, k: "start" });
  });
  allReminders().forEach(function (r) {
    if (
      r.kind === "custom" &&
      !r.done &&
      r.at <= to &&
      (r.vid === "all" || r.vid === APP.cur)
    )
      ev.push({ at: r.at, r: r });
  });
  ev.sort(function (a, b) {
    return a.at - b.at;
  });
  let h =
    '<section class="panel"><header><h2>Next 24 hours</h2><a class="btn sm" href="#calendar/agenda" data-act="goSub" data-tab="calendar" data-v="agenda">Agenda</a></header>';
  if (!ev.length)
    return (
      h +
      '<p class="muted">Nothing finishes or starts in the next 24 hours.</p></section>'
    );
  h += '<div class="list">';
  let dk = "";
  ev.forEach(function (e) {
    const k = new Date(Math.max(e.at, now)).toDateString();
    if (k !== dk) {
      dk = k;
      h +=
        '<div class="li" style="grid-template-columns:1fr"><h3>' +
        esc(dayLabel(Math.max(e.at, now))) +
        "</h3></div>";
    }
    if (e.r) {
      h += remLi(e.r);
      return;
    }
    const t = e.t;
    const then = e.k === "done" ? thenStart(d, t) : "";
    h +=
      '<div class="li lane-' +
      t.lane +
      '">' +
      catIcon(t.cat, "sm") +
      '<div><div class="t">' +
      (e.k === "start" ? "Start " : "") +
      esc(t.name) +
      " " +
      t.from +
      " → " +
      t.to +
      (e.k === "done" ? " done" : "") +
      (t.hall ? ' <span class="pill">next hall</span>' : "") +
      '</div><div class="s">' +
      esc(LANE_LABEL[t.lane] || "") +
      (then ? " · " + esc(then) : "") +
      '</div></div><div class="r"><b>' +
      esc(hmf.format(new Date(e.at))) +
      '</b><div class="s">' +
      esc(rel(e.at)) +
      "</div></div></div>";
  });
  return h + "</div></section>";
}
// Overview checklist: is every builder, the Laboratory, Pet House and Builder Base working? Ticked when every slot is busy.
function workersHtml(d) {
  const now = Date.now();
  const f = freeNow(d);
  const rows = RUN_LANES.filter(function (L) {
    return f[L[0]];
  });
  if (!rows.length) return "";
  let idle = 0;
  const items = rows.map(function (L) {
    const lane = L[0],
      fl = f[lane];
    const many = fl.slots > 1;
    const ok = !fl.free;
    if (!ok) idle += fl.free;
    const ends = d.sch.tasks
      .filter(function (t) {
        return t.running && t.lane === lane && t.end > now;
      })
      .map(function (t) {
        return t.end;
      });
    const nextEnd = ends.length ? Math.min.apply(null, ends) : 0;
    const word = jobWord(lane);
    let state, more;
    if (ok) {
      state = many ? fl.busy + "/" + fl.slots + " " + word : word;
      more = nextEnd
        ? (many ? "next free in " : "free in ") +
          CP.fmtDur((nextEnd - now) / 1000)
        : "";
    } else {
      state = many
        ? fl.busy + "/" + fl.slots + " " + word + " · " + fl.free + " free"
        : "free now";
      const t = fl.ready[0];
      more = t
        ? "start " +
          t.name +
          " " +
          (t.from === 0 ? "(build new)" : t.from + " → " + t.to)
        : "nothing ready in your queue";
    }
    const fxs = laneFx(d, lane, now);
    return (
      '<li class="wkrow"><button class="wk' +
      (ok ? " ok" : " idle") +
      '" data-act="sub" data-page="home" data-v="running" aria-label="' +
      esc(L[1] + ": " + state + (more ? ", " + more : "")) +
      '"><span class="mark" aria-hidden="true">' +
      (ok ? icon('<path d="M6 12.5l4 4 8-9"/>') : "") +
      '</span><span class="wt">' +
      esc(L[1]) +
      '</span><span class="ws">' +
      esc(state) +
      (more
        ? '<span class="muted"> · ' +
          esc(more).replace(
            /(\d+ → \d+|\(build new\))$/,
            '<span class="nw">$1</span>',
          ) +
          "</span>"
        : "") +
      "</span>" +
      (fxs.length
        ? '<span class="wfx">' +
          fxs
            .map(function (x) {
              return '<span class="pill fx">' + esc(x) + "</span>";
            })
            .join("") +
          "</span>"
        : "") +
      "</button>" +
      '<button class="btn icon wkadd" data-act="magicNew" data-lane="' +
      lane +
      '" aria-label="Add a magic item or helper used on ' +
      esc(L[1]) +
      '" title="Add item used">' +
      icon('<path d="M12 5v14M5 12h14"/>') +
      "</button></li>"
    );
  });
  return (
    '<section class="panel"><header><h2>Workers</h2><span class="sub">' +
    (idle
      ? '<span class="pill warn">' + idle + " idle</span>"
      : '<span class="pill max">all busy</span>') +
    '</span></header><ul class="workers">' +
    items.join("") +
    "</ul>" +
    (idle ? staleNote(d) : "") +
    "</section>"
  );
}
// Magic items working on a lane right now: potions until their hour ends (or from when they start), helpers on
// their upgrade. Shown as pills on the Workers rows.
function laneFx(d, lane, now) {
  const out = [];
  d.fx.used.forEach(function (u) {
    if (!u.on) return;
    const def = u.def,
      m = u.m;
    if (def.kind === "boost") {
      const lanes = def.pickLane && m.lane ? [m.lane] : def.lanes;
      if (lanes.indexOf(lane) < 0) return;
      const item = Object.keys(CP.MAGIC).find(function (k) {
        return CP.MAGIC[k] === def;
      });
      const b = CP.boostOf(item, m, def.pickLane ? null : APP.ov.magic);
      const end = m.at + b.mins * 60000;
      if (end <= now) return;
      out.push(
        def.n +
          (m.at > now
            ? " from " + tf.format(new Date(m.at))
            : " · " + CP.fmtDur((end - now) / 1000) + " left"),
      );
    } else if (def.kind === "helper" && def.lanes[0] === lane)
      out.push(def.n + " L" + (+m.lvl || 1));
  });
  d.fx.auto.forEach(function (a) {
    if (CP.HELPERS[a.helper].lane !== lane) return;
    // Only while the upgrade it helps is still running.
    const on = d.sch.tasks.some(function (t) {
      return t.running && t.id === a.id && t.from === a.from && t.end > now;
    });
    if (on) out.push(a.n + " L" + a.lvl);
  });
  return out;
}
const RUN_LANES = [
  ["builder", "Builders"],
  ["lab", "Laboratory"],
  ["pet", "Pet House"],
  ["bb", "Builder Base builders"],
  ["bblab", "Star Laboratory"],
];
function runningHtml(d, v, running) {
  const now = Date.now();
  const f = freeNow(d);
  let html = "";
  let anyFree = false;
  RUN_LANES.forEach(function (L) {
    const lane = L[0];
    const list = running.filter(function (t) {
      return t.lane === lane;
    });
    if (!laneOn(d, lane) && !list.length) return;
    const busy = list.filter(function (t) {
      return t.end > now;
    }).length;
    if (f[lane] && f[lane].free) anyFree = true;
    let head = "";
    if (lane === "builder") {
      const total = d.sch.builders;
      const free = Math.max(0, total - busy);
      const heroes = list.filter(function (t) {
        return t.cat === "hero" && t.end > now;
      }).length;
      head =
        busy +
        " of " +
        total +
        " upgrading" +
        (heroes
          ? " · " +
            heroes +
            " hero" +
            (heroes > 1 ? "es" : "") +
            " (max " +
            v.settings.maxHeroes +
            ")"
          : "") +
        (free ? ' <span class="pill warn">' + free + " free</span>" : "");
    } else if (lane === "bb") {
      const free = f.bb ? f.bb.free : 0;
      head =
        busy +
        " upgrading" +
        (free ? ' <span class="pill warn">' + free + " free</span>" : "");
    } else head = busy ? "researching" : '<span class="pill warn">free</span>';
    html +=
      '<section class="panel lane-' +
      lane +
      '"><header><h2 class="lanehead">' +
      catIcon(LANE_ICO[lane] || "other", "sm") +
      L[1] +
      '</h2><span class="sub">' +
      head +
      '</span></header><div class="list">' +
      (list.length
        ? list
            .map(function (t) {
              return runLi(d, t, now);
            })
            .join("")
        : '<p class="muted small">Nothing ' + jobWord(lane) + " here.</p>") +
      "</div>" +
      laneStartHtml(d, v, lane, f[lane]) +
      "</section>";
  });
  if (anyFree) html += staleNote(d);
  return (
    html ||
    '<section class="panel"><p class="muted">Nothing upgrading or researching in this export.</p></section>'
  );
}
function runLi(d, t, now) {
  const e = d.db.ent(t.id);
  const row = e ? CP.lvRow(e, t.to) : null;
  const total = row && row[3] ? row[3] : t.total || 0;
  const rem = Math.max(0, (t.end - now) / 1000);
  const done = rem <= 0;
  const pct = done
    ? 100
    : total && rem <= total
      ? Math.round(100 * (1 - rem / total))
      : null;
  return (
    '<div class="li run">' +
    catIcon(t.cat) +
    '<div><div class="t">' +
    esc(t.name) +
    ' <span class="muted">' +
    t.from +
    " → " +
    t.to +
    "</span>" +
    fxPills(t) +
    "</div>" +
    '<div class="s">' +
    (done ? "done, collect it in game" : "done " + when(t.end)) +
    (thenStart(d, t) ? " · " + esc(thenStart(d, t)) : "") +
    "</div>" +
    (pct !== null
      ? '<div class="track thin" role="progressbar" aria-label="' +
        esc(t.name) +
        ' progress" aria-valuenow="' +
        pct +
        '" aria-valuemin="0" aria-valuemax="100"><div class="fill" style="width:' +
        pct +
        '%"></div></div>'
      : "") +
    '</div><div class="r' +
    (done ? " due" : "") +
    '">' +
    (done ? "done" : rel(t.end)) +
    "</div></div>"
  );
}
function durShort(sec) {
  return sec >= 2 * CP.DAY
    ? CP.fmtNum(Math.round(sec / CP.DAY)) + "d"
    : CP.fmtDur(sec);
}
function progPanel(d, v, vil) {
  const st = d.state;
  const cur = vil === "h" ? st.th : st.bh;
  const max = Math.max(cur, CP.maxHall(d.db, vil));
  const key = APP.cur + ":" + vil;
  ui.progT = ui.progT || {};
  const target = Math.min(max, ui.progT[key] || cur);
  const P = CP.progressDetail(
    st,
    d.db,
    v.manual,
    vil,
    target,
    (+v.settings.unknownDays || 7) * CP.DAY,
  );
  const hall = vil === "h" ? "TH" : "BH";
  let opts = "";
  for (let t = Math.max(1, cur - 3); t <= max; t++)
    opts +=
      '<option value="' +
      t +
      '"' +
      (t === target ? " selected" : "") +
      ">" +
      hall +
      t +
      (t === cur ? " (now)" : "") +
      "</option>";
  // incomplete data note for targets above the current hall
  let note = "";
  if (target > cur) {
    const k = String(target),
      kp = String(target - 1);
    const ents = d.db.all().filter(function (e) {
      return e.v === vil && e.cnt;
    });
    const known = ents.filter(function (e) {
        return e.cnt[k] !== undefined;
      }).length,
      prev = ents.filter(function (e) {
        return e.cnt[kp] !== undefined;
      }).length;
    if (known < prev * 0.7)
      note =
        '<div class="notice">' +
        hall +
        target +
        " data is incomplete, so this target is a rough guide. Add what you know in Database.</div>";
  }
  let html =
    '<section class="panel"><header><div><h2>' +
    (vil === "h" ? "Home village" : "Builder Base") +
    '</h2><div class="sub">' +
    (target === cur
      ? "max for your " + hall + cur
      : "what " + hall + target + " max needs") +
    "</div></div>" +
    '<label class="f inline"><span>Target</span><select data-change="progT" data-vil="' +
    vil +
    '" aria-label="Target ' +
    (vil === "h" ? "Town Hall" : "Builder Hall") +
    '">' +
    opts +
    "</select></label></header>" +
    note +
    '<div class="progtop"><span class="big">' +
    P.pct.toFixed(1) +
    '%</span><span class="sub">of upgrade time done · ' +
    durShort(P.tLeft) +
    " left, all " +
    (vil === "b" ? "builder and Star Lab" : "builder, lab and pet") +
    " time added up" +
    (P.guessed ? " (some times guessed)" : "") +
    "</span></div>" +
    '<div class="pcats">';
  const sep = function (c) {
    return c.cat === "wall" || c.cat === "equipment";
  };
  const own = P.cats.filter(sep);
  P.cats
    .filter(function (c) {
      return !sep(c);
    })
    .concat(own)
    .forEach(function (c, n, all) {
      if (own.length && c === own[0])
        html +=
          '</div><h3 class="psep">Walls and hero equipment</h3><p class="tiny muted pnote">Counted by levels, not time, and not part of the ' +
          hall +
          ' progress above.</p><div class="pcats">';
      const k = vil + ":" + c.cat;
      const open = !!(ui.progOpen && ui.progOpen[k]);
      const todo = c.items.filter(function (it) {
        return it.pct < 100;
      });
      const maxed = c.items.filter(function (it) {
        return it.pct >= 100;
      });
      html +=
        '<div class="pcat"><button class="bar pbar" data-act="progCat" data-k="' +
        k +
        '" aria-expanded="' +
        open +
        '">' +
        catIcon(c.cat, "sm") +
        '<span class="pl">' +
        esc(c.label) +
        ' <span class="tiny muted">' +
        (c.cat === "wall"
          ? CP.fmtNum(c.maxed) + " of " + CP.fmtNum(c.total) + " pieces maxed"
          : maxed.length + " of " + c.items.length + " maxed") +
        (c.byLevel && !sep(c)
          ? " · by levels"
          : c.tLeft
            ? " · " + durShort(c.tLeft) + " left"
            : "") +
        '</span></span><div class="track"><div class="fill' +
        (c.pct < 70 ? " lo" : "") +
        '" style="width:' +
        c.pct +
        '%"></div></div><span class="v">' +
        c.pct.toFixed(1) +
        '%</span><span class="chev" aria-hidden="true">›</span></button>';
      if (open) {
        html +=
          '<div class="pitems">' +
          todo
            .map(function (it) {
              const lvs = Object.keys(it.lv)
                .map(Number)
                .sort(function (a, b) {
                  return b - a;
                })
                .map(function (l) {
                  return "L" + l + (it.lv[l] > 1 ? " ×" + it.lv[l] : "");
                })
                .join(", ");
              const parts = [];
              if (it.locked)
                parts.push(
                  ["troop", "spell", "siege", "hero", "pet"].indexOf(c.cat) >= 0
                    ? "not unlocked"
                    : "not built",
                );
              else {
                parts.push(lvs);
                if (it.need > it.have)
                  parts.push(it.need - it.have + " more to build");
              }
              parts.push("max " + it.cap);
              if (it.tLeft)
                parts.push(
                  durShort(it.tLeft) +
                    " left" +
                    (it.guessed ? " (guessed)" : ""),
                );
              return (
                '<div class="pit"><div><div class="t">' +
                esc(it.name) +
                (it.running
                  ? ' <span class="pill">' + jobWord(null, c.cat) + "</span>"
                  : "") +
                '</div><div class="s">' +
                esc(parts.join(" · ")) +
                "</div>" +
                '<div class="track thin"><div class="fill' +
                (it.pct < 70 ? " lo" : "") +
                '" style="width:' +
                it.pct +
                '%"></div></div></div><span class="v">' +
                Math.floor(it.pct) +
                "%</span></div>"
              );
            })
            .join("") +
          (maxed.length
            ? '<p class="tiny muted pmax">Maxed: ' +
              esc(
                maxed
                  .map(function (it) {
                    return it.name;
                  })
                  .join(", "),
              ) +
              "</p>"
            : "") +
          (!todo.length ? '<p class="small muted">All maxed.</p>' : "") +
          "</div>";
      }
      html += "</div>";
    });
  return html + "</div></section>";
}
function kpi(k, v, h) {
  return (
    '<div class="kpi"><span class="k">' +
    esc(k) +
    '</span><span class="v">' +
    esc(v) +
    '</span><span class="h">' +
    esc(h) +
    "</span></div>"
  );
}
function taskLi(d, t) {
  const then = thenStart(d, t);
  return (
    '<div class="li lane-' +
    t.lane +
    '">' +
    catIcon(t.cat, "sm") +
    '<div><div class="t">' +
    esc(t.name) +
    " " +
    t.from +
    " → " +
    t.to +
    '</div><div class="s">' +
    LANE_LABEL[t.lane] +
    " · done " +
    when(t.end) +
    (then ? " · " + esc(then) : "") +
    '</div></div><div class="r">' +
    rel(t.end) +
    "</div></div>"
  );
}
function nextFree(d) {
  const f = freeNow(d);
  const lanesSeen = {};
  const out = [];
  ["builder", "lab", "pet"].forEach(function (l) {
    if (f[l])
      f[l].ready.forEach(function (t) {
        out.push(t);
        lanesSeen[l] = (lanesSeen[l] || 0) + 1;
      });
  });
  const max = Math.max(8, out.length);
  d.sch.tasks
    .filter(function (t) {
      return (
        !t.running &&
        out.indexOf(t) < 0 &&
        t.lane !== "bb" &&
        t.lane !== "bblab"
      );
    })
    .sort(function (a, b) {
      return a.start - b.start;
    })
    .forEach(function (t) {
      const k = t.lane;
      lanesSeen[k] = (lanesSeen[k] || 0) + 1;
      if (out.length < max && lanesSeen[k] <= (k === "builder" ? 4 : 1))
        out.push(t);
    });
  return out;
}
// Every pair of exports in a row, newest first: what finished in between. Parsed once per village (kept on d).
function changeLog(d) {
  if (d.log) return d.log;
  const v = d.v;
  const log = [];
  let prev = null;
  v.snaps.forEach(function (sn, i) {
    let st;
    try {
      st =
        i === v.snaps.length - 1 && d.state
          ? d.state
          : CP.parseExport(sn.raw, d.db);
    } catch (e) {
      return;
    }
    if (prev) log.push({ a: prev.ts, b: st.ts, df: CP.diff(prev, st, d.db) });
    prev = st;
  });
  return (d.log = log.reverse());
}
const CHG_PAGE = 10;
function changesHtml(d, v) {
  const log = changeLog(d);
  if (!log.length) return "";
  const latest = log[0];
  const withDone = log.filter(function (g) {
    return g.df.done.length;
  });
  let ups = 0,
    lvls = 0;
  withDone.forEach(function (g) {
    ups += g.df.done.length;
    g.df.done.forEach(function (x) {
      lvls += x.levels;
    });
  });
  const shown = withDone.slice(0, ui.chgN || CHG_PAGE);
  let h =
    '<section class="panel"><header><h2>Started since your previous export</h2><span class="sub">' +
    esc(day(latest.a)) +
    " → " +
    esc(day(latest.b)) +
    "</span></header>" +
    (latest.df.started.length
      ? '<div class="list">' +
        latest.df.started
          .map(function (x) {
            return (
              '<div class="li"><div><div class="t">' +
              esc(x.name) +
              " " +
              x.from +
              " → " +
              x.to +
              '</div><div class="s">done ' +
              esc(when(x.end)) +
              '</div></div><div class="r">' +
              esc(rel(x.end)) +
              "</div></div>"
            );
          })
          .join("") +
        "</div>"
      : '<p class="muted small">Nothing new started.</p>') +
    "</section>" +
    '<section class="panel"><header><h2>Finished</h2><span class="sub">' +
    ups +
    " upgrade" +
    (ups === 1 ? "" : "s") +
    ", " +
    lvls +
    " level" +
    (lvls === 1 ? "" : "s") +
    " since " +
    esc(day(v.snaps[0].ts)) +
    "</span></header>" +
    (withDone.length
      ? ""
      : '<p class="muted small">Nothing finished between your exports yet.</p>');
  shown.forEach(function (g) {
    const items = g.df.done.slice().sort(function (x, y) {
      return (y.at || 0) - (x.at || 0);
    });
    h +=
      '<h3 class="chgday">' +
      esc(day(g.b)) +
      ' export <span class="muted">· ' +
      items.length +
      " finished, " +
      esc(CP.fmtDur((g.b - g.a) / 1000)) +
      " after the one before</span></h3>" +
      '<div class="list">' +
      items
        .map(function (x) {
          return (
            '<div class="li"><div><div class="t">' +
            esc(x.name) +
            (x.levels > 1 ? " +" + x.levels + " levels" : "") +
            '</div><div class="s">' +
            esc(lvDelta(x.from, x.to)) +
            '</div></div><div class="r small muted">' +
            (x.at ? esc(when(x.at)) : "in between") +
            "</div></div>"
          );
        })
        .join("") +
      "</div>";
  });
  if (withDone.length > shown.length)
    h +=
      '<div class="row"><button class="btn" data-act="chgMore">Show older (' +
      (withDone.length - shown.length) +
      " more exports)</button></div>";
  return h + "</section>";
}
function diffHtml(df2) {
  let h = "";
  h +=
    "<h3>Finished</h3>" +
    (df2.done.length
      ? '<ul class="small">' +
        df2.done
          .map(function (x) {
            return (
              "<li>" +
              esc(x.name) +
              ": +" +
              x.levels +
              " level" +
              (x.levels > 1 ? "s" : "") +
              ' <span class="muted">(' +
              lvMap(x.from) +
              " → " +
              lvMap(x.to) +
              ")</span></li>"
            );
          })
          .join("") +
        "</ul>"
      : '<p class="muted small">Nothing new.</p>');
  h +=
    "<h3>Started</h3>" +
    (df2.started.length
      ? '<ul class="small">' +
        df2.started
          .map(function (x) {
            return (
              "<li>" +
              esc(x.name) +
              " " +
              x.from +
              " → " +
              x.to +
              ' <span class="muted">done ' +
              when(x.end) +
              "</span></li>"
            );
          })
          .join("") +
        "</ul>"
      : '<p class="muted small">Nothing new.</p>');
  return h;
}
// Only the copies that changed: {8:1,9:1,10:1} → {9:2,10:1} reads "L8 → L9"; a new copy reads "new → L3".
function lvDelta(from, to) {
  const a = Object.assign({}, from),
    b = Object.assign({}, to);
  Object.keys(b).forEach(function (k) {
    const n = Math.min(a[k] || 0, b[k]);
    if (n) {
      a[k] -= n;
      b[k] -= n;
    }
  });
  const side = function (m) {
    const o = {};
    Object.keys(m).forEach(function (k) {
      if (m[k] > 0) o[k] = m[k];
    });
    return o;
  };
  const fa = side(a),
    fb = side(b);
  return (Object.keys(fa).length ? lvMap(fa) : "new") + " → " + lvMap(fb);
}
function lvMap(m) {
  return (
    Object.keys(m)
      .map(function (k) {
        return (m[k] > 1 ? m[k] + "×" : "") + "L" + k;
      })
      .join(", ") || "—"
  );
}
