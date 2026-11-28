// ---------- Priorities ----------
const DEFAULT_BUILD_ORDER = [
  "Laboratory",
  "Hero Hall",
  "Clan Castle",
  "Army Camp",
  "Pet House",
  "Blacksmith",
  "Spell Factory",
  "Dark Spell Factory",
  "Workshop",
  "Barracks",
  "Dark Barracks",
  "Giga Bomb",
  "Firespitter",
  "Multi-Gear Tower",
  "Multi-Archer Tower",
  "Ricochet Cannon",
  "Inferno Tower",
  "Eagle Artillery",
  "Scattershot",
  "Monolith",
  "Spell Tower",
  "Hidden Tesla",
  "Wizard Tower",
  "X-Bow",
  "Air Defense",
  "Bomb Tower",
  "Mortar",
  "Air Sweeper",
  "Archer Tower",
  "Cannon",
  "Builder's Hut",
  "Seeking Air Mine",
  "Tornado Trap",
  "Skeleton Trap",
  "Air Bomb",
  "Giant Bomb",
  "Bomb",
  "Spring Trap",
  "Squad Barracks",
  "Dark Elixir Storage",
  "Gold Storage",
  "Elixir Storage",
  "Dark Elixir Drill",
  "Gold Mine",
  "Elixir Collector",
];
// Researched upgrade order (data/priorities.json) for one Town Hall: each section's list for that TH, else the
// nearest TH below that has one. { builder, heroes, lab, pet } of names; empty lists when there is no data.
function prioFor(order, th) {
  const out = { builder: [], heroes: [], lab: [], pet: [] };
  if (!order) return out;
  Object.keys(out).forEach(function (sec) {
    const lists = order[sec] || {};
    const k = Object.keys(lists)
      .map(Number)
      .filter(function (x) {
        return x <= th;
      })
      .sort(function (a, b) {
        return b - a;
      })[0];
    if (k !== undefined) out[sec] = lists[k] || [];
  });
  return out;
}
// Default queues. With opts.order (data/priorities.json) and opts.th, the researched order for that Town Hall comes
// first; anything it doesn't name follows in the app's own order.
function defaultPriorities(sum, opts) {
  const po = prioFor(opts && opts.order, (opts && opts.th) || 0);
  // Position in the researched list first, then the fallback comparison.
  const researched = function (list, then) {
    return function (a, b) {
      const ia = list.indexOf(a.name),
        ib = list.indexOf(b.name);
      return (ia < 0 ? 9999 : ia) - (ib < 0 ? 9999 : ib) || then(a, b);
    };
  };
  const hv = sum.rows.filter(function (r) {
    return r.v === "h" && r.cap && (r.behind > 0 || r.missing);
  });
  const byName = function (list) {
    return function (a, b) {
      const ia = list.indexOf(a.name),
        ib = list.indexOf(b.name);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || b.behind - a.behind;
    };
  };
  const heroes = hv
    .filter(function (r) {
      return r.cat === "hero";
    })
    .sort(
      researched(po.heroes, function (a, b) {
        return heroChain(b) - heroChain(a);
      }),
    );
  const bld = hv
    .filter(function (r) {
      return (
        ["defense", "trap", "army", "resource", "other", "guardian"].indexOf(
          r.cat,
        ) >= 0 && r.id !== ID.WALL
      );
    })
    .sort(researched(po.builder, byName(DEFAULT_BUILD_ORDER)));
  const lab = hv
    .filter(function (r) {
      return ["troop", "spell", "siege"].indexOf(r.cat) >= 0;
    })
    .sort(
      researched(po.lab, function (a, b) {
        return b.behind - a.behind;
      }),
    );
  const pet = hv
    .filter(function (r) {
      return r.cat === "pet";
    })
    .sort(
      researched(po.pet, function (a, b) {
        return b.behind - a.behind;
      }),
    );
  const bb = sum.rows
    .filter(function (r) {
      return (
        r.v === "b" &&
        r.cap &&
        r.behind > 0 &&
        r.e &&
        r.e.c !== "wall" &&
        r.e.c !== "troop"
      );
    })
    .sort(function (a, b) {
      return b.behind - a.behind;
    });
  const bbl = sum.rows
    .filter(function (r) {
      return r.v === "b" && r.cap && r.behind > 0 && r.e && r.e.c === "troop";
    })
    .sort(function (a, b) {
      return b.behind - a.behind;
    });
  const eqOrder = opts && opts.eqOrder;
  const eqAt = function (r) {
    const i = eqOrder.indexOf(r.id);
    return i < 0 ? 9999 : i;
  };
  const eq = sum.rows
    .filter(function (r) {
      return r.cat === "equipment" && r.behind > 0 && r.have;
    })
    .sort(
      eqOrder
        ? function (a, b) {
            return eqAt(a) - eqAt(b);
          }
        : function (a, b) {
            return (
              (b.entries[0] ? b.entries[0].lvl : 0) -
              (a.entries[0] ? a.entries[0].lvl : 0)
            );
          },
    )
    .slice(0, 8);
  const m = function (r) {
    return { id: r.id, target: r.cap };
  };
  const known = function (r) {
    return !r.unv;
  };
  return {
    builder: heroes.filter(known).map(m).concat(bld.filter(known).map(m)),
    lab: lab.filter(known).map(m),
    pet: pet.map(m),
    bb: bb.map(m),
    bblab: bbl.map(m),
    ore: eq.map(m),
  };
  function heroChain(r) {
    return r.secs;
  }
}
