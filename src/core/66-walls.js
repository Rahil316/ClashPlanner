// ---------- Walls ----------
function wallCalc(sum, db, settings) {
  const w = sum.rows.find(function (r) {
    return r.id === ID.WALL;
  });
  if (!w) return null;
  const e = w.e;
  const cap = w.cap;
  let total = 0;
  const per = [];
  w.entries.forEach(function (x) {
    let c = 0;
    for (let L = x.lvl + 1; L <= cap; L++) {
      const r = lvRow(e, L);
      c += r ? r[1] || 0 : 0;
    }
    per.push({ lvl: x.lvl, cnt: x.cnt, each: c });
    total += c * x.cnt;
  });
  const disc = settings && settings.wallDiscount ? settings.wallDiscount : 1;
  const capG = storageCap(sum, db, "gold"),
    capE = storageCap(sum, db, "elixir");
  const t = total * disc;
  return {
    cap: cap,
    per: per,
    total: t,
    gold: capG,
    elixir: capE,
    fillsBoth: capG + capE ? Math.ceil(t / (capG + capE)) : null,
    fillsGold: capG ? Math.ceil(t / capG) : null,
    rings: ringsNeeded(w, e),
  };
}
function ringsNeeded(w, e) {
  let n = 0;
  w.entries.forEach(function (x) {
    for (let L = x.lvl + 1; L <= w.cap; L++) {
      const r = e.wr && e.wr[L];
      n += (r || 0) * x.cnt;
    }
  });
  return n;
}
function storageCap(sum, db, kind) {
  const id = kind === "gold" ? ID.GS : kind === "elixir" ? ID.ES : ID.DS;
  const r = sum.rows.find(function (x) {
    return x.id === id;
  });
  let c = 0;
  if (r && r.e && r.e.cap)
    r.entries.forEach(function (x) {
      c += (r.e.cap[String(x.lvl)] || 0) * x.cnt;
    });
  const th = db.ent(ID.TH);
  const st = th && th.stor && th.stor[String(sum.gates.th)];
  if (st)
    c +=
      kind === "gold" ? st.gold : kind === "elixir" ? st.elixir : st.darkElixir;
  return c;
}
