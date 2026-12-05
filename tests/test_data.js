// Data checks for data/db.json: built from the pinned source and the current hand-kept tables, well formed, and in
// line with what we know from the game. Run: node tests/test_data.js (tests/test_core.js runs it too).
const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const load = require("./load.js");
const CP = load.core();

const DATA = path.join(__dirname, "../data");
const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const base = readJSON("db.json");
const db = CP.makeDB(base, {});
const DAY = 86400;

// 1. db.json is what tools/build_db.py makes from data/source.json and data/manual/*.csv (same hash as manual_hash()).
const src = readJSON("source.json");
assert.ok(/^[0-9a-f]{40}$/.test(src.commit), "source.json pins a commit");
assert.strictEqual(
  base.inputs && base.inputs.source,
  src.commit,
  "db.json was built from another ClashKing commit: run python3 tools/build_db.py",
);
const MANUAL = path.join(DATA, "manual");
const h = crypto.createHash("sha256");
fs.readdirSync(MANUAL)
  .filter((f) => f.endsWith(".csv"))
  .sort()
  .forEach((f) => {
    h.update(Buffer.from(f + "\0"));
    h.update(fs.readFileSync(path.join(MANUAL, f)));
    h.update(Buffer.from("\0"));
  });
assert.strictEqual(
  base.inputs.manual,
  h.digest("hex"),
  "data/manual changed since db.json was built: run python3 tools/build_db.py",
);

// 2. Shape: every item passes the same checks Data health runs.
assert.deepStrictEqual(
  CP.validateDB(db).map((x) => x.name + ": " + x.msg),
  [],
  "db.json is well formed",
);

// 3. The checker catches bad data, in the file and in Database edits.
const broken = JSON.parse(JSON.stringify(base));
const ed = broken.e["4000059"]; // Electro Dragon
ed.L[3][1] = "lots";
ed.L[4][0] = 2;
ed.L[0][2] = "XX";
ed.L[5][4] = { q: 1 };
ed.extra = JSON.parse('{"__proto__": {"polluted": 1}}');
delete broken.e["1000007"]; // Laboratory
const msgs = CP.validateDB(
  CP.makeDB(broken, { lv: { 4000000: { 3: { secs: -5 } } } }),
).map((x) => x.name + ": " + x.msg);
[
  "Electro Dragon: level 4: cost is not an amount",
  "Electro Dragon: levels out of order at 2",
  'Electro Dragon: level 1: unknown resource "XX"',
  "Electro Dragon: level 6: unknown requirement q",
  "Barbarian: level 3: time is not a number of seconds up to 90 days",
  "#1000007: missing; the app looks this item up by its id",
].forEach((m) => assert.ok(msgs.includes(m), "checker reports " + m));
assert.ok(
  msgs.some((m) => /forbidden key .*__proto__/.test(m)),
  "checker reports __proto__ keys",
);
assert.strictEqual({}.polluted, undefined, "JSON.parse did not pollute");

// 4. What we know from the game: in-game timers and the TH19 release. A bad refresh breaks one of these.
const row = (id, L) => CP.lvRow(db.ent(id), L);
assert.strictEqual(
  row("4000123", 5)[3],
  8.5 * DAY,
  "Druid 4 -> 5 is 8d 12h (in game)",
);
for (let L = 46; L <= 50; L++)
  assert.strictEqual(row("28000004", L)[3], 7 * DAY, "Royal Champion " + L);
for (let L = 96; L <= 100; L++) {
  assert.strictEqual(row("28000000", L)[3], 7 * DAY, "Barbarian King " + L);
  assert.strictEqual(row("28000001", L)[3], 7 * DAY, "Archer Queen " + L);
}
assert.deepStrictEqual(
  row("1000020", 10).slice(0, 4).concat(row("1000020", 10)[4].t),
  [10, 18500000, "E", 10.5 * DAY, 17],
  "Spell Factory 10: 18.5M Elixir, 10d 12h, TH17",
);
assert.deepStrictEqual(
  row("1000001", 19).slice(1, 4),
  [27000000, "G", 13 * DAY],
  "Town Hall 19: 27M Gold, 13 days",
);
assert.strictEqual(
  row("26000153", 1)[4].t,
  17,
  "Heroic Spell unlocks with Spell Factory 10 at TH17",
);
// Books and hammers (confirmed in game): Fighting covers siege machines and guardians, Heroes covers pets, Building
// covers crafted defenses.
["siege", "guardian"].forEach((c) =>
  assert.ok(CP.BOOKS.fighting.cats.includes(c), "Book of Fighting: " + c),
);
assert.ok(CP.BOOKS.heroes.cats.includes("pet"), "Book of Heroes: pets");
assert.ok(
  CP.BOOKS.building.cats.includes("crafted"),
  "Book of Building: crafted defenses",
);
assert.strictEqual(
  db.ent("1000097").cnt["17"],
  1,
  "Crafting Station at TH17 (data/manual/counts.csv)",
);
const g17 = CP.gates(db, 17, 10),
  g19 = CP.gates(db, 19, 10);
assert.strictEqual(g17.lab, 15, "Lab 15 at TH17");
assert.strictEqual(
  CP.capOf(db.ent("4000059"), g17),
  8,
  "Electro Dragon 8 at TH17",
);
assert.strictEqual(
  CP.capOf(db.ent("4000059"), g19),
  10,
  "Electro Dragon 10 at TH19",
);
// Troop caps follow the Lab as well as the Town Hall (level 5 needs Lab 12).
assert.strictEqual(
  CP.capOf(db.ent("4000059"), Object.assign({}, g17, { lab: 12 })),
  5,
  "Electro Dragon 5 with Lab 12",
);
// IDs from the game's own text keys: TID_GEAR_MONOLITH_ARROW and TID_GEAR_TITLE_ELECTRO_ATTACK.
assert.deepStrictEqual(
  [db.ent("90000016").n, db.ent("90000016").hero],
  ["Monolith Arrow", "archer-queen"],
);
assert.deepStrictEqual(
  [db.ent("90000059").n, db.ent("90000059").hero],
  ["Electro Fangs", "dragon-duke"],
);

// 5. Level numbering (see tools/build_db.py): unlocking costs nothing, Builder Base troops end at 20 and heroes at 35,
// and no level in the export is above an item's top level.
db.all().forEach((e) => {
  if (
    ![
      "troop",
      "spell",
      "siege",
      "hero",
      "pet",
      "equipment",
      "guardian",
      "squad",
    ].includes(e.c)
  )
    return;
  const r = e.L[0];
  const free = Array.isArray(r[1]) ? r[1].every((n) => n === 0) : r[1] === 0;
  assert.ok(
    free && r[3] === 0,
    e.n + ": first level is the unlock (no cost, no time)",
  );
});
db.all()
  .filter((e) => e.v === "b" && (e.c === "troop" || e.c === "hero"))
  .forEach((e) =>
    assert.strictEqual(
      e.L[e.L.length - 1][0],
      e.c === "troop" ? 20 : 35,
      e.n + " top level",
    ),
  );
const exp = fs.readFileSync(
  path.join(__dirname, "example-export.json"),
  "utf8",
);
const st = CP.parseExport(exp, db);
Object.values(st.items).forEach((it) => {
  const e = db.ent(it.id);
  if (!e || !e.L.length) return;
  it.entries.forEach((x) =>
    assert.ok(
      x.lvl <= e.L[e.L.length - 1][0],
      e.n + " level " + x.lvl + " is in the database",
    ),
  );
});
// IDs still unknown (CLAUDE.md): two equipment pieces at level 1 that ClashKing doesn't have either. 1000047 (B.O.T.O's
// Shack) used to be on this list.
assert.deepStrictEqual(
  st.unknown.map((u) => u.id).sort(),
  ["90000062", "90000063"],
  "only the known unknown IDs",
);

// 6. The equipment rankings and the database name the same piece for each id.
const EQ = readJSON("equipment.json");
const HERO = {
  BK: "barbarian-king",
  AQ: "archer-queen",
  GW: "grand-warden",
  RC: "royal-champion",
  MP: "minion-prince",
  DD: "dragon-duke",
};
Object.keys(EQ.eq).forEach((id) => {
  const e = db.ent(id);
  assert.ok(e, "ranked equipment " + id + " is in the database");
  assert.strictEqual(e.n, EQ.eq[id].name, "equipment " + id + " name");
  assert.strictEqual(e.hero, HERO[EQ.eq[id].hero], EQ.eq[id].name + " hero");
});

console.log(
  "ok — data: " +
    Object.keys(base.e).length +
    " items, ClashKing " +
    src.commit.slice(0, 7),
);
