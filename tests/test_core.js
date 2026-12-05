// Smoke test for the core (src/core/). Run: node tests/test_core.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const load = require("./load.js");
const CP = load.core();
load.compileUi(); // the UI must at least compile
const db = CP.makeDB(
  JSON.parse(fs.readFileSync(path.join(__dirname, "../data/db.json"))),
  {},
);
const st = CP.parseExport(
  fs.readFileSync(path.join(__dirname, "example-export.json"), "utf8"),
  db,
);
assert.strictEqual(st.th, 17, "Town Hall level");
const sum = CP.summarize(st, db, {});
assert.deepStrictEqual(
  [sum.gates.lab, sum.gates.hh, sum.gates.ph, sum.gates.bs],
  [15, 11, 11, 10],
  "TH17 gates",
);
const hero = sum.rows.find((r) => r.name === "Barbarian King");
assert.strictEqual(hero.cap, 100, "King cap at TH17");
const sch = CP.schedule(
  st,
  db,
  CP.defaultPriorities(sum),
  { maxHeroes: 2 },
  sum,
);
assert.ok(sch.tasks.length > 100, "schedule produced tasks");
const heroesAtOnce = (t) =>
  sch.tasks.filter(
    (x) =>
      x.cat === "hero" && x.lane === "builder" && x.start <= t && x.end > t,
  ).length;
sch.tasks
  .filter((x) => x.cat === "hero" && x.lane === "builder")
  .forEach((x) =>
    assert.ok(heroesAtOnce(x.start + 1000) <= 2, "max 2 heroes at once"),
  );
assert.strictEqual(CP.parseDur("10d 12h"), 907200);
assert.strictEqual(CP.parseNum("18.5M"), 18500000);
// Level 1 equipment counts as not unlocked; unlocking + upgrading it once shows as one level gained.
assert.ok(
  st.lockedEq.length > 0 && st.lockedEq.every((id) => !st.items[id]),
  "L1 equipment is not unlocked",
);
const raw2 = JSON.parse(
  fs.readFileSync(path.join(__dirname, "example-export.json"), "utf8"),
);
const eqId = st.lockedEq.find((id) => db.ent(id));
raw2.equipment.forEach((x) => {
  if (String(x.data) === eqId) x.lvl = 2;
});
raw2.timestamp += 86400;
const df = CP.diff(st, CP.parseExport(raw2, db), db);
assert.strictEqual(
  df.done.find((x) => x.id === eqId).levels,
  1,
  "unlocked equipment diff starts from L1",
);
// A running timer that ran out between two exports gives the finish time; the next export shows the level gained.
{
  const runId = Object.keys(st.items).find((id) =>
    st.items[id].entries.some((e) => e.timer > 0 && e.timer < 86400),
  );
  const raw3 = JSON.parse(
    fs.readFileSync(path.join(__dirname, "example-export.json"), "utf8"),
  );
  let tmr = 0;
  Object.keys(raw3).forEach((sec) => {
    if (!Array.isArray(raw3[sec])) return;
    raw3[sec].forEach((x) => {
      if (String(x.data) === runId && x.timer > 0 && !tmr) {
        tmr = x.timer;
        x.lvl += 1;
        delete x.timer;
      }
    });
  });
  raw3.timestamp += 86400;
  const fin = CP.diff(st, CP.parseExport(raw3, db), db).done.find(
    (x) => x.id === runId,
  );
  assert.ok(
    fin && fin.at === st.ts + tmr * 1000,
    "finish time from the older export's timer",
  );
}
// Time-based progress: between 0 and 100, walls and equipment kept out of the total, higher target is lower.
const p17 = CP.progressDetail(st, db, {}, "h"),
  p18 = CP.progressDetail(st, db, {}, "h", 18);
assert.ok(
  p17.pct > 0 && p17.pct < 100 && p18.pct < p17.pct,
  "progress range and target",
);
assert.ok(
  p17.byLevel.some((c) => c.cat === "wall") &&
    p17.byLevel.some((c) => c.cat === "equipment"),
  "walls and equipment by levels",
);
// Start next: free slots get the planned task the schedule put there; a finished timer's slot goes to nextAfter().
const atExport = CP.startNow(sch, st.ts + 1000);
Object.keys(atExport).forEach((l) => {
  const f = atExport[l];
  assert.strictEqual(f.slots, sch.slots[l], l + " slots");
  assert.ok(
    f.ready.length <= f.free &&
      f.ready.every(
        (t) => !t.running && t.lane === l && t.start <= st.ts + 1000,
      ),
    l + " ready tasks fit the free slots",
  );
});
assert.strictEqual(
  atExport.builder.free,
  0,
  "all 6 builders busy in the example",
);
const labRun = sch.tasks.find((t) => t.running && t.lane === "lab");
const afterLab = CP.startNow(sch, labRun.end + 1000).lab;
assert.strictEqual(afterLab.free, 1, "lab free once its timer ends");
assert.strictEqual(
  afterLab.ready[0],
  CP.nextAfter(sch, labRun),
  "lab suggestion is the task that follows the finished research",
);
// Builder Base heroes don't wait on home heroes (heroes-at-once is a home village rule).
const bbHero = sch.tasks
  .filter((t) => t.lane === "bb" && t.cat === "hero" && !t.running)
  .sort((a, b) => a.start - b.start)[0];
const bbHeroAlone = CP.schedule(
  st,
  db,
  Object.assign({}, CP.defaultPriorities(sum), { builder: [] }),
  { maxHeroes: 2 },
  sum,
)
  .tasks.filter((t) => t.lane === "bb" && t.cat === "hero" && !t.running)
  .sort((a, b) => a.start - b.start)[0];
assert.strictEqual(
  bbHero.start,
  bbHeroAlone.start,
  "home hero plan does not move Builder Base heroes",
);
// Magic items in effect: potions speed a lane up, books finish an upgrade, helpers from the export take level hours a day.
const pr = CP.defaultPriorities(sum);
const H = 3600000;
const runFx = (log, o) =>
  CP.schedule(
    st,
    db,
    pr,
    { maxHeroes: 2, effects: CP.magicEffects(st, log, o) },
    sum,
  );
const task = (s2, n, f) => s2.tasks.find((t) => t.name === n && t.from === f);
const noFx = runFx([], { autoHelpers: false });
const miner = task(noFx, "Miner", 9);
const mKey = "r:" + miner.id + "|9|" + miner.timer;
const pot = runFx([{ item: "researchPotion", at: st.ts }], {
  autoHelpers: false,
});
assert.ok(
  Math.abs(task(pot, "Giant", 8).end - task(noFx, "Giant", 8).end + 23 * H) <
    60000,
  "Research Potion: 24x for 1 hour saves 23 hours across the lab",
);
assert.deepStrictEqual(
  task(pot, "Miner", 9).fx,
  ["Research Potion"],
  "boosted task says why",
);
const potEdited = runFx([{ item: "researchPotion", at: st.ts }], {
  autoHelpers: false,
  boosts: { researchPotion: { x: 10 } },
});
assert.ok(
  Math.abs(
    task(potEdited, "Giant", 8).end - task(noFx, "Giant", 8).end + 9 * H,
  ) < 60000,
  "an edited potion value (10x for 1 hour) is used instead of the game value",
);
assert.strictEqual(
  task(
    runFx([{ item: "bookFighting", at: st.ts + H, target: mKey }], {
      autoHelpers: false,
    }),
    "Miner",
    9,
  ).end,
  st.ts + H,
  "book finishes the upgrade when used",
);
assert.strictEqual(
  task(
    runFx([{ item: "researchPotion", at: st.ts - 1000 }], {
      autoHelpers: false,
    }),
    "Giant",
    8,
  ).end,
  task(noFx, "Giant", 8).end,
  "items used before the export are already in it",
);
const fx = CP.magicEffects(st, []);
assert.ok(
  fx.auto.some((a) => a.n === "Builder's Apprentice" && a.lvl === 8),
  "helper assignment read from the export",
);
const duke = (s2) => task(s2, "Dragon Duke", 15).end - st.ts;
assert.ok(
  duke(noFx) - duke(runFx([])) > 13 * H,
  "Builder's Apprentice L8 takes 8 hours a day off Dragon Duke",
);
// Hero equipment advice: rankings from data/equipment.json, availability from the database.
const EQ = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/equipment.json")),
);
const eqIds = new Set(
  db
    .all()
    .filter((e) => e.c === "equipment")
    .map((e) => String(e.id)),
);
assert.deepStrictEqual(
  new Set(EQ.overall),
  eqIds,
  "equipment ranking covers every piece in the database exactly once",
);
Object.values(EQ.pairs).forEach((ps) =>
  ps.forEach((p) =>
    assert.ok(
      p.every((id) => eqIds.has(id)),
      "pairs use known ids",
    ),
  ),
);
const ea = CP.eqAdvice(st, sum, db, EQ);
assert.ok(
  ea.upgrade.every((x) => x.owned && x.behind > 0),
  "ore suggestions are owned, unmaxed pieces",
);
assert.ok(
  ea.unlock.every((x) => !x.owned),
  "unlock suggestions are pieces you do not have",
);
assert.ok(
  ea.unlock.filter((x) => x.epic && x.heroOwned).every((x) => x.step === "buy"),
  "missing epics for owned heroes are bought, not unlocked",
);
const ea9 = CP.eqAdvice(st, sum, db, EQ, 9);
assert.ok(
  ea9.ranked.length < ea.ranked.length &&
    ea9.ranked.every(
      (x) =>
        ["barbarian-king", "archer-queen", "minion-prince"].indexOf(x.hero) >=
          0 && x.bsNeed <= 2,
    ),
  "TH9 ranking only has TH9 heroes and Blacksmith 2 pieces",
);
const r9 = ea9.ranked.map((x) => x.id),
  rAll = EQ.overall.filter((id) => r9.indexOf(id) >= 0);
assert.deepStrictEqual(r9, rAll, "TH9 order follows the overall ranking");
const eqPrio = CP.defaultPriorities(sum, {
  eqOrder: ea.upgrade.map((x) => x.id),
});
assert.deepStrictEqual(
  eqPrio.ore.map((p) => p.id),
  ea.upgrade.slice(0, 8).map((x) => x.id),
  "default Ore queue follows the equipment advice",
);
// Researched upgrade order (data/priorities.json): every name is in the database, a Town Hall without its own list
// uses the nearest one below, and the default queues follow it before the app's own order.
const PRIO = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/priorities.json")),
);
const homeNames = new Set(
  Object.values(
    JSON.parse(fs.readFileSync(path.join(__dirname, "../data/db.json"))).e,
  )
    .filter((x) => x.v === "h")
    .map((x) => x.n),
);
["builder", "heroes", "lab", "pet"].forEach((sec) =>
  Object.entries(PRIO[sec]).forEach(([th, list]) =>
    list.forEach((n) =>
      assert.ok(homeNames.has(n), "priorities " + sec + " TH" + th + ": " + n),
    ),
  ),
);
assert.deepStrictEqual(
  CP.prioFor(PRIO, 17).lab,
  PRIO.lab["16"],
  "TH17 lab order falls back to TH16's",
);
const prRes = CP.defaultPriorities(sum, { order: PRIO, th: st.th });
const nameOf = (id) => sum.rows.find((r) => r.id === id).name;
const heroQ = prRes.builder
  .map((p) => nameOf(p.id))
  .filter((n) => PRIO.heroes["16"].indexOf(n) >= 0);
assert.deepStrictEqual(
  heroQ,
  PRIO.heroes["16"].filter((n) => heroQ.indexOf(n) >= 0),
  "heroes follow the researched order at TH17",
);
const labQ = prRes.lab.map((p) => nameOf(p.id));
const labListed = PRIO.lab["16"].filter((n) => labQ.indexOf(n) >= 0);
assert.deepStrictEqual(
  labQ.slice(0, labListed.length),
  labListed,
  "lab queue starts with the researched order, then the rest",
);
// Guardians (TH18) are in their own "guardians" section and take a builder while upgrading.
// Free one builder in the example (all six are busy there), then start a guardian upgrade in it.
const oneFree = JSON.parse(
  fs.readFileSync(path.join(__dirname, "example-export.json"), "utf8"),
);
delete oneFree.buildings.find((b) => b.timer && b.data !== 1000001).timer;
const busyWith = (j) => {
  const s = CP.parseExport(j, db),
    m = CP.summarize(s, db, {});
  const c = CP.schedule(s, db, CP.defaultPriorities(m), { maxHeroes: 2 }, m);
  return { st: s, sch: c, busy: CP.startNow(c, s.ts + 1000).builder.busy };
};
const before = busyWith(oneFree);
oneFree.guardians = [
  { data: 107000000, lvl: 1 },
  { data: 107000001, lvl: 1, timer: 284554, helper_timer: 0 },
];
const withG = busyWith(oneFree);
assert.ok(withG.st.items["107000001"], "guardians section is read");
assert.ok(
  withG.sch.tasks.some(
    (t) =>
      t.name === "Smasher" && t.lane === "builder" && t.start <= withG.st.ts,
  ),
  "a running guardian upgrade holds a builder",
);
assert.strictEqual(
  withG.busy,
  before.busy + 1,
  "a running guardian upgrade counts as a busy builder",
);
// Each job names its own follow-up: two copies finishing a minute apart never point at the same next job.
{
  const seen = new Set();
  sch.tasks.forEach((t) => {
    const n = CP.nextAfter(sch, t);
    if (!n) return;
    assert.ok(!seen.has(n), "one follow-up per job: " + t.name);
    seen.add(n);
    assert.strictEqual(n.lane, t.lane, "follow-up in the same lane");
    assert.ok(
      Math.abs(n.start - t.end) < 60000,
      "follow-up starts as it frees",
    );
  });
  assert.ok(seen.size > 10, "follow-ups found");
  // Two Inferno Towers finishing 20 s apart (seen in game): each gets its own follow-up.
  const st2 = JSON.parse(JSON.stringify(st));
  const inf = st2.items["1000027"].entries.filter((e) => e.timer);
  inf[1].timer = inf[0].timer + 20;
  const sum2 = CP.summarize(st2, db, {});
  const sch2 = CP.schedule(
    st2,
    db,
    CP.defaultPriorities(sum2),
    { maxHeroes: 2 },
    sum2,
  );
  const runs = sch2.tasks.filter((t) => t.running && t.id === "1000027");
  const a = runs.find((t) => t.timer === inf[0].timer);
  const b = runs.find((t) => t.timer === inf[1].timer);
  assert.ok(a && b && CP.nextAfter(sch2, a), "both towers have a follow-up");
  assert.notStrictEqual(
    CP.nextAfter(sch2, a),
    CP.nextAfter(sch2, b),
    "towers finishing together name different follow-ups",
  );
}
// The next Town Hall is planned as the last builder job, ending about when the other builder jobs do.
{
  const b = sch.tasks.filter((t) => t.lane === "builder");
  const hall = b.filter((t) => t.hall);
  assert.strictEqual(hall.length, 1, "one next-hall job");
  assert.deepStrictEqual([hall[0].from, hall[0].to], [17, 18], "TH17 -> 18");
  const lastOther = Math.max(...b.filter((t) => !t.hall).map((t) => t.end));
  assert.ok(hall[0].start < lastOther, "hall starts before the last job ends");
  assert.ok(
    Math.abs(hall[0].end - lastOther) < 14 * 86400000,
    "hall ends near the last job",
  );
  const off = CP.schedule(
    st,
    db,
    CP.defaultPriorities(sum),
    { maxHeroes: 2, nextHall: false },
    sum,
  );
  assert.ok(!off.tasks.some((t) => t.hall), "nextHall off leaves it out");
}
// A Crafting Station module upgrade holds a builder (its timer sits inside the station entry).
{
  const j = JSON.parse(
    fs.readFileSync(path.join(__dirname, "example-export.json"), "utf8"),
  );
  const cs = j.buildings.find((x) => x.data === 1000097);
  cs.types[0].modules[1].timer = 90000; // Hot Candle, module 2 at level 2
  const st2 = CP.parseExport(j, db);
  assert.strictEqual(st2.craftRun.length, 1, "module timer read");
  const sum2 = CP.summarize(st2, db, {});
  const pr = CP.defaultPriorities(sum2);
  // 7 builders, 6 busy in the example: the 7th is on the Crafting Station, so none is free.
  const base = CP.schedule(st, db, pr, { maxHeroes: 2, builders: 7 }, sum);
  const s2 = CP.schedule(st2, db, pr, { maxHeroes: 2, builders: 7 }, sum2);
  const run = s2.tasks.find((t) => t.running && t.cat === "crafted");
  assert.ok(run && run.lane === "builder", "crafted upgrade on a builder");
  assert.strictEqual(run.from, 2, "crafted module level");
  assert.strictEqual(run.end, st2.ts + 90000 * 1000, "crafted finish time");
  const at = st2.ts + 1000;
  assert.strictEqual(
    CP.startNow(base, at).builder.free,
    1,
    "one free without it",
  );
  assert.strictEqual(
    CP.startNow(s2, at).builder.free,
    0,
    "crafted upgrade counts as a busy builder",
  );
}
// Potion timing: no upgrade may finish during the boost (you'd have to start the next one while it runs), every slot
// busy, and heroes or key defenses preferred over an earlier moment without them.
{
  const H = 3600000;
  const boost = CP.boostOf("builderPotion", {}); // 10x for 60 min: 10 h of work
  const t = (name, cat, start, end, running) => ({
    name,
    cat,
    lane: "builder",
    start: start * H,
    end: end * H,
    running: !!running,
  });
  let p = CP.potionPlan(
    {
      slots: { builder: 2 },
      tasks: [
        t("Cannon", "defense", -10, 4, 1),
        t("Mortar", "defense", -10, 100, 1),
        t("Bomb", "trap", 4, 200),
      ],
    },
    ["builder"],
    boost,
    0,
  );
  assert.ok(p.now.ends.length === 1, "Cannon would finish mid-boost now");
  assert.ok(p.best.ideal && p.best.at === 4 * H, "wait for Bomb to start");
  assert.strictEqual(p.best.secs, 2 * 9 * 3600, "9 h saved on each builder");
  p = CP.potionPlan(
    {
      slots: { builder: 1 },
      tasks: [
        t("Bomb", "trap", -10, 100, 1),
        t("Archer Queen", "hero", 100, 300),
      ],
    },
    ["builder"],
    boost,
    0,
  );
  assert.ok(p.now.ideal, "now works");
  assert.strictEqual(p.best.at, 100 * H, "but the hero upgrade is better");
  p = CP.potionPlan(
    {
      slots: { builder: 1 },
      tasks: [
        t("Bomb", "trap", -10, 100, 1),
        t("Inferno Tower", "defense", 100, 300),
      ],
    },
    ["builder"],
    boost,
    0,
    { key: { "Inferno Tower": 1 } },
  );
  assert.strictEqual(p.best.at, 100 * H, "a key defense is better too");
  p = CP.potionPlan(
    {
      slots: { builder: 1 },
      tasks: [t("Bomb", "trap", -10, 5, 1)],
    },
    ["builder"],
    boost,
    0,
  );
  assert.strictEqual(
    p.best,
    null,
    "nothing to boost without a mid-boost finish",
  );
}
// Books: time left counted from now, the kind of upgrade that finishes last goes first, a running upgrade only when
// it saves at least half of the longest one.
{
  const now = st.ts + 86400000;
  ["building", "fighting", "spells", "heroes", "everything"].forEach((k) => {
    const r = CP.bookPick(k, sum, sch, {}, now);
    if (!r) return;
    const cats = CP.BOOKS[k].cats;
    assert.ok(cats.includes(r.pick.cat), k + ": pick fits the book");
    for (let i = 1; i < r.groups.length; i++)
      assert.ok(r.groups[i - 1].end >= r.groups[i].end, k + ": latest first");
    if (r.run)
      assert.ok(
        sch.tasks.some(
          (x) =>
            x.running &&
            x.id === r.run.id &&
            x.to === r.run.to &&
            Math.round((x.end - now) / 1000) === r.run.secs,
        ),
        k + ": time left from now, not the export's timer",
      );
    if (!r.pick.running)
      assert.ok(
        r.pick.at <= now + 30 * 86400000,
        k + ": book only for upgrades within 30 days",
      );
    if (!r.pick.running && r.run)
      assert.ok(r.run.secs < r.pick.secs / 2, k + ": running kept under half");
    const h = CP.bookPick(k, sum, sch, {}, now, { hammer: true });
    if (h)
      assert.ok(!h.pick.running && !h.pick.later, k + ": hammer on next level");
  });
  // Book of Heroes picks from the kind that finishes last, even if the other saves more.
  const r = CP.bookPick("heroes", sum, sch, {}, now);
  const last = r.groups[0].key === "heroes" ? "hero" : "pet";
  assert.strictEqual(
    r.pick.cat,
    last,
    "Book of Heroes evens out heroes and pets",
  );
  // An upgrade whose timer ran out after the export is no longer offered.
  const done = sch.tasks.find((x) => x.running && x.lane === "lab");
  const late = CP.bookPick("everything", sum, sch, {}, done.end + 1000);
  assert.ok(
    !late ||
      !(
        late.pick.running &&
        late.pick.id === done.id &&
        late.pick.to === done.to
      ),
    "finished upgrade not offered",
  );
}
console.log(
  "ok —",
  sch.tasks.length,
  "tasks, builders finish",
  new Date(sch.laneEnd.builder).toISOString().slice(0, 10),
);
// The data and error-log checks run with the smoke test, so `node tests/test_core.js` covers them too.
require("./test_data.js");
require("./test_errors.js");
