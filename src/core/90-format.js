// ---------- Formatting ----------
function fmtDur(secs) {
  if (secs === null || secs === undefined) return "?";
  secs = Math.round(secs);
  if (secs < 60) return secs + "s";
  const d = Math.floor(secs / DAY),
    h = Math.floor((secs % DAY) / 3600),
    m = Math.floor((secs % 3600) / 60);
  if (d) return d + "d" + (h ? " " + h + "h" : "");
  if (h) return h + "h" + (m ? " " + m + "m" : "");
  return m + "m";
}
function fmtNum(n) {
  if (n === null || n === undefined) return "?";
  if (Math.abs(n) >= 1e9)
    return (n / 1e9).toFixed(2).replace(/\.?0+$/, "") + "B";
  if (Math.abs(n) >= 1e6)
    return (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M";
  if (Math.abs(n) >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(Math.round(n));
}
function parseDur(s) {
  if (s === null || s === undefined || s === "") return null;
  if (typeof s === "number") return s;
  s = String(s).trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(parseFloat(s) * DAY);
  let t = 0;
  const re = /(\d+(?:\.\d+)?)\s*([dhms])/g;
  let m;
  let any = false;
  while ((m = re.exec(s))) {
    any = true;
    const v = parseFloat(m[1]);
    t +=
      m[2] === "d"
        ? v * DAY
        : m[2] === "h"
          ? v * 3600
          : m[2] === "m"
            ? v * 60
            : v;
  }
  return any ? Math.round(t) : null;
}
function parseNum(s) {
  if (s === null || s === undefined || s === "") return null;
  if (typeof s === "number") return s;
  s = String(s).trim().toUpperCase().replace(/,/g, "");
  const m = s.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/);
  if (!m) return null;
  return Math.round(
    parseFloat(m[1]) *
      (m[2] === "K" ? 1e3 : m[2] === "M" ? 1e6 : m[2] === "B" ? 1e9 : 1),
  );
}
