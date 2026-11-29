// ---------- start next ----------
// Free builders and labs, and what the plan says to start in them (CP.startNow).
// Shown on Home (Overview and Running), Calendar (Free now panel, "then start" lines, phone calendar export) and as Reminders.
function laneOn(d, lane) {
  const st = d.state;
  const has = function (id) {
    return st.items[id] && st.items[id].entries.length;
  };
  if (lane === "pet") return !!has(CP.ID.PH);
  if (lane === "bb") return !!st.bh;
  if (lane === "bblab")
    return (
      !!st.bh &&
      (!!has(CP.ID.SL) ||
        d.sch.tasks.some(function (t) {
          return t.lane === "bblab";
        }))
    );
  return true;
}
function freeNow(d) {
  const f = CP.startNow(d.sch, Date.now());
  Object.keys(f).forEach(function (lane) {
    if (!laneOn(d, lane)) delete f[lane];
  });
  return f;
}
// "2 builders and the Laboratory are free" for the lanes in `lanes`; '' when none are free.
function freeSummary(f, lanes) {
  const parts = [];
  lanes.forEach(function (l) {
    const x = f[l];
    if (!x || !x.free) return;
    if (l === "builder" || l === "bb")
      parts.push([
        x.free +
          " " +
          (l === "bb" ? "Builder Base builder" : "builder") +
          (x.free > 1 ? "s" : ""),
        x.free > 1,
      ]);
    else parts.push(["the " + LANE_LABEL[l], false]);
  });
  if (!parts.length) return "";
  const txt =
    parts.length === 1
      ? parts[0][0]
      : parts
          .slice(0, -1)
          .map(function (p) {
            return p[0];
          })
          .join(", ") +
        " and " +
        parts[parts.length - 1][0];
  return (
    txt.charAt(0).toUpperCase() +
    txt.slice(1) +
    (parts.length > 1 || parts[0][1] ? " are free" : " is free")
  );
}
// One slot of a lane, for "Builder free now" / "Builder frees Mon".
const LANE_ONE = {
  builder: "Builder",
  lab: "Laboratory",
  pet: "Pet House",
  bb: "Builder Base builder",
  bblab: "Star Lab",
};
function nextOf(d, t) {
  return CP.nextAfter(d.sch, t);
}
function thenStart(d, t) {
  const n = nextOf(d, t);
  return n ? "then start " + n.name + " " + n.from + " → " + n.to : "";
}
// Two free builders starting the same level on two copies (Firecrackers 7 → 8 twice) show as one row, "×2".
function sameJobs(ts) {
  const out = [];
  ts.forEach(function (t) {
    const g = out.find(function (x) {
      return x.t.id === t.id && x.t.from === t.from && x.t.to === t.to;
    });
    if (g) g.n++;
    else out.push({ t: t, n: 1 });
  });
  return out;
}
function startLi(t, n) {
  const cost =
    t.cost === null || t.cost === undefined ? "" : " · " + amt(t.cost, t.res);
  return (
    '<div class="li run start">' +
    catIcon(t.cat) +
    '<div><div class="t">' +
    esc(t.name) +
    ' <span class="muted">' +
    (t.from === 0 ? "build new" : t.from + " → " + t.to) +
    (n > 1 ? " ×" + n : "") +
    "</span></div>" +
    '<div class="s">' +
    esc(LANE_ONE[t.lane]) +
    " · takes " +
    esc(CP.fmtDur(t.secs)) +
    (t.unknown ? " (guessed)" : "") +
    cost +
    '</div></div><div class="r due">start now</div></div>'
  );
}
// The export can't show upgrades started in game after it was copied, so say what the suggestion is based on.
function staleNote(d) {
  const age = (Date.now() - d.state.ts) / 1000;
  return age > 3600
    ? '<p class="tiny muted">Based on the export from ' +
        esc(when(d.state.ts)) +
        '. Started something since? <a href="#files/import" data-act="goSub" data-tab="files" data-v="import">Import a fresh export</a>.</p>'
    : "";
}
// What a free slot in one lane should do: start the ready tasks, or say why nothing can start.
function laneStartHtml(d, v, lane, fl) {
  if (!fl || !fl.free) return "";
  let h =
    '<div class="startnext"><h3>Start next</h3><div class="list">' +
    sameJobs(fl.ready)
      .map(function (g) {
        return startLi(g.t, g.n);
      })
      .join("") +
    "</div>";
  const idle = fl.free - fl.ready.length;
  if (idle > 0) {
    const what =
      lane === "builder" || lane === "bb"
        ? idle + " builder" + (idle > 1 ? "s stay" : " stays") + " free"
        : "It stays free";
    if (fl.next) {
      const why =
        fl.next.cat === "hero" && lane === "builder"
          ? " (heroes upgrading at once is set to " +
            esc(v.settings.maxHeroes) +
            ")"
          : "";
      h +=
        '<p class="small muted">' +
        what +
        " until " +
        esc(when(fl.next.start)) +
        why +
        ": next in your queue is " +
        esc(fl.next.name) +
        " " +
        fl.next.from +
        " → " +
        fl.next.to +
        '. <a href="#plan/queue" data-act="planQueue" data-lane="' +
        lane +
        '">Change the queue</a></p>';
    } else {
      h +=
        '<p class="small muted">Your ' +
        esc(LANE_LABEL[lane]) +
        ' queue is empty. <a href="#plan/queue" data-act="planQueue" data-lane="' +
        lane +
        '">Add upgrades in Plan</a></p>';
    }
  }
  return h + "</div>";
}
// Every lane's ready tasks in one panel (Calendar). Empty when nothing can start now.
function freePanel(d, lanes) {
  const f = freeNow(d);
  const ready = lanes.reduce(function (a, l) {
    return a.concat(f[l] ? f[l].ready : []);
  }, []);
  if (!ready.length) return "";
  return (
    '<section class="panel"><header><h2>Free now</h2><span class="sub">' +
    esc(freeSummary(f, lanes)) +
    '</span></header><div class="list">' +
    ready.map(startLi).join("") +
    "</div>" +
    staleNote(d) +
    "</section>"
  );
}
