// ---------- Book finder ----------
const BOOKS = {
  building: {
    label: "Book of Building",
    cats: ["defense", "trap", "army", "resource", "other", "townhall"],
  },
  fighting: { label: "Book of Fighting", cats: ["troop"] },
  spells: { label: "Book of Spells", cats: ["spell"] },
  heroes: { label: "Book of Heroes", cats: ["hero", "pet"] },
  everything: {
    label: "Book of Everything",
    cats: [
      "defense",
      "trap",
      "army",
      "resource",
      "other",
      "townhall",
      "troop",
      "spell",
      "siege",
      "hero",
      "pet",
    ],
  },
};
function bookOptions(kind, sum, settings) {
  const b = BOOKS[kind];
  if (!b) return [];
  const out = [];
  const mult = function (cat) {
    return cat === "troop" || cat === "spell" || cat === "siege"
      ? settings.labMult || 1
      : cat === "pet"
        ? settings.petMult || 1
        : settings.builderMult || 1;
  };
  sum.rows.forEach(function (r) {
    if (r.v !== "h" || b.cats.indexOf(r.cat) < 0 || !r.e) return;
    r.entries.forEach(function (x) {
      if (x.timer)
        out.push({
          name: r.name,
          from: x.lvl,
          to: x.lvl + 1,
          secs: x.timer,
          running: true,
        });
    });
    // next fresh upgrade (lowest-level non-running instance)
    const idle = r.entries
      .filter(function (x) {
        return !x.timer && x.lvl < r.cap;
      })
      .sort(function (a, c) {
        return a.lvl - c.lvl;
      })[0];
    if (idle) {
      const row = lvRow(r.e, idle.lvl + 1);
      if (row && row[3])
        out.push({
          name: r.name,
          from: idle.lvl,
          to: idle.lvl + 1,
          secs: Math.round(row[3] * mult(r.cat)),
          running: false,
        });
    }
    // longest step left up to cap
    let best = null;
    r.entries.forEach(function (x) {
      for (let L = x.lvl + 1 + (x.timer ? 1 : 0); L <= r.cap; L++) {
        const row = lvRow(r.e, L);
        if (row && row[3] && (!best || row[3] > best.secs))
          best = {
            name: r.name,
            from: L - 1,
            to: L,
            secs: Math.round(row[3] * mult(r.cat)),
            later: true,
          };
      }
    });
    if (best && (!idle || best.to !== idle.lvl + 1)) out.push(best);
  });
  return out
    .sort(function (a, c) {
      return c.secs - a.secs;
    })
    .slice(0, 12);
}
