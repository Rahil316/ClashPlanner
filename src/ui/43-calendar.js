// ---------- Calendar ----------
function pCalendar(d, v) {
  const now = new Date();
  if (!ui.calMonth) ui.calMonth = [now.getFullYear(), now.getMonth()];
  const y = ui.calMonth[0],
    m = ui.calMonth[1];
  const first = new Date(y, m, 1);
  const startDow = (first.getDay() + 6) % 7;
  const start = new Date(y, m, 1 - startDow);
  const tasks = d.sch.tasks.filter(function (t) {
    return ui.calLanes[t.lane];
  });
  const byDay = {};
  tasks.forEach(function (t) {
    const k = new Date(t.end).toDateString();
    (byDay[k] = byDay[k] || []).push(t);
  });
  const ccur = sub("calendar", [["month"], ["agenda"]]);
  const lanesRow =
    '<div class="row small">' +
    [
      ["builder", "Builders"],
      ["lab", "Lab"],
      ["pet", "Pets"],
      ["bb", "Builder Base"],
      ["bblab", "Star Lab"],
    ]
      .map(function (o) {
        return (
          '<label class="row lane-' +
          o[0] +
          '" for="cal-' +
          o[0] +
          '"><input type="checkbox" id="cal-' +
          o[0] +
          '" data-calLane="' +
          o[0] +
          '"' +
          (ui.calLanes[o[0]] ? " checked" : "") +
          '><span class="dot"></span>' +
          o[1] +
          "</label>"
        );
      })
      .join("") +
    '<button class="btn sm" data-act="ics">Export to phone calendar</button></div>';
  if (ccur === "agenda") {
    const nowMs = Date.now();
    const upcoming = tasks
      .filter(function (t) {
        return t.end >= nowMs - 3600000 && t.end <= nowMs + 60 * 86400000;
      })
      .sort(function (a, b) {
        return a.end - b.end;
      });
    let ag =
      subtabs("calendar", [
        ["month", "Month"],
        ["agenda", "Agenda"],
      ]) +
      '<section class="panel"><header><h1>Next 60 days</h1><span class="sub">' +
      upcoming.length +
      " finishes</span></header>" +
      lanesRow +
      "</section>" +
      freePanel(d, calLaneList());
    let dk = "";
    let open = false;
    upcoming.forEach(function (t) {
      const k = new Date(t.end).toDateString();
      if (k !== dk) {
        if (open) ag += "</div></section>";
        dk = k;
        open = true;
        ag +=
          '<section class="panel"><header><h2>' +
          esc(dayLabel(t.end)) +
          '</h2><span class="sub">' +
          esc(
            new Date(t.end).toLocaleDateString(undefined, { weekday: "long" }) +
              (dayLabel(t.end) !== day(t.end) ? ", " + day(t.end) : ""),
          ) +
          '</span></header><div class="list">';
      }
      ag += taskLi(d, t);
    });
    if (open) ag += "</div></section>";
    if (!upcoming.length)
      ag +=
        '<section class="panel"><p class="muted">Nothing finishes in the next 60 days.</p></section>';
    return ag;
  }
  let h =
    subtabs("calendar", [
      ["month", "Month"],
      ["agenda", "Agenda"],
    ]) +
    '<section class="panel"><header><h1>' +
    esc(mf.format(first)) +
    '</h1><div class="row"><button class="btn sm" data-act="calMove" data-v="-1" aria-label="Previous month">‹</button><button class="btn sm" data-act="calToday">Today</button><button class="btn sm" data-act="calMove" data-v="1" aria-label="Next month">›</button></div></header>' +
    lanesRow +
    '<div class="cal">' +
    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      .map(function (x) {
        return '<div class="dow">' + x + "</div>";
      })
      .join("");
  for (let i = 0; i < 42; i++) {
    const dt = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + i,
    );
    const k = dt.toDateString();
    const evs = byDay[k] || [];
    h +=
      '<button class="d' +
      (dt.getMonth() !== m ? " out" : "") +
      (k === now.toDateString() ? " today" : "") +
      (ui.calSel === k ? " sel" : "") +
      '" data-act="calSel" data-v="' +
      esc(k) +
      '" aria-label="' +
      esc(dt.toDateString() + ", " + evs.length + " finishes") +
      '"><span class="dn">' +
      dt.getDate() +
      '</span><span class="evs">' +
      evs
        .slice(0, 4)
        .map(function (t) {
          return (
            '<span class="ev lane-' +
            t.lane +
            '"><span class="dot"></span><span>' +
            esc(t.name) +
            "</span></span>"
          );
        })
        .join("") +
      (evs.length > 4
        ? '<span class="tiny muted">+' + (evs.length - 4) + "</span>"
        : "") +
      "</span></button>";
    if (
      i === 34 &&
      new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + 35,
      ).getMonth() !== m
    )
      break;
  }
  h += "</div></section>";
  const selK = ui.calSel || now.toDateString();
  if (selK === now.toDateString()) h += freePanel(d, calLaneList());
  const sel = (byDay[selK] || []).sort(function (a, b) {
    return a.end - b.end;
  });
  h +=
    '<section class="panel"><header><h2>' +
    esc(selK) +
    '</h2><span class="sub">' +
    sel.length +
    ' finishing</span></header><div class="list">' +
    (sel.length
      ? sel
          .map(function (t) {
            return taskLi(d, t);
          })
          .join("")
      : '<p class="muted">Nothing finishes this day.</p>') +
    "</div></section>";
  return h;
}
function calLaneList() {
  return ["builder", "lab", "pet", "bb", "bblab"].filter(function (l) {
    return ui.calLanes[l];
  });
}
