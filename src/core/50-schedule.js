// ---------- Scheduler ----------
function schedule(state, db, prio, settings, sum) {
  settings = settings || {};
  sum = sum || summarize(state, db, settings.manual);
  const rowsById = {};
  sum.rows.forEach(function (r) {
    rowsById[r.id] = r;
  });
  const t0 = settings.start || state.ts || Date.now();
  const bMult = settings.builderMult || 1,
    lMult = settings.labMult || 1,
    pMult = settings.petMult || 1;
  const costMult = settings.costMult || 1;
  const maxHeroes = settings.maxHeroes === undefined ? 99 : settings.maxHeroes;
  const horizon = (settings.horizonDays || 1500) * DAY;
  const tasks = [];
  const startCostWindow = settings.discountUntil || 0;
  // Magic items in effect (see magicEffects): speed-up windows per lane or per upgrade, and upgrades finished at once.
  const fx = settings.effects || { windows: [], finish: [] };
  const toSec = function (ms) {
    return (ms - t0) / 1000;
  };
  const WIN = fx.windows
    .map(function (w) {
      return {
        lane: w.lane,
        key: w.key,
        from: toSec(w.from),
        to: toSec(w.to),
        x: w.x,
        src: w.src,
      };
    })
    .filter(function (w) {
      return w.to > 0 && w.x > 1;
    })
    .sort(function (a, b) {
      return a.from - b.from;
    });
  const keyed = {};
  WIN.forEach(function (w) {
    if (w.key) keyed[w.key] = 1;
  });
  const finishBy = {};
  fx.finish.forEach(function (f) {
    finishBy[f.key] = { at: Math.max(0, toSec(f.at)), src: f.src };
  });
  const applied = {};
  // When `work` seconds of normal-speed time started at `s` end, given the speed-up windows for this lane (and this
  // upgrade's own helper windows). Overlapping windows don't stack: the later one only counts after the earlier ends.
  function finishAt(lane, key, s, work) {
    let t = s,
      left = work;
    const src = [];
    for (let i = 0; i < WIN.length && left > 0; i++) {
      const w = WIN[i];
      if (w.lane !== lane || (w.key && w.key !== key) || w.to <= t) continue;
      if (w.from > t) {
        if (w.from - t >= left) break;
        left -= w.from - t;
        t = w.from;
      }
      const can = (w.to - t) * w.x;
      if (src.indexOf(w.src) < 0) src.push(w.src);
      if (w.key) applied[w.key] = 1;
      if (can >= left) return { end: t + left / w.x, src: src };
      left -= can;
      t = w.to;
    }
    return { end: t + left, src: src };
  }
  const runEnd = new Map();
  function runOf(r, x) {
    if (runEnd.has(x)) return runEnd.get(x);
    const key = "r:" + r.id + "|" + x.lvl + "|" + x.timer;
    let res = finishAt(laneFor(r), key, 0, x.timer);
    const f = finishBy[key];
    if (f && f.at < res.end) {
      res = { end: f.at, src: res.src.concat([f.src]) };
      applied[key] = 1;
    }
    runEnd.set(x, res);
    return res;
  }

  function laneFor(r) {
    if (r.v === "b") return r.cat === "troop" ? "bblab" : "bb";
    return LANE_OF_CAT[r.cat] || null;
  }
  // instances
  const inst = {}; // id -> [{lvl, ready}]
  function instances(id) {
    if (inst[id]) return inst[id];
    const r = rowsById[id];
    const arr = [];
    if (!r) return (inst[id] = arr);
    r.entries.forEach(function (x) {
      for (let k = 0; k < x.cnt; k++) {
        if (x.timer && k === 0)
          arr.push({ lvl: x.lvl + 1, ready: runOf(r, x).end, runFrom: x.lvl });
        else arr.push({ lvl: x.lvl, ready: 0 });
      }
    });
    // missing buildings (count cap > have): treat as level 0 to build
    if (r.countCap && r.countAfterMerges !== 0 && r.cat !== "hero") {
      const target =
        r.countAfterMerges !== undefined ? r.countAfterMerges : r.countCap;
      for (let k = r.have; k < target; k++) arr.push({ lvl: 0, ready: 0 });
    }
    inst[id] = arr;
    return arr;
  }
  // lanes
  const nB = settings.builders || countBuilders(state);
  const lanes = {
    builder: [],
    lab: [{ free: 0 }],
    pet: [{ free: 0 }],
    bb: [],
    bblab: [{ free: 0 }],
  };
  for (let i = 0; i < nB; i++) lanes.builder.push({ free: 0 });
  for (let i = 0; i < (settings.bbBuilders || 2); i++)
    lanes.bb.push({ free: 0 });
  // running upgrades occupy lanes
  sum.rows.forEach(function (r) {
    const ln = laneFor(r);
    if (!ln) return;
    r.entries.forEach(function (x) {
      if (!x.timer) return;
      const L = lanes[ln];
      const slot = L.reduce(function (a, b) {
        return a.free <= b.free ? a : b;
      });
      const re = runOf(r, x);
      slot.free = Math.max(slot.free, re.end);
      tasks.push({
        id: r.id,
        name: r.name,
        cat: r.cat,
        lane: ln,
        from: x.lvl,
        to: x.lvl + 1,
        start: t0,
        end: t0 + Math.round(re.end * 1000),
        running: true,
        secs: Math.round(re.end),
        timer: x.timer,
        fx: re.src.length ? re.src : undefined,
      });
      slot.last = tasks[tasks.length - 1];
    });
  });
  // Crafting Station module upgrades hold a builder too (crafted defenses have no rows in the summary).
  (state.craftRun || []).forEach(function (c) {
    if (!c.timer || !lanes.builder.length) return;
    const de = c.def ? db.ent(String(c.def)) : null;
    const me =
      de && de.mods && c.mod
        ? de.mods.find(function (m) {
            return m.id === c.mod;
          })
        : null;
    const id = de ? String(c.def) : ID.CS;
    const key =
      "r:" + id + (c.mod ? "." + c.mod : "") + "|" + c.lvl + "|" + c.timer;
    const re = finishAt("builder", key, 0, c.timer);
    const slot = lanes.builder.reduce(function (a, b) {
      return a.free <= b.free ? a : b;
    });
    slot.free = Math.max(slot.free, re.end);
    const row = me ? lvRow(me, c.lvl + 1) : null;
    tasks.push({
      id: id,
      name: de ? de.n + (me ? " " + me.n : "") : "Crafting Station",
      cat: "crafted",
      lane: "builder",
      from: c.lvl,
      to: c.lvl + 1,
      start: t0,
      end: t0 + Math.round(re.end * 1000),
      running: true,
      secs: Math.round(re.end),
      timer: c.timer,
      total: row && row[3] ? row[3] : undefined,
      fx: re.src.length ? re.src : undefined,
    });
    slot.last = tasks[tasks.length - 1];
  });
  const heroBusy = {}; // hero id -> until (sec)
  sum.rows.forEach(function (r) {
    if (r.cat === "hero")
      r.entries.forEach(function (x) {
        if (x.timer) heroBusy[r.id] = runOf(r, x).end;
      });
  });
  // A book or hammer on something not running at the export (a hammer on an idle copy, or a book on an upgrade
  // started after the export) means that copy is simply one level higher; no builder or lab time is used.
  Object.keys(finishBy).forEach(function (key) {
    if (key.indexOf("p:") !== 0) return;
    const parts = key.slice(2).split("|");
    const to = +parts[1];
    const ins = instances(parts[0]).find(function (i) {
      return i.runFrom === undefined && i.lvl === to - 1;
    });
    if (ins) {
      ins.lvl = to;
      applied[key] = 1;
    }
  });

  // The job a new task takes over from: the last one on the same slot, if it ended when this one starts. So two
  // copies finishing a minute apart each name their own follow-up (nextAfter).
  function onSlot(slot, t) {
    const prev = slot.last;
    if (prev && Math.abs(prev.end - t.start) < 60000) prev.then = t;
    slot.last = t;
  }
  function plan(laneName, list) {
    const L = lanes[laneName];
    if (!L || !L.length || !list) return;
    const entries = list.filter(function (p) {
      return rowsById[p.id] && laneFor(rowsById[p.id]) === laneName;
    });
    const isHero = function (id) {
      return rowsById[id] && rowsById[id].cat === "hero";
    };
    const mult0 =
      laneName === "lab" || laneName === "bblab"
        ? lMult
        : laneName === "pet"
          ? pMult
          : bMult;
    const workOf = function (e, lvl) {
      const row = lvRow(e, lvl);
      const rawT =
        row && row[3] !== null && row[3] !== undefined
          ? row[3]
          : (settings.unknownDays || 7) * DAY;
      return Math.max(60, Math.round(rawT * mult0));
    };
    // The next Town Hall (Builder Hall on the Builder Base) as the last builder job: started once the other builders
    // can finish what's left in about the time it takes, so it ends roughly with the last job of this hall.
    const hall =
      settings.nextHall !== false &&
      (laneName === "builder" || laneName === "bb")
        ? nextHallJob(laneName)
        : null;
    let remWork = 0;
    const heroLeft = {};
    if (hall)
      entries.forEach(function (p) {
        const r = rowsById[p.id];
        const target = Math.min(p.target || r.cap, r.cap);
        (isHero(p.id) ? instances(p.id).slice(0, 1) : instances(p.id)).forEach(
          function (ins) {
            for (let l = ins.lvl + 1; l <= target; l++) {
              const w = workOf(r.e, l);
              remWork += w;
              if (isHero(p.id)) heroLeft[p.id] = (heroLeft[p.id] || 0) + w;
            }
          },
        );
      });
    function nextHallJob(ln) {
      const v = ln === "bb" ? "b" : "h";
      const r = sum.rows.find(function (x) {
        return x.cat === "townhall" && x.v === v;
      });
      if (!r || !r.e || !r.entries.length || L.length < 2) return null;
      const x = r.entries[0];
      if (x.timer) return null;
      const row = lvRow(r.e, x.lvl + 1);
      if (!row) return null;
      return { r: r, from: x.lvl, row: row, work: workOf(r.e, x.lvl + 1) };
    }
    function hallDue(slot, now) {
      const others = L.filter(function (s) {
        return s !== slot;
      });
      const busy = others.reduce(function (n, s) {
        return n + Math.max(0, s.free - now);
      }, 0);
      const heroW = Object.keys(heroLeft).reduce(function (n, h) {
        return n + heroLeft[h];
      }, 0);
      const heroLong = Object.keys(heroLeft).reduce(function (n, h) {
        return Math.max(n, heroLeft[h] + Math.max(0, (heroBusy[h] || 0) - now));
      }, 0);
      const rest = Math.max(
        (busy + remWork) / others.length,
        heroW / Math.max(1, Math.min(maxHeroes, others.length)),
        heroLong,
      );
      return rest <= hall.work;
    }
    function placeHall(slot, now) {
      const fe = finishAt(laneName, null, now, hall.work);
      const end = Math.round(fe.end);
      const cmul =
        startCostWindow && t0 + now * 1000 < startCostWindow ? costMult : 1;
      tasks.push({
        id: hall.r.id,
        name: hall.r.name,
        cat: "townhall",
        lane: laneName,
        from: hall.from,
        to: hall.from + 1,
        start: t0 + now * 1000,
        end: t0 + end * 1000,
        secs: end - now,
        cost:
          hall.row[1] === null || Array.isArray(hall.row[1])
            ? null
            : Math.round(hall.row[1] * cmul),
        res: hall.row[2],
        unknown: hall.row[3] === null,
        hall: true,
        fx: fe.src.length ? fe.src : undefined,
      });
      onSlot(slot, tasks[tasks.length - 1]);
      slot.free = end;
      hallDone = true;
    }
    let hallDone = false;
    let guard = 0;
    while (guard++ < 20000) {
      const slot = L.reduce(function (a, b) {
        return a.free <= b.free ? a : b;
      });
      const now = slot.free;
      if (now > horizon) break;
      if (hall && !hallDone && hallDue(slot, now)) {
        placeHall(slot, now);
        continue;
      }
      let pick = null;
      let nextReady = Infinity;
      // Heroes-at-once is a home village rule (war). Builder Base heroes have their own lane and no limit.
      const herosActive = Object.keys(heroBusy).filter(function (h) {
        return (
          heroBusy[h] > now && rowsById[h] && laneFor(rowsById[h]) === laneName
        );
      }).length;
      const heroCap = laneName === "builder" ? maxHeroes : 99;
      for (let i = 0; i < entries.length && !pick; i++) {
        const p = entries[i];
        const r = rowsById[p.id];
        const e = r.e;
        const target = Math.min(p.target || r.cap, r.cap);
        if (isHero(p.id)) {
          const ins = instances(p.id)[0];
          if (!ins || ins.lvl >= target) continue;
          const busyUntil = Math.max(heroBusy[p.id] || 0, ins.ready);
          if (busyUntil > now) {
            nextReady = Math.min(nextReady, busyUntil);
            continue;
          }
          if (herosActive >= heroCap) {
            const soon = Math.min.apply(
              null,
              Object.keys(heroBusy)
                .filter(function (h) {
                  return (
                    heroBusy[h] > now &&
                    rowsById[h] &&
                    laneFor(rowsById[h]) === laneName
                  );
                })
                .map(function (h) {
                  return heroBusy[h];
                }),
            );
            nextReady = Math.min(nextReady, soon);
            continue;
          }
          pick = { p: p, ins: ins, r: r, e: e };
          break;
        }
        const arr = instances(p.id);
        for (let k = 0; k < arr.length; k++) {
          const ins = arr[k];
          if (ins.lvl >= target) continue;
          if (ins.ready > now) {
            nextReady = Math.min(nextReady, ins.ready);
            continue;
          }
          pick = { p: p, ins: ins, r: r, e: e };
          break;
        }
      }
      if (!pick) {
        if (nextReady === Infinity) {
          // Nothing left at this hall: the next one goes on the first free builder.
          if (hall && !hallDone) {
            placeHall(slot, now);
            continue;
          }
          break;
        }
        slot.free = nextReady;
        continue;
      }
      const L2 = pick.ins.lvl + 1;
      const row = lvRow(pick.e, L2);
      const mult =
        laneName === "lab" || laneName === "bblab"
          ? lMult
          : laneName === "pet"
            ? pMult
            : bMult;
      const rawT =
        row && row[3] !== null && row[3] !== undefined
          ? row[3]
          : (settings.unknownDays || 7) * DAY;
      const work = Math.max(60, Math.round(rawT * mult));
      if (hall) {
        remWork -= work;
        if (isHero(pick.r.id)) heroLeft[pick.r.id] -= work;
      }
      const pkey = "p:" + pick.r.id + "|" + L2;
      const useKey = keyed[pkey] && !applied[pkey];
      const fe = finishAt(laneName, useKey ? pkey : null, now, work);
      const end = Math.round(fe.end);
      const dur = end - now;
      const cmul =
        startCostWindow && t0 + now * 1000 < startCostWindow ? costMult : 1;
      tasks.push({
        id: pick.r.id,
        name: pick.r.name,
        cat: pick.r.cat,
        lane: laneName,
        from: pick.ins.lvl,
        to: L2,
        start: t0 + now * 1000,
        end: t0 + end * 1000,
        secs: dur,
        cost: row
          ? Array.isArray(row[1])
            ? null
            : row[1] === null
              ? null
              : Math.round(row[1] * cmul)
          : null,
        res: row ? row[2] : "",
        unknown: !row || row[3] === null,
        fx: fe.src.length ? fe.src : undefined,
      });
      onSlot(slot, tasks[tasks.length - 1]);
      pick.ins.lvl = L2;
      pick.ins.ready = end;
      if (isHero(pick.r.id)) heroBusy[pick.r.id] = end;
      slot.free = end;
    }
  }
  plan("builder", prio.builder);
  plan("lab", prio.lab);
  plan("pet", prio.pet);
  plan("bb", prio.bb);
  plan("bblab", prio.bblab);
  tasks.sort(function (a, b) {
    return a.end - b.end;
  });
  const ends = {};
  const capEnd = {}; // without the next-hall job: when this hall is maxed
  tasks.forEach(function (t) {
    ends[t.lane] = Math.max(ends[t.lane] || 0, t.end);
    if (!t.hall) capEnd[t.lane] = Math.max(capEnd[t.lane] || 0, t.end);
  });
  const slots = {};
  Object.keys(lanes).forEach(function (k) {
    slots[k] = lanes[k].length;
  });
  return {
    tasks: tasks,
    laneEnd: ends,
    capEnd: capEnd,
    builders: nB,
    slots: slots,
    applied: applied,
    linked: true,
  };
}
// What to start right now in each lane. A slot is free when no running timer from the export holds it at `now`;
// its suggestion is the planned task the schedule already put there (start <= now), in schedule order.
// `next` is the first planned task that can't start yet (e.g. waiting on the heroes-at-once rule, or the lane is busy).
// The export can't show upgrades started in game after it was taken, so an old export over-reports free slots.
function startNow(sch, now) {
  const out = {};
  Object.keys(sch.slots || {}).forEach(function (lane) {
    const busy = sch.tasks.filter(function (t) {
      return t.running && t.lane === lane && t.end > now;
    }).length;
    const free = Math.max(0, sch.slots[lane] - busy);
    const planned = sch.tasks
      .filter(function (t) {
        return !t.running && t.lane === lane;
      })
      .sort(function (a, b) {
        return a.start - b.start || a.end - b.end;
      });
    const ready = planned
      .filter(function (t) {
        return t.start <= now;
      })
      .slice(0, free);
    out[lane] = {
      slots: sch.slots[lane],
      busy: Math.min(busy, sch.slots[lane]),
      free: free,
      ready: ready,
      next:
        planned.find(function (t) {
          return ready.indexOf(t) < 0;
        }) || null,
    };
  });
  return out;
}
// The planned task that takes over the slot `t` frees (same lane, starts within a minute of t's end).
function nextAfter(sch, t) {
  // The scheduler links each job to the one that took over its builder or lab.
  if (sch.linked) return t.then || null;
  return (
    sch.tasks.find(function (p) {
      return (
        p !== t &&
        !p.running &&
        p.lane === t.lane &&
        Math.abs(p.start - t.end) < 60000
      );
    }) || null
  );
}
function countBuilders(state) {
  const h = state.items[ID.BHUT];
  const bob = state.items[ID.BOB];
  let n = h
    ? h.entries.reduce(function (s, x) {
        return s + x.cnt;
      }, 0)
    : 5;
  if (bob) n += 1;
  return n || 5;
}
