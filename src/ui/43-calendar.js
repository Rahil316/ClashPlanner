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
  const filt = filterBtn("calOpts", calLaneList().length);
  if (ccur === "agenda") {
    const nowMs = Date.now();
    const upcoming = tasks
      .filter(function (t) {
        return (
          t.end >= nowMs - 3600000 && t.end <= nowMs + ui.calDays * 86400000
        );
      })
      .sort(function (a, b) {
        return a.end - b.end;
      });
    let ag =
      subtabs("calendar", [
        ["month", "Month"],
        ["agenda", "Agenda"],
      ]) +
      '<div class="pagebar"><h1>Next ' +
      ui.calDays +
      ' days</h1><span class="sub">' +
      upcoming.length +
      " finishes</span>" +
      filt +
      "</div>" +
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
        '<section class="panel"><p class="muted">Nothing finishes in the next ' +
        ui.calDays +
        " days.</p></section>";
    return ag;
  }
  let h =
    subtabs("calendar", [
      ["month", "Month"],
      ["agenda", "Agenda"],
    ]) +
    '<section class="panel"><header class="calhead"><h1>' +
    esc(mf.format(first)) +
    '</h1><div class="row"><button class="btn sm" data-act="calMove" data-v="-1" aria-label="Previous month">‹</button><button class="btn sm" data-act="calToday">Today</button><button class="btn sm" data-act="calMove" data-v="1" aria-label="Next month">›</button>' +
    filt +
    "</div></header>" +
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
        .slice(0, 6)
        .map(function (t) {
          return (
            '<span class="ev lane-' +
            t.lane +
            '" title="' +
            esc(t.name) +
            '">' +
            icon(CAT_ICON[t.cat] || CAT_ICON.other) +
            "<span>" +
            esc(t.name) +
            "</span></span>"
          );
        })
        .join("") +
      (evs.length > 6
        ? '<span class="tiny muted">+' + (evs.length - 6) + "</span>"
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
    esc(dayLabel(new Date(selK).getTime())) +
    '</h2><span class="sub">' +
    esc(
      new Date(selK).toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "short",
      }),
    ) +
    " · " +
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

const CAL_LANES = [
  ["builder", "Builders"],
  ["lab", "Laboratory"],
  ["pet", "Pet House"],
  ["bb", "Builder Base builders"],
  ["bblab", "Star Laboratory"],
];
// A filter icon button; `n` (if any) shows as a small count on it.
function filterBtn(act, n) {
  return (
    '<button class="btn sm icon filtbtn" data-act="' +
    act +
    '" aria-label="Filters and options' +
    (n ? ", " + n + " on" : "") +
    '" title="Filters and options">' +
    icon('<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>') +
    (n ? '<b class="badge" aria-hidden="true">' + n + "</b>" : "") +
    "</button>"
  );
}
// Calendar filters and options in a bottom sheet, so the page is the calendar, not its controls.
function calOptsSheet() {
  sheet(
    '<header><h2>Filters and options</h2><button class="btn sm primary" data-act="closeSheet">Done</button></header>' +
      '<h3 class="small muted">Show finishes from</h3><div class="optlist">' +
      CAL_LANES.map(function (o) {
        return (
          '<label class="optrow lane-' +
          o[0] +
          '" for="cal-' +
          o[0] +
          '">' +
          catIcon(LANE_ICO[o[0]], "sm") +
          "<span>" +
          esc(o[1]) +
          '</span><input type="checkbox" id="cal-' +
          o[0] +
          '" data-calLane="' +
          o[0] +
          '"' +
          (ui.calLanes[o[0]] ? " checked" : "") +
          "></label>"
        );
      }).join("") +
      "</div>" +
      '<label class="f" for="cal-days"><span>Agenda covers</span><select id="cal-days" data-change="calDays">' +
      [14, 30, 60, 90]
        .map(function (n) {
          return (
            '<option value="' +
            n +
            '"' +
            (ui.calDays === n ? " selected" : "") +
            ">Next " +
            n +
            " days</option>"
          );
        })
        .join("") +
      "</select></label>" +
      '<div class="row"><button class="btn" data-act="ics">Export to phone calendar</button></div>' +
      '<p class="tiny muted">The export has the finishes from the workers ticked above, each with an alarm, so your phone reminds you even with the app closed.</p>',
  );
}
