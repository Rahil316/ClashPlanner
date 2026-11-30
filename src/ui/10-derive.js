// ---------- derived ----------
function V() {
  return APP.cur ? APP.villages[APP.cur] : null;
}
let cacheAll = {};
function derive() {
  if (cache) return cache;
  cache = deriveFor(APP.cur);
  return cache;
}
function deriveFor(vid) {
  if (cacheAll[vid]) return cacheAll[vid];
  const db = CP.makeDB(BASE, APP.ov);
  const v = vid ? APP.villages[vid] : null;
  if (!v || !v.snaps.length) return (cacheAll[vid] = { db: db, v: v });
  const snap = v.snaps[v.snaps.length - 1];
  let state;
  try {
    state = CP.parseExport(snap.raw, db);
  } catch (e) {
    return (cacheAll[vid] = { db: db, v: v, err: e.message });
  }
  const sum = CP.summarize(state, db, v.manual);
  const eq = CP.eqAdvice(state, sum, db, EQ);
  const defs = CP.defaultPriorities(sum, {
    eqOrder: eq.upgrade.map(function (x) {
      return x.id;
    }),
    order: PRIO,
    th: state.th,
  });
  const prio = mergePrio(v.prio, defs, sum);
  const s = v.settings;
  const settings = {
    builders: +s.builders || 0,
    maxHeroes:
      s.maxHeroes === "" || s.maxHeroes === null || isNaN(+s.maxHeroes)
        ? 99
        : +s.maxHeroes,
    builderMult: (+s.builderPct || 100) / 100,
    labMult: (+s.labPct || 100) / 100,
    petMult: (+s.petPct || 100) / 100,
    costMult: (+s.costPct || 100) / 100,
    discountUntil: s.discountUntil ? new Date(s.discountUntil).getTime() : 0,
    bbBuilders: +s.bbBuilders || 2,
    unknownDays: +s.unknownDays || 7,
    nextHall: s.nextHall !== "off",
    manual: v.manual,
  };
  // Magic items used since the export, plus helpers the export shows assigned (Plan → Magic items).
  const fx = CP.magicEffects(state, v.magic, {
    autoHelpers: s.autoHelpers !== "off",
    boosts: APP.ov.magic,
  });
  settings.effects = fx;
  const sch = CP.schedule(state, db, prio, settings, sum);
  return (cacheAll[vid] = {
    db: db,
    v: v,
    state: state,
    sum: sum,
    prio: prio,
    defs: defs,
    settings: settings,
    sch: sch,
    eq: eq,
    fx: fx,
  });
}
// keep user order, drop maxed/unknown, append new items at the end
function mergePrio(user, defs, sum) {
  if (!user) return defs;
  const out = {};
  const byId = {};
  sum.rows.forEach(function (r) {
    byId[r.id] = r;
  });
  Object.keys(defs).forEach(function (lane) {
    const u = (user[lane] || []).filter(function (p) {
      return byId[p.id] && byId[p.id].cap;
    });
    const seen = new Set(
      u.map(function (p) {
        return p.id;
      }),
    );
    const removed = new Set((user.removed || {})[lane] || []);
    out[lane] = u.concat(
      defs[lane].filter(function (p) {
        return !seen.has(p.id) && !removed.has(p.id);
      }),
    );
  });
  out.removed = user.removed || {};
  return out;
}
function editPrio(fn) {
  const d = derive();
  const v = V();
  const p = deepClone(d.prio);
  fn(p);
  v.prio = p;
  save();
  render();
}
