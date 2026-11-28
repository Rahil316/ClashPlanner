// ---------- Village summary ----------
// manual: { id: {lvl: n} } user-entered levels for items missing in JSON
function summarize(state, db, manual) {
  const g = gates(db, state.th, state.bh);
  const rows = [];
  const ids = new Set(Object.keys(state.items));
  if (manual)
    Object.keys(manual).forEach(function (k) {
      ids.add(k);
    });
  ids.forEach(function (id) {
    const it = state.items[id] || {
      id: id,
      v: (db.ent(id) || {}).v || "h",
      entries: [],
    };
    const e = db.ent(id);
    let entries = it.entries.slice();
    if (
      manual &&
      manual[id] &&
      manual[id].lvl !== undefined &&
      manual[id].lvl !== ""
    )
      entries = [
        { lvl: +manual[id].lvl, cnt: +(manual[id].cnt || 1), timer: 0 },
      ];
    const cap = e ? capOf(e, g) : 0;
    const have = entries.reduce(function (s, x) {
      return s + x.cnt;
    }, 0);
    const cc = e ? countCap(e, g) : null;
    const cm = e && e.cntm ? e.cntm[String(g.th)] : undefined;
    let behind = 0,
      atMax = 0,
      sumL = 0,
      sumMax = 0;
    const cost = {};
    let secs = 0;
    let unknownCost = false;
    entries.forEach(function (x) {
      const lv = Math.min(x.lvl, cap);
      sumL += lv * x.cnt;
      sumMax += cap * x.cnt;
      if (x.lvl >= cap) atMax += x.cnt;
      behind += Math.max(0, cap - x.lvl) * x.cnt;
      if (e)
        for (let L = x.lvl + 1 + (x.timer ? 1 : 0); L <= cap; L++) {
          const r = lvRow(e, L);
          if (!r) continue;
          if (r[1] === null || r[3] === null) unknownCost = true;
          if (Array.isArray(r[1])) {
            ["shiny", "glowy", "starry"].forEach(function (k, i) {
              cost[k] = (cost[k] || 0) + r[1][i] * x.cnt;
            });
          } else if (r[1]) cost[r[2]] = (cost[r[2]] || 0) + r[1] * x.cnt;
          secs += (r[3] || 0) * x.cnt;
        }
      if (e && x.timer) secs += x.timer * 1; // remaining on running upgrade
    });
    rows.push({
      id: id,
      name: e ? e.n : "Unknown #" + id,
      cat: e ? e.c : "unknown",
      v: it.v,
      e: e,
      entries: entries,
      cap: cap,
      have: have,
      countCap: cc,
      countAfterMerges: cm,
      behind: behind,
      atMax: atMax,
      sumL: sumL,
      sumMax: sumMax,
      cost: cost,
      secs: secs,
      running: entries.filter(function (x) {
        return x.timer > 0;
      }),
      unknownCost: unknownCost,
      unv: e && e.unv,
    });
  });
  // available but not yet built (count cap > 0, none owned)
  db.all().forEach(function (e) {
    if (ids.has(String(e.id)) || !e.cnt) return;
    if (e.v === "b" && !state.bh) return;
    if (["defense", "trap", "army", "resource", "other"].indexOf(e.c) < 0)
      return;
    const cc = countCap(e, g);
    const cm = e.cntm ? e.cntm[String(g.th)] : undefined;
    if (cc && cc > 0 && cm !== 0 && !(e.c === "crafted")) {
      if (String(e.id) === ID.CS) return;
      const cap = capOf(e, g);
      rows.push({
        id: String(e.id),
        name: e.n,
        cat: e.c,
        v: e.v,
        e: e,
        entries: [],
        cap: cap,
        have: 0,
        countCap: cc,
        countAfterMerges: cm,
        behind: 0,
        atMax: 0,
        sumL: 0,
        sumMax: 0,
        cost: {},
        secs: 0,
        running: [],
        missing: true,
      });
    }
  });
  // equipment you haven't unlocked (level 1 in the export)
  (state.lockedEq || []).forEach(function (id) {
    const e = db.ent(id);
    if (!e || ids.has(id)) return;
    rows.push({
      id: id,
      name: e.n,
      cat: e.c,
      v: e.v,
      e: e,
      entries: [],
      cap: capOf(e, g),
      have: 0,
      countCap: null,
      behind: 0,
      atMax: 0,
      sumL: 0,
      sumMax: 0,
      cost: {},
      secs: 0,
      running: [],
      missing: true,
      locked: true,
    });
  });
  rows.sort(function (a, b) {
    return (
      CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) ||
      a.name.localeCompare(b.name)
    );
  });
  return { gates: g, rows: rows };
}

function progressByCat(sum, village) {
  const out = {};
  sum.rows.forEach(function (r) {
    if (
      r.v !== (village || "h") ||
      r.cat === "townhall" ||
      r.cat === "unknown" ||
      r.cat === "squad" ||
      r.cat === "helper" ||
      !r.cap
    )
      return;
    const o =
      out[r.cat] ||
      (out[r.cat] = {
        cat: r.cat,
        label: CAT_LABEL[r.cat] || r.cat,
        sumL: 0,
        sumMax: 0,
        items: 0,
        maxed: 0,
        behind: 0,
      });
    o.sumL += r.sumL;
    o.sumMax += r.sumMax;
    o.items += r.have;
    o.maxed += r.atMax;
    o.behind += r.behind;
  });
  return Object.values(out)
    .map(function (o) {
      o.pct = o.sumMax ? Math.round((1000 * o.sumL) / o.sumMax) / 10 : 100;
      return o;
    })
    .sort(function (a, b) {
      return CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat);
    });
}

// Progress toward a target Town Hall / Builder Hall (defaults to current), measured in upgrade time:
//   % = time already spent on levels you have (plus the done part of running upgrades) ÷ time for every level up to the cap.
// Unbuilt copies and locked troops, spells, heroes and pets count as nothing done. Categories with no upgrade time
// (walls, hero equipment) are measured in levels instead and left out of the total. Missing times use unknownSecs.
function progressDetail(state, db, manual, village, target, unknownSecs) {
  const UNK = unknownSecs || 7 * DAY;
  const vil = village || "h";
  const g = gates(
    db,
    vil === "h" ? target || state.th : state.th,
    vil === "b" ? target || state.bh : state.bh,
  );
  const skip = { townhall: 1, unknown: 1, squad: 1, helper: 1, crafted: 1 };
  const cats = {};
  const add = function (e, id, entries) {
    if (!e || e.v !== vil || skip[e.c]) return;
    const cap = capOf(e, g);
    if (!cap) return;
    const have = entries.reduce(function (s, x) {
      return s + x.cnt;
    }, 0);
    const cc = countCap(e, g);
    const cm = e.cntm ? e.cntm[String(vil === "b" ? g.bh : g.th)] : undefined;
    let need = have;
    if (e.c === "equipment") {
      if (!have) return;
    } else if (["troop", "spell", "siege", "hero", "pet"].indexOf(e.c) >= 0)
      need = Math.max(have, 1);
    else need = Math.max(have, (cm !== undefined ? cm : cc) || 0);
    if (!need) return;
    let sumL = 0,
      atMax = 0,
      behind = 0,
      tDone = 0,
      tTot = 0,
      guessed = false;
    const lv = {};
    const first = e.L.length ? e.L[0][0] : 1;
    const secs = function (L) {
      const r = lvRow(e, L);
      if (!r) {
        if (L < first) return 0;
        guessed = true;
        return UNK;
      }
      if (r[3] === null || r[3] === undefined) {
        guessed = true;
        return UNK;
      }
      return r[3];
    };
    let copyTot = 0;
    for (let L = 1; L <= cap; L++) copyTot += secs(L);
    entries.forEach(function (x) {
      sumL += Math.min(x.lvl, cap) * x.cnt;
      if (x.lvl >= cap) atMax += x.cnt;
      behind += Math.max(0, cap - x.lvl) * x.cnt;
      lv[x.lvl] = (lv[x.lvl] || 0) + x.cnt;
      let done = 0;
      for (let L = 1; L <= Math.min(x.lvl, cap); L++) done += secs(L);
      if (x.timer && x.lvl < cap)
        done += Math.max(0, secs(x.lvl + 1) - x.timer);
      tDone += done * x.cnt;
      tTot += copyTot * x.cnt;
    });
    behind += (need - have) * cap;
    tTot += (need - have) * copyTot;
    const c =
      cats[e.c] ||
      (cats[e.c] = {
        cat: e.c,
        label: CAT_LABEL[e.c] || e.c,
        sumL: 0,
        sumMax: 0,
        tDone: 0,
        tTot: 0,
        items: [],
        maxed: 0,
        total: 0,
        guessed: false,
      });
    const it = {
      id: id,
      name: e.n,
      cap: cap,
      have: have,
      need: need,
      lv: lv,
      sumL: sumL,
      sumMax: cap * need,
      behind: behind,
      atMax: atMax,
      tDone: tDone,
      tTot: tTot,
      tLeft: Math.max(0, tTot - tDone),
      guessed: guessed,
      running: entries.some(function (x) {
        return x.timer > 0;
      }),
      locked: have === 0,
    };
    it.pct = it.tTot
      ? Math.round((1000 * tDone) / tTot) / 10
      : it.sumMax
        ? Math.round((1000 * sumL) / it.sumMax) / 10
        : 100;
    if (sumL >= it.sumMax) it.pct = 100;
    c.items.push(it);
    c.sumL += sumL;
    c.sumMax += it.sumMax;
    c.tDone += tDone;
    c.tTot += tTot;
    c.maxed += atMax;
    c.total += need;
    c.guessed = c.guessed || guessed;
  };
  const seen = {};
  Object.keys(state.items)
    .concat(Object.keys(manual || {}))
    .forEach(function (id) {
      if (seen[id]) return;
      seen[id] = 1;
      const it = state.items[id] || { entries: [] };
      let entries = it.entries.slice();
      if (
        manual &&
        manual[id] &&
        manual[id].lvl !== undefined &&
        manual[id].lvl !== ""
      )
        entries = [
          { lvl: +manual[id].lvl, cnt: +(manual[id].cnt || 1), timer: 0 },
        ];
      add(db.ent(id), id, entries);
    });
  db.all().forEach(function (e) {
    const id = String(e.id);
    if (!seen[id] && id !== ID.CS) add(e, id, []);
  });
  const list = Object.values(cats)
    .map(function (c) {
      c.byLevel = !c.tTot;
      c.tLeft = Math.max(0, c.tTot - c.tDone);
      c.pct = c.tTot
        ? Math.round((1000 * c.tDone) / c.tTot) / 10
        : c.sumMax
          ? Math.round((1000 * c.sumL) / c.sumMax) / 10
          : 100;
      c.items.sort(function (a, b) {
        return a.pct - b.pct || a.name.localeCompare(b.name);
      });
      return c;
    })
    .sort(function (a, b) {
      return CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat);
    });
  const tot = list.reduce(
    function (o, c) {
      if (!c.byLevel && c.cat !== "wall") {
        o.d += c.tDone;
        o.t += c.tTot;
        o.g = o.g || c.guessed;
      }
      return o;
    },
    { d: 0, t: 0, g: false },
  );
  return {
    th: g.th,
    bh: g.bh,
    cats: list,
    pct: tot.t ? Math.round((1000 * tot.d) / tot.t) / 10 : 100,
    tDone: tot.d,
    tTot: tot.t,
    tLeft: Math.max(0, tot.t - tot.d),
    guessed: tot.g,
    byLevel: list.filter(function (c) {
      return c.byLevel || c.cat === "wall";
    }),
  };
}
function maxHall(db, village) {
  const e = db.ent(village === "b" ? ID.BH : ID.TH);
  return e ? e.L[e.L.length - 1][0] : 0;
}
