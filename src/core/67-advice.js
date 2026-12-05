// ---------- Magic item advice ----------
// When a potion does the most, and which upgrade a book or hammer should finish. Plan → Magic items → Recommended use.

// Potions: a good moment has every slot of the potion's workers busy and no upgrade finishing during the boost, so
// nothing needs starting while it runs. Among those, moments where heroes (out of attacks while upgrading) and key
// defenses are upgrading win; ties go to the earliest.
const POTION_WEIGHT = { hero: 3, guardian: 2 };
const KEY_WEIGHT = 2;
const POTION_DAYS = 7;
// sch: schedule(); lanes: the potion's lanes the village has; boost: {x, mins}; now: ms;
// opts.key: {name: 1} for key defenses. Returns null when the lanes have no slots.
function potionPlan(sch, lanes, boost, now, opts) {
  opts = opts || {};
  const key = opts.key || {};
  const slots = lanes.reduce(function (s, l) {
    return s + ((sch.slots || {})[l] || 0);
  }, 0);
  if (!slots) return null;
  const work = boost.x * boost.mins * 60000; // schedule time the boost gets through
  const save = (boost.x - 1) * boost.mins * 60; // seconds saved on one upgrade that runs through it
  const weight = function (t) {
    return (
      POTION_WEIGHT[t.cat] ||
      (t.cat === "defense" && key[t.name] ? KEY_WEIGHT : 1)
    );
  };
  const mine = sch.tasks.filter(function (t) {
    return lanes.indexOf(t.lane) >= 0;
  });
  const until = now + (opts.days || POTION_DAYS) * 86400000;
  const times = [now];
  mine.forEach(function (t) {
    if (t.start > now && t.start <= until) times.push(t.start);
  });
  const seen = {};
  const moments = times
    .filter(function (T) {
      return seen[T] ? false : (seen[T] = true);
    })
    .map(function (T) {
      const on = mine.filter(function (t) {
        return t.start <= T && t.end > T;
      });
      const ends = on.filter(function (t) {
        return t.end - T < work;
      });
      const long = on.filter(function (t) {
        return t.end - T >= work;
      });
      return {
        at: T,
        on: long,
        ends: ends,
        idle: Math.max(0, slots - on.length),
        ideal: !ends.length && on.length >= slots,
        score: long.reduce(function (s, t) {
          return s + weight(t);
        }, 0),
        secs:
          long.length * save +
          ends.reduce(function (s, t) {
            return s + ((t.end - T) / 1000) * (1 - 1 / boost.x);
          }, 0),
        // planned upgrades the schedule has started by now but the export doesn't show running
        start: on.filter(function (t) {
          return !t.running;
        }),
      };
    });
  const pick = function (list, by) {
    return list.reduce(function (b, m) {
      return !b || m[by] > b[by] ? m : b;
    }, null);
  };
  const ideal = moments.filter(function (m) {
    return m.ideal;
  });
  const calm = moments.filter(function (m) {
    return !m.ends.length && m.on.length;
  });
  return {
    best: ideal.length ? pick(ideal, "score") : pick(calm, "secs"),
    now: moments[0],
    slots: slots,
    save: save,
    work: work,
    weight: weight,
  };
}

// Books and hammers that fit several kinds of upgrade even them out: the kind that finishes last at this hall gets it,
// even when another kind would save a little more.
const BOOK_GROUPS = {
  fighting: [
    ["research", ["troop", "siege"]],
    ["guardians", ["guardian"]],
  ],
  heroes: [
    ["heroes", ["hero"]],
    ["pets", ["pet"]],
  ],
  everything: [
    ["buildings", BUILDING_CATS],
    ["heroes", ["hero"]],
    ["guardians", ["guardian"]],
    ["research", ["troop", "spell", "siege"]],
    ["pets", ["pet"]],
  ],
};
const HOME_LANES = { builder: 1, lab: 1, pet: 1 };
// A running upgrade (use now) beats a longer one still to start only if it saves at least this share of it.
const RUN_SHARE = 0.5;
// Books only consider upgrades that start within this many days.
const BOOK_DAYS = 30;
// kind: BOOKS key. opts.hammer: idle copies' next level only (a hammer can't finish a running upgrade, and it is
// used straight away, so no time limit).
// Returns { pick, run (best running one, if any), group, end, groups: [{key, end}] } or null.
function bookPick(kind, sum, sch, settings, now, opts) {
  opts = opts || {};
  const b = BOOKS[kind];
  if (!b) return null;
  let cands;
  if (opts.hammer)
    cands = bookOptions(kind, sum, settings, { all: true }).filter(
      function (o) {
        return !o.running && !o.later;
      },
    );
  // Books: upgrades running now (time left from now, not the export's timer) and ones the plan starts within
  // BOOK_DAYS, so a book isn't held for a level that's months away.
  else {
    const until = now + BOOK_DAYS * 86400000;
    cands = [];
    sch.tasks.forEach(function (t) {
      if (!HOME_LANES[t.lane] || b.cats.indexOf(t.cat) < 0) return;
      if (t.running ? t.end <= now : t.start > until) return;
      cands.push({
        id: t.id,
        name: t.name,
        cat: t.cat,
        from: t.from,
        to: t.to,
        secs: t.running ? Math.round((t.end - now) / 1000) : t.secs,
        running: !!t.running,
        later: !t.running && t.start > now,
        at: t.running ? undefined : t.start,
      });
    });
  }
  const groups = (BOOK_GROUPS[kind] || [[kind, b.cats]])
    .map(function (g) {
      const cats = g[1];
      return {
        key: g[0],
        end: sch.tasks.reduce(function (m, t) {
          return !t.hall && HOME_LANES[t.lane] && cats.indexOf(t.cat) >= 0
            ? Math.max(m, t.end)
            : m;
        }, 0),
        list: cands.filter(function (o) {
          return cats.indexOf(o.cat) >= 0;
        }),
      };
    })
    .filter(function (g) {
      return g.list.length;
    })
    .sort(function (a, c) {
      return c.end - a.end;
    });
  if (!groups.length) return null;
  const g = groups[0];
  const top = function (list) {
    return list.reduce(function (m, o) {
      return !m || o.secs > m.secs ? o : m;
    }, null);
  };
  const best = top(g.list);
  const run = top(
    g.list.filter(function (o) {
      return o.running;
    }),
  );
  const pick = run && run.secs >= best.secs * RUN_SHARE ? run : best;
  return {
    pick: pick,
    run: run,
    group: g.key,
    end: g.end,
    groups: groups.map(function (x) {
      return { key: x.key, end: x.end };
    }),
  };
}
