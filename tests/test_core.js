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
console.log('ok —', sch.tasks.length, 'tasks, builders finish', new Date(sch.laneEnd.builder).toISOString().slice(0, 10));
