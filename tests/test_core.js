// Smoke test for src/core.js. Run: node tests/test_core.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const CP = require('../src/core.js');
const db = CP.makeDB(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/db.json'))), {});
const st = CP.parseExport(fs.readFileSync(path.join(__dirname, 'example-export.json'), 'utf8'), db);
assert.strictEqual(st.th, 17, 'Town Hall level');
const sum = CP.summarize(st, db, {});
assert.deepStrictEqual([sum.gates.lab, sum.gates.hh, sum.gates.ph, sum.gates.bs], [15, 11, 11, 10], 'TH17 gates');
const hero = sum.rows.find((r) => r.name === 'Barbarian King');
assert.strictEqual(hero.cap, 100, 'King cap at TH17');
const sch = CP.schedule(st, db, CP.defaultPriorities(sum), { maxHeroes: 2 }, sum);
assert.ok(sch.tasks.length > 100, 'schedule produced tasks');
const heroesAtOnce = (t) => sch.tasks.filter((x) => x.cat === 'hero' && x.start <= t && x.end > t).length;
sch.tasks.filter((x) => x.cat === 'hero').forEach((x) => assert.ok(heroesAtOnce(x.start + 1000) <= 2, 'max 2 heroes at once'));
assert.strictEqual(CP.parseDur('10d 12h'), 907200);
assert.strictEqual(CP.parseNum('18.5M'), 18500000);
// Level 1 equipment counts as not unlocked; unlocking + upgrading it once shows as one level gained.
assert.ok(st.lockedEq.length > 0 && st.lockedEq.every((id) => !st.items[id]), 'L1 equipment is not unlocked');
const raw2 = JSON.parse(fs.readFileSync(path.join(__dirname, 'example-export.json'), 'utf8'));
const eqId = st.lockedEq.find((id) => db.ent(id));
raw2.equipment.forEach((x) => { if (String(x.data) === eqId) x.lvl = 2; }); raw2.timestamp += 86400;
const df = CP.diff(st, CP.parseExport(raw2, db), db);
assert.strictEqual(df.done.find((x) => x.id === eqId).levels, 1, 'unlocked equipment diff starts from L1');
// Time-based progress: between 0 and 100, walls and equipment kept out of the total, higher target is lower.
const p17 = CP.progressDetail(st, db, {}, 'h'), p18 = CP.progressDetail(st, db, {}, 'h', 18);
assert.ok(p17.pct > 0 && p17.pct < 100 && p18.pct < p17.pct, 'progress range and target');
assert.ok(p17.byLevel.some((c) => c.cat === 'wall') && p17.byLevel.some((c) => c.cat === 'equipment'), 'walls and equipment by levels');
console.log('ok —', sch.tasks.length, 'tasks, builders finish', new Date(sch.laneEnd.builder).toISOString().slice(0, 10));
