// ---------- Caps ----------
function lvRow(e, L) {
  return (
    e &&
    e.L.find(function (r) {
      return r[0] === L;
    })
  );
}
function maxWhere(e, fn) {
  let m = 0;
  if (!e) return 0;
  e.L.forEach(function (r) {
    if (fn(r[4] || {}, r)) m = Math.max(m, r[0]);
  });
  return m;
}
function gates(db, th, bh) {
  const g = { th: th, bh: bh };
  const byTH = function (id) {
    return maxWhere(db.ent(id), function (q) {
      return (q.t || 0) <= th;
    });
  };
  g.lab = byTH(ID.LAB);
  g.hh = byTH(ID.HH);
  g.ph = byTH(ID.PH);
  g.bs = byTH(ID.BS);
  g.sl = maxWhere(db.ent(ID.SL), function (q) {
    return (q.b || 0) <= (bh || 0);
  });
  return g;
}
function capOf(e, g) {
  if (!e) return 0;
  const th = g.th || 0,
    bh = g.bh || 0;
  if (e.v === "b") {
    if (e.c === "townhall") return bh;
    if (e.c === "troop")
      return maxWhere(e, function (q) {
        return (q.sl || 0) <= g.sl && (q.b || 0) <= bh;
      });
    return maxWhere(e, function (q) {
      return (q.b || 0) <= bh;
    });
  }
  switch (e.c) {
    case "troop":
    case "spell":
    case "siege":
      return maxWhere(e, function (q) {
        return (q.t || 0) <= th && (q.l || 0) <= g.lab;
      });
    case "hero":
      return maxWhere(e, function (q) {
        return (q.h || 0) <= g.hh && (q.t || 0) <= th;
      });
    case "pet":
      return maxWhere(e, function (q) {
        return (q.p || 0) <= g.ph && (q.t || 0) <= th;
      });
    case "equipment":
      return maxWhere(e, function (q) {
        return (q.s || 0) <= g.bs;
      });
    case "townhall":
      return th;
    default:
      return maxWhere(e, function (q) {
        return (q.t || 0) <= th;
      });
  }
}
function countCap(e, g) {
  if (!e || !e.cnt) return null;
  const k = String(e.v === "b" ? g.bh : g.th);
  if (e.cnt[k] === undefined) return null;
  return e.cnt[k];
}
