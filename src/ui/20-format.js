// ---------- formatting ----------
const dtf = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const df = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});
// Short forms for dense lists: "6 Dec" and "10 Dec, 02:12" (the month heading carries the year).
const sdf = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
});
const sdtf = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
function sday(ms) {
  return sdf.format(new Date(ms));
}
function sdt(ms) {
  const r = relDay(ms);
  return r ? r + ", " + tf.format(new Date(ms)) : sdtf.format(new Date(ms));
}
const tf = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
});
// "today", "tomorrow" or "yesterday" when the time falls on one of those days (by the phone's clock), else "".
function relDay(ms) {
  const d = new Date(ms).toDateString();
  const t = new Date();
  for (let k = -1; k <= 1; k++) {
    const x = new Date(t.getFullYear(), t.getMonth(), t.getDate() + k);
    if (x.toDateString() === d)
      return ["yesterday", "today", "tomorrow"][k + 1];
  }
  return "";
}
const mf = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
});
// Date and time; "today, 23:28" / "tomorrow, …" / "yesterday, …" for the days around now.
function when(ms) {
  const r = relDay(ms);
  return r ? r + ", " + tf.format(new Date(ms)) : dtf.format(new Date(ms));
}
function day(ms) {
  return df.format(new Date(ms));
}
// "Today", "Tomorrow", else the date: for day headings in lists.
function dayLabel(ms) {
  const r = relDay(ms);
  return r ? r[0].toUpperCase() + r.slice(1) : day(ms);
}
function rel(ms) {
  const s = (ms - Date.now()) / 1000;
  if (s <= 0) return "done";
  return "in " + CP.fmtDur(s);
}
// Resource icons: short numbers + a small picture where space matters. Each icon has an accessible name.
const COIN = function (f, s2) {
  return (
    '<circle cx="8" cy="8" r="6.4" fill="' +
    f +
    '" stroke="' +
    s2 +
    '" stroke-width="1.2"/><circle cx="8" cy="8" r="3.4" fill="none" stroke="' +
    s2 +
    '" stroke-width="1" opacity=".55"/>'
  );
};
const DROP = function (f, s2) {
  return (
    '<path d="M8 1.4C10.6 5 13.1 7.6 13.1 10.3A5.1 5.1 0 0 1 2.9 10.3C2.9 7.6 5.4 5 8 1.4Z" fill="' +
    f +
    '" stroke="' +
    s2 +
    '" stroke-width="1.1" stroke-linejoin="round"/><path d="M5.9 10.4a2.2 2.2 0 0 0 1.7 2.1" stroke="#fff" stroke-width="1.1" fill="none" opacity=".65" stroke-linecap="round"/>'
  );
};
const GEM = function (f, s2) {
  return (
    '<path d="M4.2 2.6h7.6l3 3.9L8 14.4 1.2 6.5z" fill="' +
    f +
    '" stroke="' +
    s2 +
    '" stroke-width="1.1" stroke-linejoin="round"/><path d="M1.2 6.5h13.6M5.6 2.6 8 14.4l2.4-11.8" stroke="' +
    s2 +
    '" stroke-width=".8" fill="none" opacity=".8"/>'
  );
};
const RES_ICON = {
  G: COIN("#f6c443", "#9c7210"),
  E: DROP("#d85ce3", "#86298f"),
  D: DROP("#3b2a43", "#8a7496"),
  GE: '<path d="M8 1.6a6.4 6.4 0 0 0 0 12.8z" fill="#f6c443" stroke="#9c7210" stroke-width="1.1"/><path d="M8 1.6a6.4 6.4 0 0 1 0 12.8z" fill="#d85ce3" stroke="#86298f" stroke-width="1.1"/>',
  BG: COIN("#e6d69a", "#7d6a2c"),
  BE: DROP("#b7a0ff", "#5f47c0"),
  BGE: '<path d="M8 1.6a6.4 6.4 0 0 0 0 12.8z" fill="#e6d69a" stroke="#7d6a2c" stroke-width="1.1"/><path d="M8 1.6a6.4 6.4 0 0 1 0 12.8z" fill="#b7a0ff" stroke="#5f47c0" stroke-width="1.1"/>',
  GM: GEM("#3fcf70", "#15813c"),
  shiny:
    '<path d="M8 1.5l5.6 3.2v6.6L8 14.5l-5.6-3.2V4.7z" fill="#b6cde0" stroke="#5d7891" stroke-width="1.1" stroke-linejoin="round"/><path d="M8 1.5v13M2.4 4.7l11.2 6.6" stroke="#5d7891" stroke-width=".7" opacity=".6"/>',
  glowy:
    '<path d="M8 1.5l5.6 3.2v6.6L8 14.5l-5.6-3.2V4.7z" fill="#a37cf6" stroke="#5a32b3" stroke-width="1.1" stroke-linejoin="round"/><path d="M8 1.5v13M2.4 4.7l11.2 6.6" stroke="#5a32b3" stroke-width=".7" opacity=".6"/>',
  starry:
    '<path d="M8 1.3l2 4.3 4.7.5-3.5 3.2 1 4.6L8 11.6l-4.2 2.3 1-4.6L1.3 6.1 6 5.6z" fill="#f8cf4a" stroke="#a5760b" stroke-width="1.1" stroke-linejoin="round"/>',
};
RES_ICON.O = RES_ICON.shiny;
const ORE_NAME = {
  shiny: "Shiny Ore",
  glowy: "Glowy Ore",
  starry: "Starry Ore",
};
function resIcon(k) {
  const n = ORE_NAME[k] || CP.RES_LABEL[k] || k;
  return RES_ICON[k]
    ? '<svg class="ri" viewBox="0 0 16 16" role="img" aria-label="' +
        esc(n) +
        '"><title>' +
        esc(n) +
        "</title>" +
        RES_ICON[k] +
        "</svg>"
    : " " + esc(n);
}
function amt(n, k) {
  return '<span class="amt">' + esc(CP.fmtNum(n)) + resIcon(k) + "</span>";
}
function costStr(cost) {
  const parts = [];
  [
    "G",
    "E",
    "D",
    "GE",
    "BG",
    "BE",
    "BGE",
    "GM",
    "O",
    "shiny",
    "glowy",
    "starry",
  ]
    .concat(Object.keys(cost || {}))
    .forEach(function (k, i, all) {
      if (all.indexOf(k) === i && cost && cost[k]) parts.push(amt(cost[k], k));
    });
  return parts.join(" ") || "—";
}
function levelsStr(r) {
  if (!r.entries.length)
    return r.locked
      ? '<span class="pill">not unlocked</span>'
      : r.missing
        ? '<span class="pill warn">not built</span>'
        : "";
  const m = {};
  r.entries.forEach(function (x) {
    const k = x.lvl + (x.timer ? "↑" : "");
    m[k] = (m[k] || 0) + x.cnt;
  });
  return Object.keys(m)
    .sort(function (a, b) {
      return parseInt(a) - parseInt(b);
    })
    .map(function (k) {
      const lv = parseInt(k);
      const run = k.indexOf("↑") > 0;
      const cls = run ? "run" : lv >= r.cap ? "max" : "";
      return (
        '<span class="pill ' +
        cls +
        '">' +
        (m[k] > 1 ? m[k] + "×" : "") +
        "L" +
        lv +
        (run ? " ↑" : "") +
        "</span>"
      );
    })
    .join(" ");
}
function icon(path) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    path +
    "</svg>"
  );
}

const CAT_ICON = {
  townhall:
    '<path d="M4 21V10l2-1V5h2v2h2V5h4v2h2V5h2v4l2 1v11"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/><path d="M3 21h18"/>',
  defense:
    '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M12 8v6M9 11h6"/>',
  guardian:
    '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><circle cx="12" cy="11" r="2.5"/>',
  crafted:
    '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  trap: '<circle cx="11" cy="14" r="6"/><path d="M15.5 9.5l2.5-2.5"/><path d="M19 3v2M21 5h-2M20.5 3.5l-1 1"/>',
  wall: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M3 12h18M9 6v6M15 12v6"/>',
  army: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
  resource: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/>',
  other: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  hero: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  pet: '<circle cx="6.5" cy="10.5" r="1.8"/><circle cx="17.5" cy="10.5" r="1.8"/><circle cx="9.5" cy="6" r="1.8"/><circle cx="14.5" cy="6" r="1.8"/><path d="M12 12c-3 0-5 3-5 5.5 0 1.5 1.5 2.5 3 2 1-.3 1.4-.5 2-.5s1 .2 2 .5c1.5.5 3-.5 3-2 0-2.5-2-5.5-5-5.5z"/>',
  troop:
    '<path d="M14.5 3H21v6.5L10 20.5 3.5 14z"/><path d="M7 17l-3 3M14 10l-2.5 2.5"/>',
  spell:
    '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3"/><path d="M7.5 15h9"/>',
  siege:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v6M12 14v6M4 12h6M14 12h6"/>',
  equipment:
    '<path d="M14 3l7 7-3 3-7-7z"/><path d="M12.5 8.5L4 17l3 3 8.5-8.5"/>',
  helper:
    '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/>',
  squad:
    '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 2.5-5 6-5s6 2 6 5M14 15c3.5 0 8 1.5 8 5"/>',
  unknown:
    '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5v.01"/>',
};
// Builder jobs are "upgrading"; Laboratory, Pet House and Star Lab jobs are "researching".
const RESEARCH_LANES = { lab: 1, pet: 1, bblab: 1 },
  RESEARCH_CATS = { troop: 1, spell: 1, siege: 1, pet: 1 };
function jobWord(lane, cat) {
  return (lane ? RESEARCH_LANES[lane] : RESEARCH_CATS[cat])
    ? "researching"
    : "upgrading";
}
function catIcon(cat, cls) {
  return (
    '<span class="cico' +
    (cls ? " " + cls : "") +
    '" title="' +
    esc(CP.CAT_LABEL[cat] || cat) +
    '">' +
    icon(CAT_ICON[cat] || CAT_ICON.other) +
    "</span>"
  );
}
