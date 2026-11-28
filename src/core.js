/* Clash Planner core — pure logic, no DOM. Works in browser and Node. */
(function (root) {
  'use strict';
  const DAY = 86400;
  const CAT_LABEL = {
    townhall: 'Town Hall', defense: 'Defenses', trap: 'Traps', wall: 'Walls', army: 'Army buildings',
    resource: 'Resource buildings', other: 'Other buildings', hero: 'Heroes', pet: 'Pets', troop: 'Troops',
    spell: 'Spells', siege: 'Siege machines', equipment: 'Hero equipment', helper: 'Helpers', squad: 'Squads',
    guardian: 'Guardians', crafted: 'Crafted defenses', unknown: 'Unknown'
  };
  const CAT_ORDER = ['townhall', 'army', 'defense', 'trap', 'resource', 'other', 'wall', 'hero', 'pet', 'troop', 'spell', 'siege', 'squad', 'equipment', 'helper', 'unknown'];
  const RES_LABEL = { G: 'Gold', E: 'Elixir', D: 'Dark Elixir', GE: 'Gold/Elixir', BG: 'Builder Gold', BE: 'Builder Elixir', GM: 'Gems', O: 'Ore', SCP: 'Challenge pts', '': '' };
  const LANE_OF_CAT = { hero: 'builder', defense: 'builder', trap: 'builder', army: 'builder', resource: 'builder', other: 'builder', townhall: 'builder', troop: 'lab', spell: 'lab', siege: 'lab', pet: 'pet' };
  // Known IDs that are town-hall gates
  const ID = { TH: '1000001', LAB: '1000007', HH: '1000071', PH: '1000068', BS: '1000070', BH: '1000034', SL: '1000046', BHUT: '1000015', BOB: '1000064', WALL: '1000010', GS: '1000005', ES: '1000003', DS: '1000024', CS: '1000097' };

  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------- Database with overrides ----------
  // overrides: { lv: {id: {level: {cost,res,secs,t,l,h,p,s,b,sl}}}, ents: {id: entity}, names: {id: {n, c, v}} }
  function makeDB(base, ov) {
    ov = ov || {};
    const cache = {};
    function ent(id) {
      id = String(id);
      if (cache[id] !== undefined) return cache[id];
      let e = (ov.ents && ov.ents[id]) ? deepClone(ov.ents[id]) : (base.e[id] ? deepClone(base.e[id]) : null);
      const nm = ov.names && ov.names[id];
      if (!e && nm) e = { id: id, n: nm.n, c: nm.c || 'unknown', v: nm.v || 'h', L: [], user: 1 };
      if (e && nm) { if (nm.n) e.n = nm.n; if (nm.c) e.c = nm.c; }
      if (e && ov.lv && ov.lv[id]) {
        const o = ov.lv[id];
        Object.keys(o).forEach(function (lvl) {
          const L = +lvl; const x = o[lvl];
          let row = e.L.find(function (r) { return r[0] === L; });
          if (!row) { row = [L, null, x.res || '', null, {}]; e.L.push(row); }
          if (x.cost !== undefined && x.cost !== null && x.cost !== '') row[1] = x.cost;
          if (x.res !== undefined) row[2] = x.res;
          if (x.secs !== undefined && x.secs !== null && x.secs !== '') row[3] = x.secs;
          ['t', 'l', 'h', 'p', 's', 'b', 'sl'].forEach(function (k) { if (x[k] !== undefined && x[k] !== null && x[k] !== '') row[4][k] = +x[k]; });
          row.ov = 1;
        });
        e.L.sort(function (a, b) { return a[0] - b[0]; });
        e.hasOv = 1;
      }
      cache[id] = e;
      return e;
    }
    function all() {
      const ids = new Set(Object.keys(base.e));
      if (ov.ents) Object.keys(ov.ents).forEach(function (k) { ids.add(k); });
      if (ov.names) Object.keys(ov.names).forEach(function (k) { ids.add(k); });
      return Array.from(ids).map(ent).filter(Boolean);
    }
    return { ent: ent, all: all, base: base, ov: ov };
  }

  // ---------- Caps ----------
  function lvRow(e, L) { return e && e.L.find(function (r) { return r[0] === L; }); }
  function maxWhere(e, fn) { let m = 0; if (!e) return 0; e.L.forEach(function (r) { if (fn(r[4] || {}, r)) m = Math.max(m, r[0]); }); return m; }
  function gates(db, th, bh) {
    const g = { th: th, bh: bh };
    const byTH = function (id) { return maxWhere(db.ent(id), function (q) { return (q.t || 0) <= th; }); };
    g.lab = byTH(ID.LAB); g.hh = byTH(ID.HH); g.ph = byTH(ID.PH); g.bs = byTH(ID.BS);
    g.sl = maxWhere(db.ent(ID.SL), function (q) { return (q.b || 0) <= (bh || 0); });
    return g;
  }
  function capOf(e, g) {
    if (!e) return 0;
    const th = g.th || 0, bh = g.bh || 0;
    if (e.v === 'b') {
      if (e.c === 'townhall') return bh;
      if (e.c === 'troop') return maxWhere(e, function (q) { return (q.sl || 0) <= g.sl && (q.b || 0) <= bh; });
      return maxWhere(e, function (q) { return (q.b || 0) <= bh; });
    }
    switch (e.c) {
      case 'troop': case 'spell': case 'siege':
        return maxWhere(e, function (q) { return (q.t || 0) <= th && (q.l || 0) <= g.lab; });
      case 'hero': return maxWhere(e, function (q) { return (q.h || 0) <= g.hh && (q.t || 0) <= th; });
      case 'pet': return maxWhere(e, function (q) { return (q.p || 0) <= g.ph && (q.t || 0) <= th; });
      case 'equipment': return maxWhere(e, function (q) { return (q.s || 0) <= g.bs; });
      case 'townhall': return th;
      default: return maxWhere(e, function (q) { return (q.t || 0) <= th; });
    }
  }
  function countCap(e, g) {
    if (!e || !e.cnt) return null;
    const k = String(e.v === 'b' ? g.bh : g.th);
    if (e.cnt[k] === undefined) return null;
    return e.cnt[k];
  }

  // ---------- Parse export ----------
  const SECTIONS = {
    buildings: 'h', traps: 'h', units: 'h', siege_machines: 'h', spells: 'h', heroes: 'h', pets: 'h', equipment: 'h', helpers: 'h',
    buildings2: 'b', traps2: 'b', units2: 'b', heroes2: 'b'
  };
  function parseExport(raw, db) {
    const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!j || typeof j !== 'object' || !j.tag) throw new Error('This does not look like a village export (no "tag").');
    const items = {}; const unknown = {}; const lockedEq = []; let crafting = null; let th = 0, bh = 0, thWeapon = null;
    Object.keys(SECTIONS).forEach(function (sec) {
      (j[sec] || []).forEach(function (x) {
        if (x.data === 1000097 && x.types) { crafting = x.types; return; }
        let id = String(x.data);
        let e = db.ent(id);
        if (SECTIONS[sec] === 'b' && db.ent(id + ':b')) { id = id + ':b'; e = db.ent(id); }
        if (!e) { unknown[id] = unknown[id] || { id: id, sec: sec, v: SECTIONS[sec], lvl: x.lvl }; }
        // The export lists every piece of hero equipment, owned or not; pieces you don't have show as level 1. Treat L1 as not unlocked.
        if (sec === 'equipment' && (x.lvl || 0) <= 1) { lockedEq.push(id); return; }
        if (id === ID.TH) { th = x.lvl; thWeapon = x.weapon || null; }
        if (id === ID.BH) bh = x.lvl;
        const it = items[id] || (items[id] = { id: id, sec: sec, v: SECTIONS[sec], entries: [] });
        it.entries.push({ lvl: x.lvl || 0, cnt: x.cnt || 1, timer: x.timer || 0, helper: !!x.helper_recurrent, gear: x.gear_up || 0, cool: x.helper_cooldown });
      });
    });
    return {
      tag: j.tag, ts: (j.timestamp || 0) * 1000, th: th, bh: bh, thWeapon: thWeapon, items: items, unknown: Object.values(unknown), crafting: crafting, lockedEq: lockedEq,
      boosts: j.boosts || {}, misc: { skins: (j.skins || []).length, sceneries: (j.sceneries || []).length, decos: (j.decos || []).length, obstacles: (j.obstacles || []).reduce(function (s, o) { return s + (o.cnt || 1); }, 0) }
    };
  }

  // ---------- Village summary ----------
  // manual: { id: {lvl: n} } user-entered levels for items missing in JSON
  function summarize(state, db, manual) {
    const g = gates(db, state.th, state.bh);
    const rows = [];
    const ids = new Set(Object.keys(state.items));
    if (manual) Object.keys(manual).forEach(function (k) { ids.add(k); });
    ids.forEach(function (id) {
      const it = state.items[id] || { id: id, v: (db.ent(id) || {}).v || 'h', entries: [] };
      const e = db.ent(id);
      let entries = it.entries.slice();
      if (manual && manual[id] && manual[id].lvl !== undefined && manual[id].lvl !== '') entries = [{ lvl: +manual[id].lvl, cnt: +(manual[id].cnt || 1), timer: 0 }];
      const cap = e ? capOf(e, g) : 0;
      const have = entries.reduce(function (s, x) { return s + x.cnt; }, 0);
      const cc = e ? countCap(e, g) : null;
      const cm = e && e.cntm ? e.cntm[String(g.th)] : undefined;
      let behind = 0, atMax = 0, sumL = 0, sumMax = 0; const cost = {}; let secs = 0; let unknownCost = false;
      entries.forEach(function (x) {
        const lv = Math.min(x.lvl, cap);
        sumL += lv * x.cnt; sumMax += cap * x.cnt;
        if (x.lvl >= cap) atMax += x.cnt;
        behind += Math.max(0, cap - x.lvl) * x.cnt;
        if (e) for (let L = x.lvl + 1 + (x.timer ? 1 : 0); L <= cap; L++) {
          const r = lvRow(e, L); if (!r) continue;
          if (r[1] === null || r[3] === null) unknownCost = true;
          if (Array.isArray(r[1])) { ['shiny', 'glowy', 'starry'].forEach(function (k, i) { cost[k] = (cost[k] || 0) + r[1][i] * x.cnt; }); }
          else if (r[1]) cost[r[2]] = (cost[r[2]] || 0) + r[1] * x.cnt;
          secs += (r[3] || 0) * x.cnt;
        }
        if (e && x.timer) secs += x.timer * 1; // remaining on running upgrade
      });
      rows.push({
        id: id, name: e ? e.n : ('Unknown #' + id), cat: e ? e.c : 'unknown', v: it.v, e: e, entries: entries, cap: cap, have: have,
        countCap: cc, countAfterMerges: cm, behind: behind, atMax: atMax, sumL: sumL, sumMax: sumMax, cost: cost, secs: secs,
        running: entries.filter(function (x) { return x.timer > 0; }), unknownCost: unknownCost, unv: e && e.unv
      });
    });
    // available but not yet built (count cap > 0, none owned)
    db.all().forEach(function (e) {
      if (ids.has(String(e.id)) || !e.cnt) return;
      if (e.v === 'b' && !state.bh) return;
      if (['defense', 'trap', 'army', 'resource', 'other'].indexOf(e.c) < 0) return;
      const cc = countCap(e, g); const cm = e.cntm ? e.cntm[String(g.th)] : undefined;
      if (cc && cc > 0 && cm !== 0 && !(e.c === 'crafted')) {
        if (String(e.id) === ID.CS) return;
        const cap = capOf(e, g);
        rows.push({ id: String(e.id), name: e.n, cat: e.c, v: e.v, e: e, entries: [], cap: cap, have: 0, countCap: cc, countAfterMerges: cm, behind: 0, atMax: 0, sumL: 0, sumMax: 0, cost: {}, secs: 0, running: [], missing: true });
      }
    });
    // equipment you haven't unlocked (level 1 in the export)
    (state.lockedEq || []).forEach(function (id) {
      const e = db.ent(id); if (!e || ids.has(id)) return;
      rows.push({ id: id, name: e.n, cat: e.c, v: e.v, e: e, entries: [], cap: capOf(e, g), have: 0, countCap: null, behind: 0, atMax: 0, sumL: 0, sumMax: 0, cost: {}, secs: 0, running: [], missing: true, locked: true });
    });
    rows.sort(function (a, b) { return (CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat)) || a.name.localeCompare(b.name); });
    return { gates: g, rows: rows };
  }

  function progressByCat(sum, village) {
    const out = {};
    sum.rows.forEach(function (r) {
      if (r.v !== (village || 'h') || r.cat === 'townhall' || r.cat === 'unknown' || r.cat === 'squad' || r.cat === 'helper' || !r.cap) return;
      const o = out[r.cat] || (out[r.cat] = { cat: r.cat, label: CAT_LABEL[r.cat] || r.cat, sumL: 0, sumMax: 0, items: 0, maxed: 0, behind: 0 });
      o.sumL += r.sumL; o.sumMax += r.sumMax; o.items += r.have; o.maxed += r.atMax; o.behind += r.behind;
    });
    return Object.values(out).map(function (o) { o.pct = o.sumMax ? Math.round(1000 * o.sumL / o.sumMax) / 10 : 100; return o; })
      .sort(function (a, b) { return CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat); });
  }

  // Progress toward a target Town Hall / Builder Hall (defaults to current), measured in upgrade time:
  //   % = time already spent on levels you have (plus the done part of running upgrades) ÷ time for every level up to the cap.
  // Unbuilt copies and locked troops, spells, heroes and pets count as nothing done. Categories with no upgrade time
  // (walls, hero equipment) are measured in levels instead and left out of the total. Missing times use unknownSecs.
  function progressDetail(state, db, manual, village, target, unknownSecs) {
    const UNK = unknownSecs || 7 * DAY;
    const vil = village || 'h';
    const g = gates(db, vil === 'h' ? (target || state.th) : state.th, vil === 'b' ? (target || state.bh) : state.bh);
    const skip = { townhall: 1, unknown: 1, squad: 1, helper: 1, crafted: 1 };
    const cats = {};
    const add = function (e, id, entries) {
      if (!e || e.v !== vil || skip[e.c]) return;
      const cap = capOf(e, g); if (!cap) return;
      const have = entries.reduce(function (s, x) { return s + x.cnt; }, 0);
      const cc = countCap(e, g); const cm = e.cntm ? e.cntm[String(vil === 'b' ? g.bh : g.th)] : undefined;
      let need = have;
      if (e.c === 'equipment') { if (!have) return; }
      else if (['troop', 'spell', 'siege', 'hero', 'pet'].indexOf(e.c) >= 0) need = Math.max(have, 1);
      else need = Math.max(have, (cm !== undefined ? cm : cc) || 0);
      if (!need) return;
      let sumL = 0, atMax = 0, behind = 0, tDone = 0, tTot = 0, guessed = false; const lv = {};
      const first = e.L.length ? e.L[0][0] : 1;
      const secs = function (L) { const r = lvRow(e, L); if (!r) { if (L < first) return 0; guessed = true; return UNK; } if (r[3] === null || r[3] === undefined) { guessed = true; return UNK; } return r[3]; };
      let copyTot = 0; for (let L = 1; L <= cap; L++) copyTot += secs(L);
      entries.forEach(function (x) {
        sumL += Math.min(x.lvl, cap) * x.cnt; if (x.lvl >= cap) atMax += x.cnt; behind += Math.max(0, cap - x.lvl) * x.cnt; lv[x.lvl] = (lv[x.lvl] || 0) + x.cnt;
        let done = 0; for (let L = 1; L <= Math.min(x.lvl, cap); L++) done += secs(L);
        if (x.timer && x.lvl < cap) done += Math.max(0, secs(x.lvl + 1) - x.timer);
        tDone += done * x.cnt; tTot += copyTot * x.cnt;
      });
      behind += (need - have) * cap; tTot += (need - have) * copyTot;
      const c = cats[e.c] || (cats[e.c] = { cat: e.c, label: CAT_LABEL[e.c] || e.c, sumL: 0, sumMax: 0, tDone: 0, tTot: 0, items: [], maxed: 0, total: 0, guessed: false });
      const it = { id: id, name: e.n, cap: cap, have: have, need: need, lv: lv, sumL: sumL, sumMax: cap * need, behind: behind, atMax: atMax,
        tDone: tDone, tTot: tTot, tLeft: Math.max(0, tTot - tDone), guessed: guessed,
        running: entries.some(function (x) { return x.timer > 0; }), locked: have === 0 };
      it.pct = it.tTot ? Math.round(1000 * tDone / tTot) / 10 : (it.sumMax ? Math.round(1000 * sumL / it.sumMax) / 10 : 100);
      if (sumL >= it.sumMax) it.pct = 100;
      c.items.push(it); c.sumL += sumL; c.sumMax += it.sumMax; c.tDone += tDone; c.tTot += tTot; c.maxed += atMax; c.total += need; c.guessed = c.guessed || guessed;
    };
    const seen = {};
    Object.keys(state.items).concat(Object.keys(manual || {})).forEach(function (id) {
      if (seen[id]) return; seen[id] = 1;
      const it = state.items[id] || { entries: [] }; let entries = it.entries.slice();
      if (manual && manual[id] && manual[id].lvl !== undefined && manual[id].lvl !== '') entries = [{ lvl: +manual[id].lvl, cnt: +(manual[id].cnt || 1), timer: 0 }];
      add(db.ent(id), id, entries);
    });
    db.all().forEach(function (e) { const id = String(e.id); if (!seen[id] && id !== ID.CS) add(e, id, []); });
    const list = Object.values(cats).map(function (c) {
      c.byLevel = !c.tTot; c.tLeft = Math.max(0, c.tTot - c.tDone);
      c.pct = c.tTot ? Math.round(1000 * c.tDone / c.tTot) / 10 : (c.sumMax ? Math.round(1000 * c.sumL / c.sumMax) / 10 : 100);
      c.items.sort(function (a, b) { return a.pct - b.pct || a.name.localeCompare(b.name); });
      return c;
    }).sort(function (a, b) { return CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat); });
    const tot = list.reduce(function (o, c) { if (!c.byLevel && c.cat !== 'wall') { o.d += c.tDone; o.t += c.tTot; o.g = o.g || c.guessed; } return o; }, { d: 0, t: 0, g: false });
    return { th: g.th, bh: g.bh, cats: list, pct: tot.t ? Math.round(1000 * tot.d / tot.t) / 10 : 100, tDone: tot.d, tTot: tot.t, tLeft: Math.max(0, tot.t - tot.d), guessed: tot.g,
      byLevel: list.filter(function (c) { return c.byLevel || c.cat === 'wall'; }) };
  }
  function maxHall(db, village) { const e = db.ent(village === 'b' ? ID.BH : ID.TH); return e ? e.L[e.L.length - 1][0] : 0; }

  // ---------- Priorities ----------
  const DEFAULT_BUILD_ORDER = ['Laboratory', 'Hero Hall', 'Clan Castle', 'Army Camp', 'Pet House', 'Blacksmith', 'Spell Factory', 'Dark Spell Factory', 'Workshop', 'Barracks', 'Dark Barracks',
    'Giga Bomb', 'Firespitter', 'Multi-Gear Tower', 'Multi-Archer Tower', 'Ricochet Cannon', 'Inferno Tower', 'Eagle Artillery', 'Scattershot', 'Monolith', 'Spell Tower', 'Hidden Tesla', 'Wizard Tower', 'X-Bow', 'Air Defense', 'Bomb Tower', 'Mortar', 'Air Sweeper', 'Archer Tower', 'Cannon', "Builder's Hut",
    'Seeking Air Mine', 'Tornado Trap', 'Skeleton Trap', 'Air Bomb', 'Giant Bomb', 'Bomb', 'Spring Trap', 'Squad Barracks',
    'Dark Elixir Storage', 'Gold Storage', 'Elixir Storage', 'Dark Elixir Drill', 'Gold Mine', 'Elixir Collector'];
  function defaultPriorities(sum) {
    const hv = sum.rows.filter(function (r) { return r.v === 'h' && r.cap && (r.behind > 0 || r.missing); });
    const byName = function (list) { return function (a, b) { const ia = list.indexOf(a.name), ib = list.indexOf(b.name); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || b.behind - a.behind; }; };
    const heroes = hv.filter(function (r) { return r.cat === 'hero'; }).sort(function (a, b) { return heroChain(b) - heroChain(a); });
    const bld = hv.filter(function (r) { return ['defense', 'trap', 'army', 'resource', 'other'].indexOf(r.cat) >= 0 && r.id !== ID.WALL; }).sort(byName(DEFAULT_BUILD_ORDER));
    const lab = hv.filter(function (r) { return ['troop', 'spell', 'siege'].indexOf(r.cat) >= 0; }).sort(function (a, b) { return b.behind - a.behind; });
    const pet = hv.filter(function (r) { return r.cat === 'pet'; }).sort(function (a, b) { return b.behind - a.behind; });
    const bb = sum.rows.filter(function (r) { return r.v === 'b' && r.cap && r.behind > 0 && r.e && r.e.c !== 'wall' && r.e.c !== 'troop'; }).sort(function (a, b) { return b.behind - a.behind; });
    const bbl = sum.rows.filter(function (r) { return r.v === 'b' && r.cap && r.behind > 0 && r.e && r.e.c === 'troop'; }).sort(function (a, b) { return b.behind - a.behind; });
    const eq = sum.rows.filter(function (r) { return r.cat === 'equipment' && r.behind > 0 && r.have; }).sort(function (a, b) { return (b.entries[0] ? b.entries[0].lvl : 0) - (a.entries[0] ? a.entries[0].lvl : 0); }).slice(0, 8);
    const m = function (r) { return { id: r.id, target: r.cap }; };
    const known = function (r) { return !r.unv; };
    return { builder: heroes.filter(known).map(m).concat(bld.filter(known).map(m)), lab: lab.filter(known).map(m), pet: pet.map(m), bb: bb.map(m), bblab: bbl.map(m), ore: eq.map(m) };
    function heroChain(r) { return r.secs; }
  }

  // ---------- Scheduler ----------
  function schedule(state, db, prio, settings, sum) {
    settings = settings || {};
    sum = sum || summarize(state, db, settings.manual);
    const rowsById = {}; sum.rows.forEach(function (r) { rowsById[r.id] = r; });
    const t0 = settings.start || state.ts || Date.now();
    const bMult = settings.builderMult || 1, lMult = settings.labMult || 1, pMult = settings.petMult || 1;
    const costMult = settings.costMult || 1;
    const maxHeroes = settings.maxHeroes === undefined ? 99 : settings.maxHeroes;
    const horizon = (settings.horizonDays || 1500) * DAY;
    const tasks = [];
    const startCostWindow = settings.discountUntil || 0;

    function laneFor(r) {
      if (r.v === 'b') return r.cat === 'troop' ? 'bblab' : 'bb';
      return LANE_OF_CAT[r.cat] || null;
    }
    // instances
    const inst = {}; // id -> [{lvl, ready}]
    function instances(id) {
      if (inst[id]) return inst[id];
      const r = rowsById[id]; const arr = [];
      if (!r) return (inst[id] = arr);
      r.entries.forEach(function (x) {
        for (let k = 0; k < x.cnt; k++) {
          if (x.timer && k === 0) arr.push({ lvl: x.lvl + 1, ready: x.timer, runFrom: x.lvl });
          else arr.push({ lvl: x.lvl, ready: 0 });
        }
      });
      // missing buildings (count cap > have): treat as level 0 to build
      if (r.countCap && r.countAfterMerges !== 0 && r.cat !== 'hero') {
        const target = r.countAfterMerges !== undefined ? r.countAfterMerges : r.countCap;
        for (let k = r.have; k < target; k++) arr.push({ lvl: 0, ready: 0 });
      }
      inst[id] = arr; return arr;
    }
    // lanes
    const nB = settings.builders || countBuilders(state);
    const lanes = { builder: [], lab: [{ free: 0 }], pet: [{ free: 0 }], bb: [], bblab: [{ free: 0 }] };
    for (let i = 0; i < nB; i++) lanes.builder.push({ free: 0 });
    for (let i = 0; i < (settings.bbBuilders || 2); i++) lanes.bb.push({ free: 0 });
    // running upgrades occupy lanes
    sum.rows.forEach(function (r) {
      const ln = laneFor(r); if (!ln) return;
      r.entries.forEach(function (x) {
        if (!x.timer) return;
        const L = lanes[ln]; const slot = L.reduce(function (a, b) { return a.free <= b.free ? a : b; });
        slot.free = Math.max(slot.free, x.timer);
        tasks.push({ id: r.id, name: r.name, cat: r.cat, lane: ln, from: x.lvl, to: x.lvl + 1, start: t0, end: t0 + x.timer * 1000, running: true, secs: x.timer });
      });
    });
    const heroBusy = {}; // hero id -> until (sec)
    sum.rows.forEach(function (r) { if (r.cat === 'hero') r.entries.forEach(function (x) { if (x.timer) heroBusy[r.id] = x.timer; }); });

    function plan(laneName, list) {
      const L = lanes[laneName]; if (!L || !L.length || !list) return;
      const entries = list.filter(function (p) { return rowsById[p.id] && laneFor(rowsById[p.id]) === laneName; });
      const isHero = function (id) { return rowsById[id] && rowsById[id].cat === 'hero'; };
      let guard = 0;
      while (guard++ < 20000) {
        const slot = L.reduce(function (a, b) { return a.free <= b.free ? a : b; });
        const now = slot.free;
        if (now > horizon) break;
        let pick = null; let nextReady = Infinity;
        const herosActive = Object.keys(heroBusy).filter(function (h) { return heroBusy[h] > now; }).length;
        for (let i = 0; i < entries.length && !pick; i++) {
          const p = entries[i]; const r = rowsById[p.id]; const e = r.e; const target = Math.min(p.target || r.cap, r.cap);
          if (isHero(p.id)) {
            const ins = instances(p.id)[0]; if (!ins || ins.lvl >= target) continue;
            const busyUntil = Math.max(heroBusy[p.id] || 0, ins.ready);
            if (busyUntil > now) { nextReady = Math.min(nextReady, busyUntil); continue; }
            if (herosActive >= maxHeroes) { const soon = Math.min.apply(null, Object.values(heroBusy).filter(function (v) { return v > now; })); nextReady = Math.min(nextReady, soon); continue; }
            pick = { p: p, ins: ins, r: r, e: e }; break;
          }
          const arr = instances(p.id);
          for (let k = 0; k < arr.length; k++) {
            const ins = arr[k]; if (ins.lvl >= target) continue;
            if (ins.ready > now) { nextReady = Math.min(nextReady, ins.ready); continue; }
            pick = { p: p, ins: ins, r: r, e: e }; break;
          }
        }
        if (!pick) { if (nextReady === Infinity) break; slot.free = nextReady; continue; }
        const L2 = pick.ins.lvl + 1; const row = lvRow(pick.e, L2);
        const mult = laneName === 'lab' || laneName === 'bblab' ? lMult : laneName === 'pet' ? pMult : bMult;
        const rawT = (row && row[3] !== null && row[3] !== undefined) ? row[3] : (settings.unknownDays || 7) * DAY;
        const dur = Math.max(60, Math.round(rawT * mult));
        const cmul = (startCostWindow && (t0 + now * 1000) < startCostWindow) ? costMult : 1;
        tasks.push({ id: pick.r.id, name: pick.r.name, cat: pick.r.cat, lane: laneName, from: pick.ins.lvl, to: L2, start: t0 + now * 1000, end: t0 + (now + dur) * 1000, secs: dur, cost: row ? (Array.isArray(row[1]) ? null : (row[1] === null ? null : Math.round(row[1] * cmul))) : null, res: row ? row[2] : '', unknown: !row || row[3] === null });
        pick.ins.lvl = L2; pick.ins.ready = now + dur;
        if (isHero(pick.r.id)) heroBusy[pick.r.id] = now + dur;
        slot.free = now + dur;
      }
    }
    plan('builder', prio.builder); plan('lab', prio.lab); plan('pet', prio.pet); plan('bb', prio.bb); plan('bblab', prio.bblab);
    tasks.sort(function (a, b) { return a.end - b.end; });
    const ends = {}; tasks.forEach(function (t) { ends[t.lane] = Math.max(ends[t.lane] || 0, t.end); });
    return { tasks: tasks, laneEnd: ends, builders: nB };
  }
  function countBuilders(state) {
    const h = state.items[ID.BHUT]; const bob = state.items[ID.BOB];
    let n = h ? h.entries.reduce(function (s, x) { return s + x.cnt; }, 0) : 5;
    if (bob) n += 1;
    return n || 5;
  }

  // ---------- Diff ----------
  function diff(a, b, db) {
    const out = { done: [], started: [], days: (b.ts - a.ts) / 86400000 };
    const ids = new Set(Object.keys(a.items).concat(Object.keys(b.items)));
    ids.forEach(function (id) {
      // equipment that was still level 1 (not unlocked) in the older export starts from level 1, not 0
      const ea = a.items[id] ? a.items[id].entries : ((a.lockedEq || []).indexOf(id) >= 0 ? [{ lvl: 1, cnt: 1 }] : []); const eb = b.items[id] ? b.items[id].entries : [];
      const name = (db.ent(id) || {}).n || ('#' + id);
      const levels = function (es) { const m = {}; es.forEach(function (x) { m[x.lvl] = (m[x.lvl] || 0) + x.cnt; }); return m; };
      const sumLv = function (es) { return es.reduce(function (s, x) { return s + x.lvl * x.cnt; }, 0); };
      const gained = sumLv(eb) - sumLv(ea);
      if (gained > 0) out.done.push({ id: id, name: name, levels: gained, from: levels(ea), to: levels(eb) });
      const tb = eb.filter(function (x) { return x.timer; });
      tb.forEach(function (x) {
        const was = ea.some(function (y) { return y.timer && y.lvl === x.lvl && (y.timer - x.timer) > 0 && Math.abs((y.timer - x.timer) - (b.ts - a.ts) / 1000) < 3 * 86400; });
        if (!was) out.started.push({ id: id, name: name, from: x.lvl, to: x.lvl + 1, end: b.ts + x.timer * 1000 });
      });
    });
    return out;
  }

  // ---------- Book finder ----------
  const BOOKS = {
    building: { label: 'Book of Building', cats: ['defense', 'trap', 'army', 'resource', 'other', 'townhall'] },
    fighting: { label: 'Book of Fighting', cats: ['troop'] },
    spells: { label: 'Book of Spells', cats: ['spell'] },
    heroes: { label: 'Book of Heroes', cats: ['hero', 'pet'] },
    everything: { label: 'Book of Everything', cats: ['defense', 'trap', 'army', 'resource', 'other', 'townhall', 'troop', 'spell', 'siege', 'hero', 'pet'] }
  };
  function bookOptions(kind, sum, settings) {
    const b = BOOKS[kind]; if (!b) return [];
    const out = [];
    const mult = function (cat) { return (cat === 'troop' || cat === 'spell' || cat === 'siege') ? (settings.labMult || 1) : cat === 'pet' ? (settings.petMult || 1) : (settings.builderMult || 1); };
    sum.rows.forEach(function (r) {
      if (r.v !== 'h' || b.cats.indexOf(r.cat) < 0 || !r.e) return;
      r.entries.forEach(function (x) {
        if (x.timer) out.push({ name: r.name, from: x.lvl, to: x.lvl + 1, secs: x.timer, running: true });
      });
      // next fresh upgrade (lowest-level non-running instance)
      const idle = r.entries.filter(function (x) { return !x.timer && x.lvl < r.cap; }).sort(function (a, c) { return a.lvl - c.lvl; })[0];
      if (idle) { const row = lvRow(r.e, idle.lvl + 1); if (row && row[3]) out.push({ name: r.name, from: idle.lvl, to: idle.lvl + 1, secs: Math.round(row[3] * mult(r.cat)), running: false }); }
      // longest step left up to cap
      let best = null;
      r.entries.forEach(function (x) { for (let L = x.lvl + 1 + (x.timer ? 1 : 0); L <= r.cap; L++) { const row = lvRow(r.e, L); if (row && row[3] && (!best || row[3] > best.secs)) best = { name: r.name, from: L - 1, to: L, secs: Math.round(row[3] * mult(r.cat)), later: true }; } });
      if (best && (!idle || best.to !== idle.lvl + 1)) out.push(best);
    });
    return out.sort(function (a, c) { return c.secs - a.secs; }).slice(0, 12);
  }

  // ---------- Walls ----------
  function wallCalc(sum, db, settings) {
    const w = sum.rows.find(function (r) { return r.id === ID.WALL; }); if (!w) return null;
    const e = w.e; const cap = w.cap; let total = 0; const per = [];
    w.entries.forEach(function (x) { let c = 0; for (let L = x.lvl + 1; L <= cap; L++) { const r = lvRow(e, L); c += r ? (r[1] || 0) : 0; } per.push({ lvl: x.lvl, cnt: x.cnt, each: c }); total += c * x.cnt; });
    const disc = settings && settings.wallDiscount ? settings.wallDiscount : 1;
    const capG = storageCap(sum, db, 'gold'), capE = storageCap(sum, db, 'elixir');
    const t = total * disc;
    return { cap: cap, per: per, total: t, gold: capG, elixir: capE, fillsBoth: capG + capE ? Math.ceil(t / (capG + capE)) : null, fillsGold: capG ? Math.ceil(t / capG) : null, rings: ringsNeeded(w, e) };
  }
  function ringsNeeded(w, e) { let n = 0; w.entries.forEach(function (x) { for (let L = x.lvl + 1; L <= w.cap; L++) { const r = e.wr && e.wr[L]; n += (r || 0) * x.cnt; } }); return n; }
  function storageCap(sum, db, kind) {
    const id = kind === 'gold' ? ID.GS : kind === 'elixir' ? ID.ES : ID.DS;
    const r = sum.rows.find(function (x) { return x.id === id; }); let c = 0;
    if (r && r.e && r.e.cap) r.entries.forEach(function (x) { c += (r.e.cap[String(x.lvl)] || 0) * x.cnt; });
    const th = db.ent(ID.TH); const st = th && th.stor && th.stor[String(sum.gates.th)];
    if (st) c += kind === 'gold' ? st.gold : kind === 'elixir' ? st.elixir : st.darkElixir;
    return c;
  }

  // ---------- Ore ----------
  function orePlan(sum, list, income) {
    income = income || [33000, 2000, 150];
    let cs = 0, cg = 0, ct = 0; const out = [];
    (list || []).forEach(function (p) {
      const r = sum.rows.find(function (x) { return x.id === p.id; }); if (!r || !r.e) return;
      const from = r.entries[0] ? r.entries[0].lvl : 0; const to = Math.min(p.target || r.cap, r.cap);
      let s = 0, g = 0, t = 0;
      for (let L = from + 1; L <= to; L++) { const row = lvRow(r.e, L); if (row && Array.isArray(row[1])) { s += row[1][0]; g += row[1][1]; t += row[1][2]; } }
      cs += s; cg += g; ct += t;
      const months = Math.max(income[0] ? cs / income[0] : 0, income[1] ? cg / income[1] : 0, income[2] ? ct / income[2] : 0);
      out.push({ id: p.id, name: r.name, hero: r.e.hero, from: from, to: to, ore: [s, g, t], months: months });
    });
    return out;
  }


  // ---------- Data health ----------
  function dbGaps(db) {
    const out = [];
    db.all().forEach(function (e) {
      if (e.c === 'crafted') return;
      const id = String(e.id);
      if (!e.L || !e.L.length) { out.push({ id: id, name: e.n, sev: 'error', kind: 'no-levels', msg: 'No levels in the database' }); return; }
      const nullCost = [], nullTime = [], gaps = [];
      e.L.forEach(function (r, i) {
        if (r[1] === null || r[1] === undefined) nullCost.push(r[0]);
        if ((r[3] === null || r[3] === undefined) && r[0] > 1) nullTime.push(r[0]);
        if (i > 0 && r[0] !== e.L[i - 1][0] + 1) gaps.push(e.L[i - 1][0] + 1 + (r[0] - e.L[i - 1][0] > 2 ? '–' + (r[0] - 1) : ''));
      });
      if (e.L[0][0] > 1 && e.c !== 'townhall') gaps.unshift('1' + (e.L[0][0] > 2 ? '–' + (e.L[0][0] - 1) : ''));
      if (nullCost.length) out.push({ id: id, name: e.n, sev: 'warn', kind: 'cost', msg: 'Missing cost for level ' + nullCost.join(', ') });
      if (nullTime.length) out.push({ id: id, name: e.n, sev: 'warn', kind: 'time', msg: 'Missing time for level ' + nullTime.join(', ') });
      if (gaps.length) out.push({ id: id, name: e.n, sev: 'warn', kind: 'gap', msg: 'Levels missing: ' + gaps.join(', ') });
      if (e.unv) out.push({ id: id, name: e.n, sev: 'info', kind: 'unverified', msg: 'Added from release notes; not checked against game data' });
      if (e.v === 'h' && ['defense', 'trap', 'army', 'resource', 'hero', 'troop', 'spell', 'siege', 'pet'].indexOf(e.c) >= 0) {
        const top = e.L.reduce(function (m, r) { return Math.max(m, (r[4] || {}).t || 0, e.c === 'hero' ? 0 : 0); }, 0);
        if (e.c !== 'hero' && e.c !== 'pet' && top && top < 19 && top >= 16) out.push({ id: id, name: e.n, sev: 'info', kind: 'th19', msg: 'No TH19 levels yet (highest needs TH' + top + ')' });
      }
      if (e.cnt && e.v === 'h' && e.cnt['19'] === undefined && e.cnt['18'] !== undefined) out.push({ id: id, name: e.n, sev: 'info', kind: 'count', msg: 'No building count for TH19' });
    });
    const order = { error: 0, warn: 1, info: 2 };
    return out.sort(function (a, b) { return order[a.sev] - order[b.sev] || a.name.localeCompare(b.name); });
  }
  function villageWarnings(state, sum, db, sch, manual, now) {
    now = now || Date.now();
    const out = [];
    state.unknown.forEach(function (u) { out.push({ id: u.id, name: '#' + u.id, sev: 'error', kind: 'missing-key', msg: 'Unknown ID in "' + u.sec + '" (level ' + (u.lvl || '?') + '). Name it so it counts.' }); });
    const age = (now - state.ts) / 86400000;
    if (age > 3) out.push({ id: '', name: 'Export', sev: 'warn', kind: 'stale', msg: 'Latest export is ' + Math.floor(age) + ' days old; levels and timers may be out of date.' });
    sum.rows.forEach(function (r) {
      if (!r.e) return;
      r.entries.forEach(function (x) {
        if (x.lvl > 0 && !lvRow(r.e, x.lvl) && r.e.L.length) out.push({ id: r.id, name: r.name, sev: 'error', kind: 'level-missing', msg: 'Level ' + x.lvl + ' from the export is not in the database' });
        if (r.cap && x.lvl > r.cap) out.push({ id: r.id, name: r.name, sev: 'warn', kind: 'over-cap', msg: 'Level ' + x.lvl + ' is above the TH' + state.th + ' max (' + r.cap + ') the database expects' });
        if (x.timer && state.ts + x.timer * 1000 < now) out.push({ id: r.id, name: r.name, sev: 'info', kind: 'finished', msg: 'Upgrade to ' + (x.lvl + 1) + ' has finished since the export (' + new Date(state.ts + x.timer * 1000).toLocaleString() + ')' });
      });
      if (r.unknownCost && r.behind) out.push({ id: r.id, name: r.name, sev: 'warn', kind: 'gap', msg: 'Some levels you still need have no cost or time, so plan dates are guessed' });
      if (r.missing && !r.locked) out.push({ id: r.id, name: r.name, sev: 'info', kind: 'not-built', msg: 'Available at TH' + state.th + ' but not built (' + (r.countAfterMerges !== undefined ? r.countAfterMerges : r.countCap) + ' allowed)' });
      if (r.countCap && r.have > (r.countCap || 0) && r.countAfterMerges === undefined) out.push({ id: r.id, name: r.name, sev: 'warn', kind: 'count', msg: 'You have ' + r.have + ' but the database allows ' + r.countCap + ' at TH' + state.th });
    });
    Object.keys(manual || {}).forEach(function (id) { const e = db.ent(id); out.push({ id: id, name: e ? e.n : '#' + id, sev: 'info', kind: 'manual', msg: 'Level set by hand (L' + manual[id].lvl + '), export value ignored' }); });
    if (sch) { const g = sch.tasks.filter(function (t) { return t.unknown && !t.running; }); if (g.length) out.push({ id: '', name: 'Plan', sev: 'warn', kind: 'guessed', msg: g.length + ' planned upgrades use a guessed time (' + Array.from(new Set(g.map(function (t) { return t.name; }))).slice(0, 4).join(', ') + ')' }); }
    const order = { error: 0, warn: 1, info: 2 };
    return out.sort(function (a, b) { return order[a.sev] - order[b.sev] || a.name.localeCompare(b.name); });
  }
  function keyMap(db, state, ov) {
    const inV = state ? state.items : {};
    return db.all().filter(function (e) { return e.c !== 'crafted'; }).map(function (e) {
      const id = String(e.id); const raw = id.split(':')[0];
      let src = 'built-in';
      if (ov && ov.ents && ov.ents[id]) src = 'added'; else if (ov && ov.names && ov.names[id]) src = 'named by you'; else if (e.unv) src = 'release notes';
      const it = inV[id];
      return { key: raw, id: id, name: e.n, cat: e.c, v: e.v, levels: e.L.length, top: e.L.length ? e.L[e.L.length - 1][0] : 0, src: src, edited: !!e.hasOv, have: it ? it.entries.map(function (x) { return x.lvl; }) : null, sec: it ? it.sec : null };
    }).concat(state ? state.unknown.filter(function (u) { return !db.ent(u.id); }).map(function (u) { return { key: u.id, id: u.id, name: '(unknown)', cat: 'unknown', v: u.v, levels: 0, top: 0, src: 'missing', edited: false, have: [u.lvl], sec: u.sec }; }) : [])
      .sort(function (a, b) { return (+a.key) - (+b.key) || a.v.localeCompare(b.v); });
  }

  // ---------- ICS ----------
  function ics(tasks, villageName) {
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const fmt = function (ms) { const d = new Date(ms); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00Z'; };
    const esc = function (s) { return String(s).replace(/[\\,;]/g, function (c) { return '\\' + c; }).replace(/\n/g, '\\n'); };
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clash Planner//EN', 'CALSCALE:GREGORIAN'];
    tasks.forEach(function (t, i) {
      lines.push('BEGIN:VEVENT', 'UID:cp-' + i + '-' + t.end + '@clashplanner', 'DTSTAMP:' + fmt(Date.now()), 'DTSTART:' + fmt(t.end), 'DTEND:' + fmt(t.end + 15 * 60000),
        'SUMMARY:' + esc((villageName ? villageName + ': ' : '') + t.name + ' ' + t.from + ' → ' + t.to + ' done'),
        'DESCRIPTION:' + esc((t.running ? 'Running upgrade' : 'Planned upgrade') + ' (' + t.lane + ')'), 'BEGIN:VALARM', 'TRIGGER:-PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(t.name + ' done'), 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  // generic calendar events: [{start, title, desc, uid}]
  function icsEvents(events) {
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const fmt = function (ms) { const d = new Date(ms); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00Z'; };
    const esc = function (s) { return String(s).replace(/[\\,;]/g, function (c) { return '\\' + c; }).replace(/\n/g, '\\n'); };
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clash Planner//EN', 'CALSCALE:GREGORIAN'];
    events.forEach(function (ev, i) {
      lines.push('BEGIN:VEVENT', 'UID:' + (ev.uid || ('cp-' + i + '-' + ev.start)).replace(/[^\w.-]/g, '-') + '@clashplanner', 'DTSTAMP:' + fmt(Date.now()), 'DTSTART:' + fmt(ev.start), 'DTEND:' + fmt(ev.start + 15 * 60000),
        'SUMMARY:' + esc(ev.title), 'DESCRIPTION:' + esc(ev.desc || ''), 'BEGIN:VALARM', 'TRIGGER:-PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(ev.title), 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  // ---------- Formatting ----------
  function fmtDur(secs) {
    if (secs === null || secs === undefined) return '?';
    secs = Math.round(secs);
    if (secs < 60) return secs + 's';
    const d = Math.floor(secs / DAY), h = Math.floor((secs % DAY) / 3600), m = Math.floor((secs % 3600) / 60);
    if (d) return d + 'd' + (h ? ' ' + h + 'h' : '');
    if (h) return h + 'h' + (m ? ' ' + m + 'm' : '');
    return m + 'm';
  }
  function fmtNum(n) {
    if (n === null || n === undefined) return '?';
    if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B';
    if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
    if (Math.abs(n) >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(Math.round(n));
  }
  function parseDur(s) {
    if (s === null || s === undefined || s === '') return null;
    if (typeof s === 'number') return s;
    s = String(s).trim().toLowerCase(); if (/^\d+(\.\d+)?$/.test(s)) return Math.round(parseFloat(s) * DAY);
    let t = 0; const re = /(\d+(?:\.\d+)?)\s*([dhms])/g; let m; let any = false;
    while ((m = re.exec(s))) { any = true; const v = parseFloat(m[1]); t += m[2] === 'd' ? v * DAY : m[2] === 'h' ? v * 3600 : m[2] === 'm' ? v * 60 : v; }
    return any ? Math.round(t) : null;
  }
  function parseNum(s) {
    if (s === null || s === undefined || s === '') return null;
    if (typeof s === 'number') return s;
    s = String(s).trim().toUpperCase().replace(/,/g, ''); const m = s.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/); if (!m) return null;
    return Math.round(parseFloat(m[1]) * (m[2] === 'K' ? 1e3 : m[2] === 'M' ? 1e6 : m[2] === 'B' ? 1e9 : 1));
  }

  const API = { DAY: DAY, ID: ID, CAT_LABEL: CAT_LABEL, CAT_ORDER: CAT_ORDER, RES_LABEL: RES_LABEL, BOOKS: BOOKS, makeDB: makeDB, gates: gates, capOf: capOf, lvRow: lvRow, parseExport: parseExport, summarize: summarize, progressByCat: progressByCat, progressDetail: progressDetail, maxHall: maxHall, defaultPriorities: defaultPriorities, schedule: schedule, countBuilders: countBuilders, diff: diff, bookOptions: bookOptions, wallCalc: wallCalc, storageCap: storageCap, orePlan: orePlan, ics: ics, icsEvents: icsEvents, dbGaps: dbGaps, villageWarnings: villageWarnings, keyMap: keyMap, fmtDur: fmtDur, fmtNum: fmtNum, parseDur: parseDur, parseNum: parseNum };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.CP = API;
})(typeof window !== 'undefined' ? window : this);
