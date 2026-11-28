// ---------- ICS ----------
function ics(tasks, villageName) {
  const pad = function (n) {
    return String(n).padStart(2, "0");
  };
  const fmt = function (ms) {
    const d = new Date(ms);
    return (
      d.getUTCFullYear() +
      pad(d.getUTCMonth() + 1) +
      pad(d.getUTCDate()) +
      "T" +
      pad(d.getUTCHours()) +
      pad(d.getUTCMinutes()) +
      "00Z"
    );
  };
  const esc = function (s) {
    return String(s)
      .replace(/[\\,;]/g, function (c) {
        return "\\" + c;
      })
      .replace(/\n/g, "\\n");
  };
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Clash Planner//EN",
    "CALSCALE:GREGORIAN",
  ];
  tasks.forEach(function (t, i) {
    lines.push(
      "BEGIN:VEVENT",
      "UID:cp-" + i + "-" + t.end + "@clashplanner",
      "DTSTAMP:" + fmt(Date.now()),
      "DTSTART:" + fmt(t.end),
      "DTEND:" + fmt(t.end + 15 * 60000),
      "SUMMARY:" +
        esc(
          (villageName ? villageName + ": " : "") +
            t.name +
            " " +
            t.from +
            " → " +
            t.to +
            " done",
        ),
      "DESCRIPTION:" +
        esc(
          (t.running ? "Running upgrade" : "Planned upgrade") +
            " (" +
            t.lane +
            ")" +
            (t.next
              ? ". Then start " +
                t.next.name +
                " " +
                t.next.from +
                " → " +
                t.next.to
              : ""),
        ),
      "BEGIN:VALARM",
      "TRIGGER:-PT0M",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + esc(t.name + " done"),
      "END:VALARM",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

// generic calendar events: [{start, title, desc, uid}]
function icsEvents(events) {
  const pad = function (n) {
    return String(n).padStart(2, "0");
  };
  const fmt = function (ms) {
    const d = new Date(ms);
    return (
      d.getUTCFullYear() +
      pad(d.getUTCMonth() + 1) +
      pad(d.getUTCDate()) +
      "T" +
      pad(d.getUTCHours()) +
      pad(d.getUTCMinutes()) +
      "00Z"
    );
  };
  const esc = function (s) {
    return String(s)
      .replace(/[\\,;]/g, function (c) {
        return "\\" + c;
      })
      .replace(/\n/g, "\\n");
  };
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Clash Planner//EN",
    "CALSCALE:GREGORIAN",
  ];
  events.forEach(function (ev, i) {
    lines.push(
      "BEGIN:VEVENT",
      "UID:" +
        (ev.uid || "cp-" + i + "-" + ev.start).replace(/[^\w.-]/g, "-") +
        "@clashplanner",
      "DTSTAMP:" + fmt(Date.now()),
      "DTSTART:" + fmt(ev.start),
      "DTEND:" + fmt(ev.start + 15 * 60000),
      "SUMMARY:" + esc(ev.title),
      "DESCRIPTION:" + esc(ev.desc || ""),
      "BEGIN:VALARM",
      "TRIGGER:-PT0M",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + esc(ev.title),
      "END:VALARM",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
