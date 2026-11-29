// ---------- Reminders ----------
const LANE_FREE = {
  builder: "Builder free",
  lab: "Lab free",
  pet: "Pet House free",
  bb: "Builder Base builder free",
  bblab: "Star Lab free",
};
function vColor(vid) {
  const ids = Object.keys(APP.villages);
  const i = ids.indexOf(vid);
  return [
    "var(--accent)",
    "var(--elixir)",
    "var(--dark)",
    "var(--good)",
    "var(--bad)",
    "var(--muted)",
  ][i % 6];
}
// One render asks for the list several times (badges, sub-tabs, the list), so it is kept until the render ends.
let remCache = null;
function allReminders() {
  if (remCache) return remCache;
  const out = [];
  const now = Date.now();
  const horizon = now + 14 * 86400000;
  Object.keys(APP.villages).forEach(function (vid) {
    const d = deriveFor(vid);
    if (!d.sch) return;
    const v = d.v;
    d.sch.tasks.forEach(function (t) {
      if (!t.running && !(ui.remPlanned && t.end <= horizon)) return;
      const next = nextOf(d, t);
      const id =
        vid +
        "|" +
        t.lane +
        "|" +
        t.name +
        "|" +
        t.to +
        "|" +
        Math.round(t.end / 60000);
      out.push({
        id: id,
        vid: vid,
        vname: v.name,
        kind: t.running ? "run" : "plan",
        lane: t.lane,
        at: t.end,
        title: t.name + " " + t.from + " → " + t.to + " done",
        sub:
          (LANE_FREE[t.lane] || "Free") +
          (next
            ? " · next: " + next.name + " " + next.from + " → " + next.to
            : ""),
        done: !!APP.prefs.ack[id],
      });
    });
    // Slots that are free now with nothing finishing into them (idle when the export was taken, or waiting on the
    // heroes-at-once rule) get their own "Start" reminder; a finished timer's reminder already names its next upgrade.
    const f = freeNow(d);
    Object.keys(f).forEach(function (lane) {
      f[lane].ready.forEach(function (t) {
        if (
          d.sch.tasks.some(function (x) {
            return (
              x.running &&
              x.lane === t.lane &&
              Math.abs(x.end - t.start) < 60000
            );
          })
        )
          return;
        const id =
          vid +
          "|start|" +
          t.lane +
          "|" +
          t.name +
          "|" +
          t.to +
          "|" +
          Math.round(t.start / 60000);
        out.push({
          id: id,
          vid: vid,
          vname: v.name,
          kind: "free",
          lane: t.lane,
          at: t.start,
          title:
            "Start " +
            t.name +
            " " +
            (t.from === 0 ? "(build new)" : t.from + " → " + t.to),
          sub: (LANE_FREE[t.lane] || "Free") + " · takes " + CP.fmtDur(t.secs),
          done: !!APP.prefs.ack[id],
        });
      });
    });
  });
  APP.reminders.forEach(function (r) {
    out.push({
      id: "c|" + r.id,
      rid: r.id,
      vid: r.vid,
      vname:
        r.vid === "all"
          ? "All villages"
          : (APP.villages[r.vid] || {}).name || "Deleted village",
      kind: "custom",
      at: r.at,
      title: r.title,
      sub:
        (r.notes || "") +
        (r.repeat && r.repeat !== "none"
          ? (r.notes ? " · " : "") + "repeats " + r.repeat
          : ""),
      done: !!r.done,
      repeat: r.repeat,
    });
  });
  out.sort(function (a, b) {
    return a.at - b.at;
  });
  if (rendering) remCache = out;
  return out;
}
function dueCount() {
  try {
    const now = Date.now();
    return allReminders().filter(function (r) {
      return !r.done && r.at <= now;
    }).length;
  } catch (e) {
    return 0;
  }
}
// Sub-tabs split by base; the worker chips (Builders / Labs) narrow any of them.
const REM_KINDS = [
  ["all", "All"],
  ["home", "Home village"],
  ["bb", "Builder Base"],
  ["custom", "Mine"],
];
const REM_WORKERS = [
  ["any", "All workers"],
  ["build", "Builders"],
  ["lab", "Labs"],
];
const REM_LANES = {
  home: { builder: 1, lab: 1, pet: 1 },
  bb: { bb: 1, bblab: 1 },
  build: { builder: 1, bb: 1 },
  lab: { lab: 1, pet: 1, bblab: 1 },
};
const REM_WINDOWS = [
  ["1", "24 hours"],
  ["3", "3 days"],
  ["7", "7 days"],
  ["14", "14 days"],
  ["all", "Any time"],
];
function remKindOk(r, k) {
  if (k === "custom") return r.kind === "custom";
  if (k === "home" || k === "bb") return !!REM_LANES[k][r.lane];
  return true;
}
// Your own reminders aren't tied to a worker, so the worker chips never hide them.
function remWorkerOk(r) {
  if (r.kind === "custom") return true;
  if (ui.remWk === "build" || ui.remWk === "lab")
    return !!REM_LANES[ui.remWk][r.lane];
  return true;
}
// The village and window filters, without the sub-tab (so each sub-tab can show its own due count).
function remBase() {
  const now = Date.now();
  const w = ui.remW === "all" ? Infinity : now + +ui.remW * 86400000;
  if (ui.remV !== "all" && !APP.villages[ui.remV]) ui.remV = "all";
  return allReminders().filter(function (r) {
    if (ui.remV !== "all" && r.vid !== ui.remV && r.vid !== "all") return false;
    if (!ui.remDone && r.done) return false;
    if (r.at > w) return false;
    return remWorkerOk(r);
  });
}
// Reads the sub-tab straight from ui.sub, so the list always matches the tab that was just tapped.
function filteredReminders() {
  const k = sub("reminders", REM_KINDS);
  return remBase().filter(function (r) {
    return remKindOk(r, k);
  });
}
function pReminders(d, v) {
  const k = sub("reminders", REM_KINDS);
  const base = remBase();
  const list = base.filter(function (r) {
    return remKindOk(r, k);
  });
  const now = Date.now();
  const sod = new Date();
  sod.setHours(0, 0, 0, 0);
  const t0 = sod.getTime();
  const groups = [
    [
      "Due now",
      function (r) {
        return r.at <= now;
      },
    ],
    [
      "Later today",
      function (r) {
        return r.at < t0 + 86400000;
      },
    ],
    [
      "Tomorrow",
      function (r) {
        return r.at < t0 + 2 * 86400000;
      },
    ],
    [
      "This week",
      function (r) {
        return r.at < t0 + 7 * 86400000;
      },
    ],
    [
      "Later",
      function () {
        return true;
      },
    ],
  ];
  const used = new Set();
  const vids = Object.keys(APP.villages);
  const vchips = [["all", "All villages"]].concat(
    Object.values(APP.villages).map(function (x) {
      return [x.id, x.name];
    }),
  );
  function pick(id, ch, label, cur, opts) {
    return (
      '<label class="f" for="' +
      id +
      '"><span>' +
      label +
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
  const due = function (kk) {
    return base.filter(function (r) {
      return !r.done && r.at <= now && remKindOk(r, kk);
    }).length;
  };
  let h =
    subtabs(
      "reminders",
      REM_KINDS.map(function (x) {
        const n = due(x[0]);
        return [x[0], x[1], n || ""];
      }),
    ) +
    '<section class="panel remtop"><header><h1>Reminders</h1><button class="btn sm primary" data-act="remNew">Add reminder</button></header>' +
    '<div class="remfilt">' +
    (vids.length > 1 ? pick("rem-v", "remV", "Village", ui.remV, vchips) : "") +
    pick("rem-w", "remW", "Within", ui.remW, REM_WINDOWS) +
    (k !== "custom"
      ? pick("rem-wk", "remWk", "Workers", ui.remWk, REM_WORKERS)
      : "") +
    "</div>" +
    '<div class="row small">' +
    (k !== "custom"
      ? '<label class="row" for="rem-planned"><input type="checkbox" id="rem-planned" data-change="remPlanned"' +
        (ui.remPlanned ? " checked" : "") +
        "> Include planned upgrades</label>"
      : "") +
    '<label class="row" for="rem-done"><input type="checkbox" id="rem-done" data-change="remDone"' +
    (ui.remDone ? " checked" : "") +
    "> Show done</label></div>" +
    '<div class="row"><button class="btn sm" data-act="remIcsAll">Add these to my calendar</button>' +
    notifyBtn() +
    "</div></section>";
  if (!list.length) {
    const wider =
      ui.remW !== "all" &&
      allReminders().some(function (r) {
        return remKindOk(r, k) && remWorkerOk(r) && (ui.remDone || !r.done);
      });
    h +=
      '<section class="panel empty"><p class="muted">' +
      (k === "custom"
        ? "No reminders of your own " +
          (ui.remW === "all" ? "yet." : "in the next " + winLabel() + ".")
        : "Nothing" +
          (ui.remWk === "build"
            ? " for builders"
            : ui.remWk === "lab"
              ? " for labs"
              : "") +
          (ui.remW === "all" ? "." : " in the next " + winLabel() + ".")) +
      '</p><div class="row">' +
      (wider
        ? '<button class="btn sm" data-act="remAnyTime">Show any time</button>'
        : "") +
      (k === "custom"
        ? '<button class="btn sm primary" data-act="remNew">Add reminder</button>'
        : "") +
      "</div></section>";
  }
  groups.forEach(function (g, gi) {
    const items = list.filter(function (r) {
      return !used.has(r.id) && g[1](r);
    });
    items.forEach(function (r) {
      used.add(r.id);
    });
    if (!items.length) return;
    const open = items.filter(function (r) {
      return !r.done;
    }).length;
    h +=
      '<section class="panel"><header class="remgrp"><h2>' +
      g[0] +
      '</h2><span class="sub">' +
      items.length +
      "</span>" +
      (gi === 0 && open > 1
        ? '<button class="btn sm" data-act="remAllDone">Mark all done</button>'
        : "") +
      '</header><div class="list">' +
      items.map(remLi).join("") +
      "</div></section>";
  });
  return h;
}
function winLabel() {
  const w = REM_WINDOWS.find(function (o) {
    return o[0] === ui.remW;
  });
  return w ? w[1].toLowerCase() : "";
}
// Marks one reminder done (or not done). Repeating reminders move to their next time instead.
function remToggle(id) {
  if (id.indexOf("c|") === 0) {
    const r = APP.reminders.find(function (x) {
      return "c|" + x.id === id;
    });
    if (!r) return "";
    if (!r.done && r.repeat && r.repeat !== "none") {
      const step = r.repeat === "daily" ? 86400000 : 7 * 86400000;
      do {
        r.at += step;
      } while (r.at <= Date.now());
      return "Next one: " + when(r.at);
    }
    r.done = !r.done;
    return r.done ? "Marked done" : "Marked not done";
  }
  if (APP.prefs.ack[id]) {
    delete APP.prefs.ack[id];
    return "Marked not done";
  }
  APP.prefs.ack[id] = Date.now();
  return "Marked done";
}
function remLi(r) {
  const now = Date.now();
  const overdue = !r.done && r.at <= now;
  const kindPill =
    r.kind === "custom"
      ? '<span class="pill">reminder</span>'
      : r.kind === "free"
        ? '<span class="pill warn">free now</span>'
        : r.kind === "run"
          ? '<span class="pill run">' + jobWord(r.lane) + "</span>"
          : '<span class="pill">planned</span>';
  const doneLabel = r.done ? "Undo" : r.kind === "free" ? "Started" : "Done";
  return (
    '<div class="li rem' +
    (r.done ? " done" : "") +
    '"><span class="vbar" style="background:' +
    (r.vid === "all" ? "var(--ink)" : vColor(r.vid)) +
    '"></span><div><div class="t">' +
    esc(r.title) +
    '</div><div class="s">' +
    (Object.keys(APP.villages).length > 1 || r.vid === "all"
      ? "<b>" + esc(r.vname) + "</b> · "
      : "") +
    esc(when(r.at)) +
    (r.sub ? " · " + esc(r.sub) : "") +
    '</div><div class="row" style="margin-top:4px">' +
    kindPill +
    '<button class="btn sm' +
    (overdue ? " primary" : "") +
    '" data-act="remDone" data-id="' +
    esc(r.id) +
    '" aria-label="' +
    esc(doneLabel + ": " + r.title) +
    '">' +
    doneLabel +
    "</button>" +
    (r.kind === "custom"
      ? '<button class="btn sm" data-act="remEdit" data-id="' +
        esc(r.rid) +
        '">Edit</button>'
      : "") +
    '<button class="btn sm" data-act="remIcs" data-id="' +
    esc(r.id) +
    '" aria-label="Add to calendar: ' +
    esc(r.title) +
    '" title="Add to calendar">' +
    icon('<path d="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4"/>') +
    "</button>" +
    '</div></div><div class="r' +
    (overdue ? " due" : "") +
    '">' +
    (r.done ? "done" : rel(r.at).replace("done", "now")) +
    "</div></div>"
  );
}
function notifyBtn() {
  if (FRAMED || typeof Notification === "undefined") return "";
  if (Notification.permission === "granted" && APP.prefs.notify)
    return '<button class="btn sm" data-act="notifyOff">Notifications on</button>';
  return '<button class="btn sm" data-act="notifyOn">Notify me while the app is open</button>';
}
function remForm(r) {
  r = r || {
    id: "",
    vid: APP.cur || "all",
    title: "",
    at: Date.now() + 3600000,
    repeat: "none",
    notes: "",
  };
  const local = new Date(r.at - new Date(r.at).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  const vopts = [["all", "All villages"]].concat(
    Object.values(APP.villages).map(function (x) {
      return [x.id, x.name];
    }),
  );
  sheet(
    "<header><h2>" +
      (r.id ? "Edit reminder" : "New reminder") +
      '</h2><button class="btn sm" data-act="closeSheet">Close</button></header>' +
      '<div class="fields"><label class="f" style="grid-column:1/-1"><span>What</span><input type="text" id="rf-title" value="' +
      esc(r.title) +
      '" placeholder="e.g. Gold Pass ends: dump storages into walls"></label>' +
      '<label class="f"><span>Village</span><select id="rf-vid">' +
      vopts
        .map(function (o) {
          return (
            '<option value="' +
            esc(o[0]) +
            '"' +
            (r.vid === o[0] ? " selected" : "") +
            ">" +
            esc(o[1]) +
            "</option>"
          );
        })
        .join("") +
      "</select></label>" +
      '<label class="f"><span>When</span><input type="datetime-local" id="rf-at" value="' +
      esc(local) +
      '"></label>' +
      '<label class="f"><span>Repeat</span><select id="rf-rep">' +
      [
        ["none", "Never"],
        ["daily", "Daily"],
        ["weekly", "Weekly"],
      ]
        .map(function (o) {
          return (
            '<option value="' +
            o[0] +
            '"' +
            (r.repeat === o[0] ? " selected" : "") +
            ">" +
            o[1] +
            "</option>"
          );
        })
        .join("") +
      "</select></label>" +
      '<label class="f" style="grid-column:1/-1"><span>Notes</span><input type="text" id="rf-notes" value="' +
      esc(r.notes || "") +
      '"></label></div>' +
      '<div class="row"><button class="btn primary" data-act="remSave" data-id="' +
      esc(r.id) +
      '">Save reminder</button>' +
      (r.id
        ? '<button class="btn danger" data-act="remDelete" data-id="' +
          esc(r.id) +
          '">Delete</button>'
        : "") +
      "</div>",
  );
  const el = document.getElementById("rf-title");
  if (el) el.focus();
}
function remEvent(r) {
  return {
    start: r.at,
    title: r.vname + ": " + r.title,
    desc: r.sub || "",
    uid: r.id,
  };
}
function notifyCheck() {
  if (
    FRAMED ||
    typeof Notification === "undefined" ||
    Notification.permission !== "granted" ||
    !APP.prefs.notify
  )
    return;
  const now = Date.now();
  let changed = false;
  allReminders().forEach(function (r) {
    if (
      r.done ||
      r.at > now ||
      r.at < now - 6 * 3600000 ||
      APP.prefs.notified[r.id]
    )
      return;
    APP.prefs.notified[r.id] = now;
    changed = true;
    const opts = {
      body: r.vname + (r.sub ? " · " + r.sub : ""),
      tag: r.id,
      icon: "icon-192.png",
    };
    if (navigator.serviceWorker && navigator.serviceWorker.controller)
      navigator.serviceWorker.ready
        .then(function (reg) {
          reg.showNotification(r.title, opts);
        })
        .catch(function () {});
    else {
      try {
        new Notification(r.title, opts);
      } catch (e) {}
    }
  });
  if (changed) {
    const keys = Object.keys(APP.prefs.notified);
    if (keys.length > 500)
      keys
        .sort(function (a, b) {
          return APP.prefs.notified[a] - APP.prefs.notified[b];
        })
        .slice(0, keys.length - 500)
        .forEach(function (k) {
          delete APP.prefs.notified[k];
        });
    save();
  }
}
