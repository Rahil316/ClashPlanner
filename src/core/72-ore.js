// ---------- Ore ----------
function orePlan(sum, list, income) {
  income = income || [33000, 2000, 150];
  let cs = 0,
    cg = 0,
    ct = 0;
  const out = [];
  (list || []).forEach(function (p) {
    const r = sum.rows.find(function (x) {
      return x.id === p.id;
    });
    if (!r || !r.e) return;
    const from = r.entries[0] ? r.entries[0].lvl : 0;
    const to = Math.min(p.target || r.cap, r.cap);
    let s = 0,
      g = 0,
      t = 0;
    for (let L = from + 1; L <= to; L++) {
      const row = lvRow(r.e, L);
      if (row && Array.isArray(row[1])) {
        s += row[1][0];
        g += row[1][1];
        t += row[1][2];
      }
    }
    cs += s;
    cg += g;
    ct += t;
    const months = Math.max(
      income[0] ? cs / income[0] : 0,
      income[1] ? cg / income[1] : 0,
      income[2] ? ct / income[2] : 0,
    );
    out.push({
      id: p.id,
      name: r.name,
      hero: r.e.hero,
      from: from,
      to: to,
      ore: [s, g, t],
      months: months,
    });
  });
  return out;
}
