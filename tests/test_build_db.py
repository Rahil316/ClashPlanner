#!/usr/bin/env python3
"""Tests for tools/build_db.py: level numbering, unlocks, counts, merges, the hand-kept tables, and that bad or
tampered input stops the build. Run: python3 tests/test_build_db.py

The last test rebuilds data/db.json from the real ClashKing files when they are in the download cache
(~/.cache/clash-planner, filled by any normal build) and checks it matches; otherwise it is skipped."""
import copy, csv, json, os, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import build_db as B  # noqa: E402


def lv(n, **kw):
    d = {'level': n}
    d.update(kw)
    return d


def raw(**files):
    """ClashKing-shaped input: every file present, with the given items."""
    r = {f: {'items': []} for f in B.FILES}
    for f, items in files.items():
        r[f]['items'] = items
    return r


TH = {'_id': 1000001, 'name': 'Town Hall', 'type': 'Town Hall', 'village': 'home', 'upgrade_resource': 'Gold',
      'levels': [lv(1, build_cost=0, build_time=0, unlocks=[{'_id': 1000008, 'quantity': 2}]),
                 lv(2, build_cost=1000, build_time=60, required_townhall=1,
                    unlocks=[{'_id': 1000008, 'quantity': 1}, {'_id': 1000099, 'quantity': 1}])]}
CANNON = {'_id': 1000008, 'name': 'Cannon', 'type': 'Defense', 'village': 'home', 'upgrade_resource': 'Gold',
          'levels': [lv(1, build_cost=250, build_time=5, required_townhall=1),
                     lv(2, build_cost=1000, build_time=30, required_townhall=1)]}
RICO = {'_id': 1000099, 'name': 'Ricochet Cannon', 'type': 'Defense', 'village': 'home', 'upgrade_resource': 'Gold',
        'levels': [lv(1, build_cost=5, build_time=5, required_townhall=2,
                      merge_requirement=[{'_id': 1000008, 'name': 'Cannon'}, {'_id': 1000008, 'name': 'Cannon'}])]}
FACTORY = {'_id': 1000020, 'name': 'Spell Factory', 'type': 'Army', 'village': 'home', 'upgrade_resource': 'Elixir',
           'levels': [lv(1, build_cost=1, build_time=1, required_townhall=5),
                      lv(2, build_cost=2, build_time=2, required_townhall=6)]}
BARB = {'_id': 4000000, 'name': 'Barbarian', 'village': 'home', 'production_building': 'Barracks',
        'production_building_level': 1, 'upgrade_resource': 'Elixir',
        'levels': [lv(1, upgrade_cost=10, upgrade_time=100, required_townhall=1),
                   lv(2, upgrade_cost=20, upgrade_time=200, required_townhall=3, required_lab_level=1),
                   lv(3, upgrade_cost=0, upgrade_time=0, required_townhall=5, required_lab_level=3)]}
BARRACKS = {'_id': 1000006, 'name': 'Barracks', 'type': 'Army', 'village': 'home', 'upgrade_resource': 'Elixir',
            'levels': [lv(1, build_cost=1, build_time=1, required_townhall=1)]}


class Base(unittest.TestCase):
    def setUp(self):
        B.P = B.Problems()
        self.tmp = tempfile.TemporaryDirectory()
        B.MANUAL = self.tmp.name

    def tearDown(self):
        self.tmp.cleanup()

    def convert(self, r):
        ents, order = B.convert(r)
        return ents, order

    def csv(self, name, rows):
        with open(os.path.join(B.MANUAL, name), 'w', newline='', encoding='utf-8') as f:
            csv.writer(f).writerows(rows)


class LevelNumbering(Base):
    def test_buildings_keep_levels_troops_shift_by_one(self):
        ents, _ = self.convert(raw(buildings=[TH, CANNON, BARRACKS], troops=[BARB]))
        self.assertEqual(ents['1000008']['L'][1][:4], [2, 1000, 'G', 30], 'building level 2 = cost to reach 2')
        L = ents['4000000']['L']
        self.assertEqual([r[1] for r in L], [0, 10, 20], 'troop level N costs what ClashKing lists at N-1')
        self.assertEqual([r[3] for r in L], [0, 100, 200])
        self.assertEqual(L[2][4], {'t': 5, 'l': 3}, 'requirements are not shifted')
        self.assertFalse(B.P.errors)

    def test_builder_base_troops_end_together(self):
        a = {'_id': 4000031, 'name': 'Raged Barbarian', 'village': 'builderBase', 'upgrade_resource': 'Builder Elixir',
             'production_building': 'Builder Barracks', 'levels': [lv(i, upgrade_cost=i, upgrade_time=i) for i in range(1, 5)]}
        b = {'_id': 4000038, 'name': 'Drop Ship', 'village': 'builderBase', 'upgrade_resource': 'Builder Elixir',
             'production_building': 'Builder Barracks', 'levels': [lv(1, upgrade_cost=7, upgrade_time=7), lv(2, upgrade_cost=0, upgrade_time=0)]}
        ents, _ = self.convert(raw(troops=[a, b]))
        self.assertEqual([r[0] for r in ents['4000038']['L']], [3, 4], 'shorter troop starts higher, same top')
        self.assertEqual(ents['4000038']['L'][1][1], 7)
        self.assertEqual(ents['4000038']['v'], 'b')

    def test_spell_level_one_needs_its_factory_level(self):
        spell = {'_id': 26000000, 'name': 'Lightning Spell', 'production_building': 'Spell Factory',
                 'production_building_level': 2, 'upgrade_resource': 'Elixir',
                 'levels': [lv(1, upgrade_cost=5, upgrade_time=5, required_townhall=3), lv(2, upgrade_cost=0, upgrade_time=0, required_townhall=7, required_lab_level=2)]}
        ents, _ = self.convert(raw(buildings=[FACTORY], spells=[spell]))
        self.assertEqual(ents['26000000']['L'][0][4]['t'], 6, 'Spell Factory 2 needs Town Hall 6')
        self.assertEqual(ents['26000000']['L'][1][4]['t'], 7, 'later levels keep their own')

    def test_super_and_seasonal_troops_are_left_out(self):
        sup = dict(BARB, _id=4000026, name='Super Barbarian', super_troop={'original_id': 4000000})
        sea = dict(BARB, _id=4000048, name='Pumpkin Barbarian', is_seasonal=True)
        ents, _ = self.convert(raw(buildings=[BARRACKS], troops=[BARB, sup, sea]))
        self.assertEqual(sorted(k for k in ents if k.startswith('4')), ['4000000'])

    def test_walls_with_a_second_resource(self):
        wall = {'_id': 1000010, 'name': 'Wall', 'type': 'Wall', 'village': 'home', 'upgrade_resource': 'Gold',
                'levels': [lv(1, build_cost=50, build_time=0), lv(2, build_cost=1000, build_time=0, alt_upgrade_resource='Elixir')]}
        ents, _ = self.convert(raw(buildings=[wall]))
        self.assertEqual([r[2] for r in ents['1000010']['L']], ['G', 'GE'])

    def test_halls_do_not_require_themselves(self):
        ents, _ = self.convert(raw(buildings=[TH]))
        self.assertEqual(ents['1000001']['L'][1][4], {})

    def test_equipment_and_helpers_are_instant(self):
        eq = {'_id': 90000000, 'name': 'Barbarian Puppet', 'hero': 'Barbarian King', 'rarity': 'Common',
              'production_building_level': 1,
              'levels': [lv(1, required_blacksmith_level=1, upgrade_cost={'shiny_ore': 120}),
                         lv(2, required_blacksmith_level=1, upgrade_cost={'shiny_ore': 0})]}
        king = {'_id': 28000000, 'name': 'Barbarian King', 'village': 'home', 'upgrade_resource': 'Dark Elixir',
                'levels': [lv(1, upgrade_cost=5, upgrade_time=5), lv(2, upgrade_cost=0, upgrade_time=0)]}
        ents, _ = self.convert(raw(equipment=[eq], heroes=[king]))
        self.assertEqual(ents['90000000']['L'][1], [2, [120, 0, 0], 'O', 0, {'s': 1}])
        self.assertEqual(ents['90000000']['hero'], 'barbarian-king')


class CountsAndMerges(Base):
    def test_unlocks_add_up_and_merges_take_away(self):
        ents, order = self.convert(raw(buildings=[TH, CANNON, RICO]))
        B.hall_counts(ents, order)
        self.assertEqual(ents['1000008']['cnt'], {'1': 2, '2': 3})
        self.assertEqual(ents['1000099']['cnt'], {'1': 0, '2': 1})
        self.assertEqual(ents['1000008']['cntm'], {'2': 1}, 'one Ricochet takes two Cannons')


class BadInputStops(Base):
    def test_strict_json(self):
        for bad in (b'{"__proto__": {}}', b'{"a": 1, "a": 2}', b'{"a": NaN}', b'{"a": Infinity}', b'\xff'):
            with self.assertRaises(SystemExit, msg=bad):
                B.strict_json(bad, 'test')
        self.assertEqual(B.strict_json(b'{"a": [1, 2]}', 'test'), {'a': [1, 2]})

    def test_bad_values_are_reported(self):
        bad = copy.deepcopy(CANNON)
        bad['levels'][0]['build_cost'] = -5
        bad['levels'][1]['build_time'] = 'soon'
        res = dict(CANNON, _id=1000011, name='Wizard Tower', upgrade_resource='Diamonds')
        gap = dict(CANNON, _id=1000012, name='Air Defense', levels=[lv(1, build_cost=1, build_time=1), lv(3, build_cost=1, build_time=1)])
        html = dict(CANNON, _id=1000013, name='<script>x</script>')
        self.convert(raw(buildings=[bad, res, gap, html]))
        text = '\n'.join(B.P.errors)
        for want in ('Cannon L1 cost', 'Cannon L2 time', "unknown resource 'Diamonds'", 'not numbered', 'bad name'):
            self.assertIn(want, text)

    def test_tampered_file_stops_the_build(self):
        d = tempfile.mkdtemp(dir=self.tmp.name)
        for f in B.FILES:
            with open(os.path.join(d, f + '.json'), 'w') as fh:
                fh.write('{"items": []}')
        hashes = {f + '.json': '0' * 64 for f in B.FILES}
        with self.assertRaises(SystemExit):
            B.get_files('a' * 40, hashes, d)

    def test_only_github_is_fetched(self):
        calls = []
        real = B.urllib.request.urlopen
        B.urllib.request.urlopen = lambda *a, **k: calls.append(a) or (_ for _ in ()).throw(OSError('offline'))
        try:
            for url in ('https://example.com/data.json', 'http://raw.githubusercontent.com/x',
                        'https://raw.githubusercontent.com.evil.io/x'):
                with self.assertRaises(SystemExit, msg=url):
                    B.fetch(url)
        finally:
            B.urllib.request.urlopen = real
        self.assertEqual(calls, [], 'refused before any download is tried')

    def test_finished_database_is_checked(self):
        ents, _ = self.convert(raw(buildings=[TH, CANNON]))
        db = {'e': dict(ents, **{str(i): dict(ents['1000008'], id=i, n='Copy %d' % i) for i in range(1, 120)})}
        db['e']['1000008']['L'][0][4]['zz'] = 1
        db['e']['1000008']['extra'] = {'constructor': 1}
        B.check_db(db)
        text = '\n'.join(B.P.errors)
        self.assertIn('unknown requirement zz', text)
        self.assertIn('forbidden key constructor', text)
        self.assertIn('Laboratory (1000007) is missing', text)


class Values(Base):
    def test_amounts(self):
        for s, n in (('18.5M', 18500000), ('500K', 500000), ('2,500', 2500), ('0', 0), ('1.25m', 1250000), ('?', None)):
            self.assertEqual(B.parse_num(s, 't'), n, s)
        for s in ('abc', '1.2345K', '-5', '5 gold'):
            B.parse_num(s, 't')
        self.assertEqual(len(B.P.errors), 4)

    def test_times(self):
        for s, n in (('10d 12h', 907200), ('10.5d', 907200), ('45m', 2700), ('0', 0), ('90', 90), ('?', None)):
            self.assertEqual(B.parse_dur(s, 't'), n, s)
        for s in ('3x', '4d junk', '91d', '0.5s'):
            B.parse_dur(s, 't')
        self.assertEqual(len(B.P.errors), 4)

    def test_report_numbers(self):
        self.assertEqual([B.fnum(18500000), B.fnum(1250000), B.fnum(2500), B.fnum(1234567)], ['18.5M', '1.25M', '2.5K', '1234567'])
        self.assertEqual(B.fdur(907200), '10d 12h')


class HandKeptTables(Base):
    def ents(self):
        ents, _ = self.convert(raw(buildings=[TH, CANNON, BARRACKS], troops=[BARB]))
        return ents

    def test_fixes(self):
        self.csv('fixes.csv', [B.FIX_COLS,
                               ['Barbarian', 'home', '2', '15', '', '2m', '', '-', '', '', '', '', '', 'in game'],
                               ['Cannon', 'home', '2', '1K', '', '', '', '', '', '', '', '', '', 'same as source'],
                               ['Cannon', 'home', '3', '2M', 'Gold', '?', '2', '', '', '', '', '', '', ''],
                               ['Canon', 'home', '1', '1', '', '', '', '', '', '', '', '', '', 'typo'],
                               ['# a comment row', '', '', '', '', '', '', '', '', '', '', '', '', '']])
        ents, notes = self.ents(), []
        B.apply_fixes(ents, notes)
        self.assertEqual(ents['4000000']['L'][1], [2, 15, 'E', 120, {'t': 3}], 'cost, time set; lab removed')
        self.assertEqual(ents['1000008']['L'][2], [3, 2000000, 'G', None, {'t': 2}], 'new level added')
        self.assertTrue(any('already has these values' in w for w in B.P.warnings), 'stale fix flagged')
        self.assertTrue(any("no item called 'Canon'" in e for e in B.P.errors), 'unknown name')
        self.assertIn('Barbarian level 2: in game', notes)

    def test_unknown_column_and_stray_comma(self):
        self.csv('fixes.csv', [B.FIX_COLS + ['colour'], ['Cannon', 'home', '2', '5', '', '', '', '', '', '', '', '', '', '', '', 'x', 'y']])
        B.apply_fixes(self.ents(), [])
        text = '\n'.join(B.P.errors)
        self.assertIn('unknown column colour', text)
        self.assertIn('more cells than columns', text)

    def test_crafted_capacity_rings_counts(self):
        self.csv('crafted.csv', [B.CRAFT_COLS,
                                 ['Air Bombs', '103000009', '3', 'no', 'Hitpoints', '102000027', '1', '0', 'Dark Elixir', '0', '0'],
                                 ['Air Bombs', '103000009', '3', 'no', 'Hitpoints', '102000027', '2', '40K', 'Dark Elixir', '8h', '8'],
                                 ['Evil', '__proto__', '1', 'no', 'Hitpoints', '', '1', '0', 'Gold', '0', '0']])
        self.csv('counts.csv', [['name', 'village', 'hall', 'count', 'note'], ['Cannon', 'home', '2', '5', 'seen in game']])
        ents, notes = self.ents(), []
        B.add_crafted(ents)
        B.apply_counts(ents, notes)
        ab = ents['103000009']
        self.assertEqual(ab['mods'][0]['L'][1], [2, 40000, 'D', 28800, {'ss': 8}])
        self.assertNotIn('__proto__', ents)
        self.assertTrue(any('defense id' in e for e in B.P.errors))
        self.assertEqual(ents['1000008']['cnt']['2'], 5)


@unittest.skipUnless(os.path.exists(B.SOURCE), 'no data/source.json')
class RealData(unittest.TestCase):
    def test_rebuild_matches_db_json(self):
        src = B.load_source()
        folder = os.path.join(B.CACHE, src['commit'])
        if not all(os.path.isfile(os.path.join(folder, f + '.json')) for f in B.FILES):
            self.skipTest('ClashKing files not cached; run python3 tools/build_db.py once')
        B.P = B.Problems()
        B.MANUAL = os.path.join(ROOT, 'data', 'manual')
        raw_, _ = B.get_files(src['commit'], src['files'], folder)
        db = B.build(src, raw_)
        with open(B.OUT) as fh:
            old = json.load(fh)
        self.assertEqual(json.dumps(db, sort_keys=True), json.dumps(old, sort_keys=True),
                         'data/db.json is out of date: run python3 tools/build_db.py')


if __name__ == '__main__':
    unittest.main(verbosity=1)
