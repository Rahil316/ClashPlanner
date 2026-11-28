// ---------- Hero equipment advice ----------
// `eq` is data/equipment.json: community rankings (sourced, dated) plus how each piece is obtained.
//   overall / upgrade / unlock: id lists, best first; byTH: {th: id list}; pairs: {BK: [[id, id], ...]};
//   eq: {id: {tier, get: hero-default|blacksmith|event|trader|..., how, uses, gems}}.
// Availability (hero unlocked, Blacksmith level allowed) comes from the database, not the rankings.
const HERO_ABBR = {
  "barbarian-king": "BK",
  "archer-queen": "AQ",
  "grand-warden": "GW",
  "royal-champion": "RC",
  "minion-prince": "MP",
  "dragon-duke": "DD",
};
// The ranking for a Town Hall: the nearest byTH list at or below it (the lowest one below that), else overall.
function eqRankFor(eq, th) {
  if (!eq) return [];
  const ks = Object.keys(eq.byTH || {})
    .map(Number)
    .sort(function (a, b) {
      return a - b;
    });
  if (!ks.length || th === "overall") return eq.overall || [];
  const k =
    ks
      .filter(function (x) {
        return x <= th;
      })
      .pop() || ks[0];
  return eq.byTH[String(k)] || eq.overall || [];
}
function eqAdvice(state, sum, db, eq, th) {
  eq = eq || {};
  th = th || state.th;
  const g = gates(db, th, state.bh);
  const rank = eqRankFor(eq, th);
  const at = function (list, id) {
    const i = (list || []).indexOf(id);
    return i < 0 ? 9999 : i;
  };
  const heroes = {};
  db.all().forEach(function (e) {
    if (e.c === "hero" && e.v === "h" && e.slug) heroes[e.slug] = e;
  });
  const rowOf = {};
  sum.rows.forEach(function (r) {
    if (r.cat === "equipment") rowOf[r.id] = r;
  });
  const heroRow = {};
  sum.rows.forEach(function (r) {
    if (r.cat === "hero" && r.v === "h" && r.e && r.e.slug)
      heroRow[r.e.slug] = r;
  });
  const bsNow =
    state.items[ID.BS] && state.items[ID.BS].entries.length
      ? Math.max.apply(
          null,
          state.items[ID.BS].entries.map(function (x) {
            return x.lvl;
          }),
        )
      : 0;
  const items = db
    .all()
    .filter(function (e) {
      return e.c === "equipment" && e.v === "h";
    })
    .map(function (e) {
      const id = String(e.id);
      const info = (eq.eq || {})[id] || {};
      const r = rowOf[id];
      const he = heroes[e.hero];
      const hr = heroRow[e.hero];
      const bsNeed = e.L.length ? (e.L[0][4] && e.L[0][4].s) || 0 : 0;
      const owned = !!(r && r.have);
      return {
        id: id,
        name: e.n,
        hero: e.hero,
        heroName: he ? he.n : e.hero,
        abbr: HERO_ABBR[e.hero] || "",
        tier: info.tier || null,
        get: info.get || (/^epic$/i.test(e.rar || "") ? "event" : "blacksmith"),
        how: info.how || "",
        uses: info.uses || "",
        why: info.why || "",
        gems: info.gems || null,
        epic: /^epic$/i.test(e.rar || ""),
        owned: owned,
        lvl: owned ? r.entries[0].lvl : 0,
        cap: capOf(e, g),
        behind: owned ? r.behind : 0,
        heroOwned: !!(hr && hr.have),
        heroAt: !!(he && capOf(he, g)),
        bsNeed: bsNeed,
        bsOk: bsNeed <= g.bs,
        rank: at(rank, id),
      };
    });
  const byRank = function (a, b) {
    return a.rank - b.rank || a.name.localeCompare(b.name);
  };
  // Ranked list of what this Town Hall can use (hero unlocked by then, Blacksmith allows it).
  const ranked = items
    .filter(function (x) {
      return x.heroAt && x.bsOk;
    })
    .sort(byRank);
  const owned = items
    .filter(function (x) {
      return x.owned;
    })
    .sort(byRank);
  // Ore: pieces you own, by the upgrade order, then this TH's ranking. Pieces nobody ranks go last.
  const upgrade = owned
    .filter(function (x) {
      return x.behind > 0;
    })
    .sort(function (a, b) {
      return (
        Math.min(at(eq.upgrade, a.id), 5000 + a.rank) -
          Math.min(at(eq.upgrade, b.id), 5000 + b.rank) || byRank(a, b)
      );
    });
  // Unlock / buy: what you don't have yet, with the step that gets it.
  const unlock = items
    .filter(function (x) {
      return !x.owned;
    })
    .map(function (x) {
      let step;
      if (!x.heroAt) step = "later-th";
      else if (!x.heroOwned) step = "hero";
      else if (x.get === "blacksmith" || x.get === "hero-default")
        step =
          bsNow >= x.bsNeed ? "level1" : x.bsOk ? "blacksmith" : "later-th";
      else step = "buy";
      return Object.assign({ step: step }, x);
    })
    .sort(function (a, b) {
      return (
        Math.min(at(eq.unlock, a.id), 5000 + a.rank) -
          Math.min(at(eq.unlock, b.id), 5000 + b.rank) || byRank(a, b)
      );
    });
  // Loadout per hero you own: the first recommended pair you fully own, else your two best-ranked pieces.
  const loadout = {};
  Object.keys(heroRow).forEach(function (slug) {
    if (!heroRow[slug].have) return;
    const mine = owned.filter(function (x) {
      return x.hero === slug;
    });
    const pairs = ((eq.pairs || {})[HERO_ABBR[slug]] || []).filter(
      function (p) {
        return p.every(function (id) {
          return mine.some(function (x) {
            return x.id === id;
          });
        });
      },
    );
    const pick = pairs.length
      ? pairs[0].map(function (id) {
          return mine.find(function (x) {
            return x.id === id;
          });
        })
      : mine.slice(0, 2);
    loadout[slug] = {
      hero: heroRow[slug].name,
      pick: pick,
      recommended: !!pairs.length,
      best: ((eq.pairs || {})[HERO_ABBR[slug]] || [])[0] || null,
    };
  });
  return {
    th: th,
    bs: bsNow,
    bsMax: g.bs,
    items: items,
    ranked: ranked,
    owned: owned,
    upgrade: upgrade,
    unlock: unlock,
    loadout: loadout,
  };
}
