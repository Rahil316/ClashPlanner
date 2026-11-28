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
function defaultPriorities(sum, opts) {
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
    .sort(function (a, b) {
      return heroChain(b) - heroChain(a);
    });
  const bld = hv
    .filter(function (r) {
      return (
        ["defense", "trap", "army", "resource", "other", "guardian"].indexOf(
          r.cat,
        ) >= 0 && r.id !== ID.WALL
      );
    })
    .sort(byName(DEFAULT_BUILD_ORDER));
  const lab = hv
    .filter(function (r) {
      return ["troop", "spell", "siege"].indexOf(r.cat) >= 0;
    })
    .sort(function (a, b) {
      return b.behind - a.behind;
    });
  const pet = hv
    .filter(function (r) {
      return r.cat === "pet";
    })
    .sort(function (a, b) {
      return b.behind - a.behind;
    });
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
