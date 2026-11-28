// ---------- Data health ----------
function dbGaps(db) {
  const out = [];
  db.all().forEach(function (e) {
    if (e.c === "crafted") return;
    const id = String(e.id);
    if (!e.L || !e.L.length) {
      out.push({
        id: id,
        name: e.n,
        sev: "error",
        kind: "no-levels",
        msg: "No levels in the database",
      });
      return;
    }
    const nullCost = [],
      nullTime = [],
      gaps = [];
    e.L.forEach(function (r, i) {
      if (r[1] === null || r[1] === undefined) nullCost.push(r[0]);
      if ((r[3] === null || r[3] === undefined) && r[0] > 1)
        nullTime.push(r[0]);
      if (i > 0 && r[0] !== e.L[i - 1][0] + 1)
        gaps.push(
          e.L[i - 1][0] +
            1 +
            (r[0] - e.L[i - 1][0] > 2 ? "–" + (r[0] - 1) : ""),
        );
    });
    if (e.L[0][0] > 1 && e.c !== "townhall")
      gaps.unshift("1" + (e.L[0][0] > 2 ? "–" + (e.L[0][0] - 1) : ""));
    if (nullCost.length)
      out.push({
        id: id,
        name: e.n,
        sev: "warn",
        kind: "cost",
        msg: "Missing cost for level " + nullCost.join(", "),
      });
    if (nullTime.length)
      out.push({
        id: id,
        name: e.n,
        sev: "warn",
        kind: "time",
        msg: "Missing time for level " + nullTime.join(", "),
      });
    if (gaps.length)
      out.push({
        id: id,
        name: e.n,
        sev: "warn",
        kind: "gap",
        msg: "Levels missing: " + gaps.join(", "),
      });
    if (e.unv)
      out.push({
        id: id,
        name: e.n,
        sev: "info",
        kind: "unverified",
        msg: "Added from release notes; not checked against game data",
      });
    if (
      e.v === "h" &&
      [
        "defense",
        "trap",
        "army",
        "resource",
        "hero",
        "troop",
        "spell",
        "siege",
        "pet",
      ].indexOf(e.c) >= 0
    ) {
      const top = e.L.reduce(function (m, r) {
        return Math.max(m, (r[4] || {}).t || 0, e.c === "hero" ? 0 : 0);
      }, 0);
      if (e.c !== "hero" && e.c !== "pet" && top && top < 19 && top >= 16)
        out.push({
          id: id,
          name: e.n,
          sev: "info",
          kind: "th19",
          msg: "No TH19 levels yet (highest needs TH" + top + ")",
        });
    }
    if (
      e.cnt &&
      e.v === "h" &&
      e.cnt["19"] === undefined &&
      e.cnt["18"] !== undefined
    )
      out.push({
        id: id,
        name: e.n,
        sev: "info",
        kind: "count",
        msg: "No building count for TH19",
      });
  });
  const order = { error: 0, warn: 1, info: 2 };
  return out.sort(function (a, b) {
    return order[a.sev] - order[b.sev] || a.name.localeCompare(b.name);
  });
}
function villageWarnings(state, sum, db, sch, manual, now) {
  now = now || Date.now();
  const out = [];
  state.unknown.forEach(function (u) {
    out.push({
      id: u.id,
      name: "#" + u.id,
      sev: "error",
      kind: "missing-key",
      msg:
        'Unknown ID in "' +
        u.sec +
        '" (level ' +
        (u.lvl || "?") +
        "). Name it so it counts.",
    });
  });
  const age = (now - state.ts) / 86400000;
  if (age > 3)
    out.push({
      id: "",
      name: "Export",
      sev: "warn",
      kind: "stale",
      msg:
        "Latest export is " +
        Math.floor(age) +
        " days old; levels and timers may be out of date.",
    });
  sum.rows.forEach(function (r) {
    if (!r.e) return;
    r.entries.forEach(function (x) {
      if (x.lvl > 0 && !lvRow(r.e, x.lvl) && r.e.L.length)
        out.push({
          id: r.id,
          name: r.name,
          sev: "error",
          kind: "level-missing",
          msg: "Level " + x.lvl + " from the export is not in the database",
        });
      if (r.cap && x.lvl > r.cap)
        out.push({
          id: r.id,
          name: r.name,
          sev: "warn",
          kind: "over-cap",
          msg:
            "Level " +
            x.lvl +
            " is above the TH" +
            state.th +
            " max (" +
            r.cap +
            ") the database expects",
        });
      if (x.timer && state.ts + x.timer * 1000 < now)
        out.push({
          id: r.id,
          name: r.name,
          sev: "info",
          kind: "finished",
          msg:
            "Upgrade to " +
            (x.lvl + 1) +
            " has finished since the export (" +
            new Date(state.ts + x.timer * 1000).toLocaleString() +
            ")",
        });
    });
    if (r.unknownCost && r.behind)
      out.push({
        id: r.id,
        name: r.name,
        sev: "warn",
        kind: "gap",
        msg: "Some levels you still need have no cost or time, so plan dates are guessed",
      });
    if (r.missing && !r.locked)
      out.push({
        id: r.id,
        name: r.name,
        sev: "info",
        kind: "not-built",
        msg:
          "Available at TH" +
          state.th +
          " but not built (" +
          (r.countAfterMerges !== undefined ? r.countAfterMerges : r.countCap) +
          " allowed)",
      });
    if (
      r.countCap &&
      r.have > (r.countCap || 0) &&
      r.countAfterMerges === undefined
    )
      out.push({
        id: r.id,
        name: r.name,
        sev: "warn",
        kind: "count",
        msg:
          "You have " +
          r.have +
          " but the database allows " +
          r.countCap +
          " at TH" +
          state.th,
      });
  });
  Object.keys(manual || {}).forEach(function (id) {
    const e = db.ent(id);
    out.push({
      id: id,
      name: e ? e.n : "#" + id,
      sev: "info",
      kind: "manual",
      msg: "Level set by hand (L" + manual[id].lvl + "), export value ignored",
    });
  });
  if (sch) {
    const g = sch.tasks.filter(function (t) {
      return t.unknown && !t.running;
    });
    if (g.length)
      out.push({
        id: "",
        name: "Plan",
        sev: "warn",
        kind: "guessed",
        msg:
          g.length +
          " planned upgrades use a guessed time (" +
          Array.from(
            new Set(
              g.map(function (t) {
                return t.name;
              }),
            ),
          )
            .slice(0, 4)
            .join(", ") +
          ")",
      });
  }
  const order = { error: 0, warn: 1, info: 2 };
  return out.sort(function (a, b) {
    return order[a.sev] - order[b.sev] || a.name.localeCompare(b.name);
  });
}
function keyMap(db, state, ov) {
  const inV = state ? state.items : {};
  return db
    .all()
    .filter(function (e) {
      return e.c !== "crafted";
    })
    .map(function (e) {
      const id = String(e.id);
      const raw = id.split(":")[0];
      let src = "built-in";
      if (ov && ov.ents && ov.ents[id]) src = "added";
      else if (ov && ov.names && ov.names[id]) src = "named by you";
      else if (e.unv) src = "release notes";
      const it = inV[id];
      return {
        key: raw,
        id: id,
        name: e.n,
        cat: e.c,
        v: e.v,
        levels: e.L.length,
        top: e.L.length ? e.L[e.L.length - 1][0] : 0,
        src: src,
        edited: !!e.hasOv,
        have: it
          ? it.entries.map(function (x) {
              return x.lvl;
            })
          : null,
        sec: it ? it.sec : null,
      };
    })
    .concat(
      state
        ? state.unknown
            .filter(function (u) {
              return !db.ent(u.id);
            })
            .map(function (u) {
              return {
                key: u.id,
                id: u.id,
                name: "(unknown)",
                cat: "unknown",
                v: u.v,
                levels: 0,
                top: 0,
                src: "missing",
                edited: false,
                have: [u.lvl],
                sec: u.sec,
              };
            })
        : [],
    )
    .sort(function (a, b) {
      return +a.key - +b.key || a.v.localeCompare(b.v);
    });
}
