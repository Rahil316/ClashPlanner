// ---------- Magic items in effect ----------
// What each item does to the timeline. Game values change now and then, so boosts can be edited per use in the app.
//   Potions: the lane works x times faster for `mins` minutes (every upgrade running in it).
//   Books and hammers: one upgrade is finished at once (a hammer on an idle copy, a book on a running upgrade).
//   Builder's Apprentice / Lab Assistant: once a day they work 1 hour on the upgrade they're assigned to at
//   (level + 1)x speed, so `level` hours off per day.
const HELPERS = {
  apprentice: { id: "93000000", lane: "builder" },
  assistant: { id: "93000001", lane: "lab" },
};
const MAGIC = {
  builderPotion: {
    n: "Builder Potion",
    kind: "boost",
    lanes: ["builder"],
    x: 10,
    mins: 60,
  },
  researchPotion: {
    n: "Research Potion",
    kind: "boost",
    lanes: ["lab"],
    x: 24,
    mins: 60,
  },
  petPotion: {
    n: "Pet Potion",
    kind: "boost",
    lanes: ["pet"],
    x: 24,
    mins: 60,
  },
  clockPotion: {
    n: "Clock Tower Potion",
    kind: "boost",
    lanes: ["bb", "bblab"],
    x: 10,
    mins: 30,
  },
  otherBoost: {
    n: "Other boost",
    kind: "boost",
    lanes: ["builder"],
    x: 2,
    mins: 60,
    pickLane: true,
  },
  bookBuilding: { n: "Book of Building", kind: "finish", book: "building" },
  bookFighting: { n: "Book of Fighting", kind: "finish", book: "fighting" },
  bookSpells: { n: "Book of Spells", kind: "finish", book: "spells" },
  bookHeroes: { n: "Book of Heroes", kind: "finish", book: "heroes" },
  bookEverything: {
    n: "Book of Everything",
    kind: "finish",
    book: "everything",
  },
  hammerBuilding: {
    n: "Hammer of Building",
    kind: "finish",
    book: "building",
    idle: true,
  },
  hammerFighting: {
    n: "Hammer of Fighting",
    kind: "finish",
    book: "fighting",
    idle: true,
  },
  hammerSpells: {
    n: "Hammer of Spells",
    kind: "finish",
    book: "spells",
    idle: true,
  },
  hammerHeroes: {
    n: "Hammer of Heroes",
    kind: "finish",
    book: "heroes",
    idle: true,
  },
  apprentice: {
    n: "Builder's Apprentice",
    kind: "helper",
    helper: "apprentice",
    lanes: ["builder"],
  },
  assistant: {
    n: "Lab Assistant",
    kind: "helper",
    helper: "assistant",
    lanes: ["lab"],
  },
};
const LAB_SECS = { units: 1, spells: 1, siege_machines: 1 };
// What a boost item does: the user's edited values (Tools → Magic items, opts.boosts), else the catalogue's.
// "Other boost" has no known value, so its speed and minutes come from the log entry.
function boostOf(item, m, boosts) {
  const def = MAGIC[item];
  const o = (boosts && boosts[item]) || {};
  return {
    x: +o.x || +m.x || def.x,
    mins: +o.mins || +m.mins || def.mins,
  };
}
// Turns the village's log of used items, plus helpers assigned in the export, into schedule() effects.
// Only uses at or after the export count: anything earlier is already in the export's timers.
// A logged helper replaces that helper's assignment from the export (you moved it after the export).
// Upgrade keys: 'r:id|level|timer' for an upgrade running in the export, 'p:id|toLevel' for one that isn't.
function magicEffects(state, log, opts) {
  opts = opts || {};
  const H = 3600000,
    D = 86400000,
    days = opts.helperDays || 60;
  const out = { windows: [], finish: [], used: [], auto: [] };
  const daily = function (key, lane, first, lvl, src) {
    for (let k = 0; k < days; k++)
      out.windows.push({
        lane: lane,
        key: key,
        from: first + k * D,
        to: first + k * D + H,
        x: lvl + 1,
        src: src,
      });
  };
  const moved = {};
  (log || []).forEach(function (m) {
    const def = MAGIC[m.item];
    if (!def) return;
    const on = m.at >= state.ts;
    out.used.push({ m: m, def: def, on: on });
    if (!on) return;
    if (def.kind === "boost") {
      const b = boostOf(m.item, m, def.pickLane ? null : opts.boosts),
        x = b.x,
        mins = b.mins;
      (def.pickLane && m.lane ? [m.lane] : def.lanes).forEach(function (lane) {
        out.windows.push({
          lane: lane,
          from: m.at,
          to: m.at + mins * 60000,
          x: x,
          src: def.n,
        });
      });
    } else if (def.kind === "finish" && m.target)
      out.finish.push({ key: m.target, at: m.at, src: def.n });
    else if (def.kind === "helper" && m.target) {
      moved[def.helper] = 1;
      daily(m.target, def.lanes[0], m.at, +m.lvl || 1, def.n);
    }
  });
  if (opts.autoHelpers !== false)
    Object.keys(HELPERS).forEach(function (h) {
      if (moved[h]) return;
      const hi = state.items[HELPERS[h].id];
      const he = hi && hi.entries[0];
      if (!he || !he.lvl) return;
      const first = state.ts + (he.cool || 0) * 1000;
      Object.keys(state.items).forEach(function (id) {
        const it = state.items[id];
        if (!!LAB_SECS[it.sec] !== (h === "assistant") || it.v !== "h") return;
        it.entries.forEach(function (x) {
          if (!x.helper || !x.timer) return;
          const key = "r:" + id + "|" + x.lvl + "|" + x.timer;
          out.auto.push({
            helper: h,
            n: MAGIC[h].n,
            lvl: he.lvl,
            id: id,
            from: x.lvl,
            key: key,
            first: first,
          });
          daily(key, HELPERS[h].lane, first, he.lvl, MAGIC[h].n);
        });
      });
    });
  return out;
}
