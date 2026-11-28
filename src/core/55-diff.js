// ---------- Diff ----------
function diff(a, b, db) {
  const out = { done: [], started: [], days: (b.ts - a.ts) / 86400000 };
  const ids = new Set(Object.keys(a.items).concat(Object.keys(b.items)));
  ids.forEach(function (id) {
    // equipment that was still level 1 (not unlocked) in the older export starts from level 1, not 0
    const ea = a.items[id]
      ? a.items[id].entries
      : (a.lockedEq || []).indexOf(id) >= 0
        ? [{ lvl: 1, cnt: 1 }]
        : [];
    const eb = b.items[id] ? b.items[id].entries : [];
    const name = (db.ent(id) || {}).n || "#" + id;
    const levels = function (es) {
      const m = {};
      es.forEach(function (x) {
        m[x.lvl] = (m[x.lvl] || 0) + x.cnt;
      });
      return m;
    };
    const sumLv = function (es) {
      return es.reduce(function (s, x) {
        return s + x.lvl * x.cnt;
      }, 0);
    };
    const gained = sumLv(eb) - sumLv(ea);
    if (gained > 0)
      out.done.push({
        id: id,
        name: name,
        levels: gained,
        from: levels(ea),
        to: levels(eb),
      });
    const tb = eb.filter(function (x) {
      return x.timer;
    });
    tb.forEach(function (x) {
      const was = ea.some(function (y) {
        return (
          y.timer &&
          y.lvl === x.lvl &&
          y.timer - x.timer > 0 &&
          Math.abs(y.timer - x.timer - (b.ts - a.ts) / 1000) < 3 * 86400
        );
      });
      if (!was)
        out.started.push({
          id: id,
          name: name,
          from: x.lvl,
          to: x.lvl + 1,
          end: b.ts + x.timer * 1000,
        });
    });
  });
  return out;
}
