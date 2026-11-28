// ---------- Database with overrides ----------
// overrides: { lv: {id: {level: {cost,res,secs,t,l,h,p,s,b,sl}}}, ents: {id: entity}, names: {id: {n, c, v}} }
function makeDB(base, ov) {
  ov = ov || {};
  const cache = {};
  function ent(id) {
    id = String(id);
    if (cache[id] !== undefined) return cache[id];
    let e =
      ov.ents && ov.ents[id]
        ? deepClone(ov.ents[id])
        : base.e[id]
          ? deepClone(base.e[id])
          : null;
    const nm = ov.names && ov.names[id];
    if (!e && nm)
      e = {
        id: id,
        n: nm.n,
        c: nm.c || "unknown",
        v: nm.v || "h",
        L: [],
        user: 1,
      };
    if (e && nm) {
      if (nm.n) e.n = nm.n;
      if (nm.c) e.c = nm.c;
    }
    if (e && ov.lv && ov.lv[id]) {
      const o = ov.lv[id];
      Object.keys(o).forEach(function (lvl) {
        const L = +lvl;
        const x = o[lvl];
        let row = e.L.find(function (r) {
          return r[0] === L;
        });
        if (!row) {
          row = [L, null, x.res || "", null, {}];
          e.L.push(row);
        }
        if (x.cost !== undefined && x.cost !== null && x.cost !== "")
          row[1] = x.cost;
        if (x.res !== undefined) row[2] = x.res;
        if (x.secs !== undefined && x.secs !== null && x.secs !== "")
          row[3] = x.secs;
        ["t", "l", "h", "p", "s", "b", "sl"].forEach(function (k) {
          if (x[k] !== undefined && x[k] !== null && x[k] !== "")
            row[4][k] = +x[k];
        });
        row.ov = 1;
      });
      e.L.sort(function (a, b) {
        return a[0] - b[0];
      });
      e.hasOv = 1;
    }
    cache[id] = e;
    return e;
  }
  function all() {
    const ids = new Set(Object.keys(base.e));
    if (ov.ents)
      Object.keys(ov.ents).forEach(function (k) {
        ids.add(k);
      });
    if (ov.names)
      Object.keys(ov.names).forEach(function (k) {
        ids.add(k);
      });
    return Array.from(ids).map(ent).filter(Boolean);
  }
  return { ent: ent, all: all, base: base, ov: ov };
}
