#!/usr/bin/env python3
"""Build data/db.json from ClashKing's static game data plus the hand-kept tables in data/manual/.

Usage:
  python3 tools/build_db.py            # build from the pinned ClashKing commit (data/source.json)
  python3 tools/build_db.py --update   # pin ClashKing's newest commit, then build (after a game update)
  python3 tools/build_db.py --check    # rebuild in memory; exit 1 if data/db.json is out of date
  python3 tools/build_db.py --src DIR  # read the ClashKing files from DIR instead of downloading them

Source: https://github.com/ClashKingInc/ClashKingAssets (assets/static_data/*.json), generated from the game's own
data files. Files are fetched from one pinned commit and checked against the SHA-256 hashes in data/source.json, so a
build is repeatable and a changed or tampered file stops it. Downloads are cached in ~/.cache/clash-planner.

Everything downloaded is treated as untrusted: strict JSON (no NaN, no duplicate keys, no __proto__/constructor/
prototype keys), size limits, and every value used is type- and range-checked. The finished database is checked again
before it is written. Problems are listed all at once and nothing is written.

Each build that changes data/db.json writes data/db-changes.txt: what changed, item by item, in plain words.

Level numbering (worked out against the old database, see data/manual/README.md):
- buildings, traps, helpers: ClashKing's level N holds the cost and time to reach level N, like ours.
- troops, spells, heroes, pets, equipment, guardians: level N holds the cost and time to go from N to N+1, so our
  level N takes them from ClashKing's level N-1. Requirements are for level N in both.
- Builder Base troops and heroes are numbered from 1 in ClashKing but on the game's shared scale in the export
  (all troops end at 20, heroes at 35), so they are shifted up to end at the highest level in their group.
"""
import argparse, csv, hashlib, io, json, os, re, sys, urllib.error, urllib.request
from decimal import Decimal, InvalidOperation

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'db.json')
SOURCE = os.path.join(DATA, 'source.json')
CHANGES = os.path.join(DATA, 'db-changes.txt')
MANUAL = os.path.join(DATA, 'manual')
REPO = 'ClashKingInc/ClashKingAssets'
RAW = 'https://raw.githubusercontent.com/%s/%s/assets/static_data/%s.json'
API = 'https://api.github.com/repos/%s/commits/main'
FILES = ['buildings', 'traps', 'troops', 'spells', 'heroes', 'pets', 'equipment', 'guardians', 'helpers']
MAX_BYTES = 8 * 1024 * 1024
CACHE = os.environ.get('CP_CACHE') or os.path.join(os.path.expanduser('~'), '.cache', 'clash-planner', 'clashking')

DAY = 86400
RES = {'Gold': 'G', 'Elixir': 'E', 'Dark Elixir': 'D', 'Builder Gold': 'BG', 'Builder Elixir': 'BE', 'Gems': 'GM',
       'Ore': 'O', 'Season Challenge Points': 'SCP'}
RES_NAME = {v: k for k, v in RES.items()}
RES_NAME.update({'GE': 'Gold or Elixir', 'BGE': 'Builder Gold or Builder Elixir'})
RES_CODES = set(RES_NAME) | {''}
REQ = ('t', 'l', 'h', 'p', 's', 'b', 'sl')
REQ_NAME = {'t': 'town hall', 'l': 'lab', 'h': 'hero hall', 'p': 'pet house', 's': 'blacksmith', 'b': 'builder hall',
            'sl': 'star lab'}
CATS = {'army', 'defense', 'resource', 'trap', 'wall', 'townhall', 'other', 'troop', 'spell', 'siege', 'hero', 'pet',
        'equipment', 'guardian', 'helper', 'squad', 'crafted'}
BAD_KEYS = {'__proto__', 'constructor', 'prototype'}
# IDs the app looks up directly (ID in src/core/00-base.js).
NEEDED = {'1000001': 'Town Hall', '1000007': 'Laboratory', '1000071': 'Hero Hall', '1000068': 'Pet House',
          '1000070': 'Blacksmith', '1000034': 'Builder Hall', '1000046': 'Star Laboratory', '1000015': "Builder's Hut",
          '1000064': "B.O.B's Hut", '1000010': 'Wall', '1000005': 'Gold Storage', '1000003': 'Elixir Storage',
          '1000024': 'Dark Elixir Storage', '1000097': 'Crafting Station'}

BUILDING_TYPE = {'Defense': 'defense', 'Army': 'army', 'Resource': 'resource', 'Wall': 'wall', 'Town Hall': 'townhall',
                 'BB Builder Hall': 'townhall', 'Worker': 'other', 'Worker2': 'other', 'Helper': 'other'}
# Buildings whose category the app had before ClashKing; kept so grouping and the "not built yet" list don't move.
CAT_BY_ID = {1000014: 'resource', 1000015: 'defense', 1000039: 'other', 1000051: 'defense', 1000064: 'other',
             1000078: 'defense', 1000093: 'other'}
# ClashKing gives these buildings their hero's name; names must be unique within a village.
NAME_BY_ID = {1000053: 'Battle Machine Altar', 1000080: 'Battle Copter Altar'}
TROOP_HOME = {'Barracks': 'troop', 'Dark Barracks': 'troop', 'Workshop': 'siege', 'Squad Barracks': 'squad'}
SHIFT = {'buildings': 0, 'traps': 0, 'helpers': 0, 'troops': 1, 'spells': 1, 'heroes': 1, 'pets': 1, 'equipment': 1,
         'guardians': 1}
LIMIT = {'cost': 2_000_000_000, 'ore': 1_000_000, 'secs': 90 * DAY, 'level': 300, 'req': 60, 'count': 1000}


class Problems:
    def __init__(self):
        self.errors, self.warnings = [], []

    def err(self, msg):
        self.errors.append(msg)

    def warn(self, msg):
        self.warnings.append(msg)

    def stop_if_any(self, stage):
        if not self.errors:
            return
        print('\n%s: %d problem%s, nothing written:' % (stage, len(self.errors), '' if len(self.errors) == 1 else 's'),
              file=sys.stderr)
        for m in self.errors[:200]:
            print('  - ' + m, file=sys.stderr)
        if len(self.errors) > 200:
            print('  … and %d more' % (len(self.errors) - 200), file=sys.stderr)
        sys.exit(1)


P = Problems()


def die(msg):
    print('build_db: ' + msg, file=sys.stderr)
    sys.exit(1)


# ---------- Download, cache and verify ----------

def fetch(url):
    if not (url.startswith('https://raw.githubusercontent.com/') or url.startswith('https://api.github.com/')):
        die('refusing to fetch ' + url)
    req = urllib.request.Request(url, headers={'User-Agent': 'clash-planner-build', 'Accept': 'application/json'})
    last = None
    for _ in range(3):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                data = r.read(MAX_BYTES + 1)
            if len(data) > MAX_BYTES:
                die('%s is larger than %d MB' % (url, MAX_BYTES // 2 ** 20))
            return data
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            last = e
    die('could not download %s: %s' % (url, last))


def strict_json(data, where):
    def pairs(kv):
        d = {}
        for k, v in kv:
            if k in BAD_KEYS:
                raise ValueError('forbidden key %r' % k)
            if k in d:
                raise ValueError('duplicate key %r' % k)
            d[k] = v
        return d

    def nope(x):
        raise ValueError('non-standard number %s' % x)

    try:
        return json.loads(data.decode('utf-8'), object_pairs_hook=pairs, parse_constant=nope)
    except (UnicodeDecodeError, ValueError) as e:
        die('%s is not valid JSON: %s' % (where, e))


def sha256(b):
    return hashlib.sha256(b).hexdigest()


def read_bytes(p):
    with open(p, 'rb') as f:
        return f.read()


def write_bytes(p, b):
    with open(p, 'wb') as f:
        f.write(b)


def load_source():
    if not os.path.exists(SOURCE):
        die('data/source.json is missing: run with --update to pin a ClashKing commit')
    s = strict_json(read_bytes(SOURCE), 'data/source.json')
    if not re.fullmatch(r'[0-9a-f]{40}', str(s.get('commit', ''))):
        die('data/source.json: commit must be a 40-character hash')
    if sorted(s.get('files', {})) != sorted(f + '.json' for f in FILES):
        die('data/source.json: files must list exactly ' + ', '.join(f + '.json' for f in FILES))
    return s


def get_files(commit, hashes, src_dir):
    """Return {name: parsed JSON}. With hashes, each file must match; without (on --update), hashes are returned."""
    raw, got = {}, {}
    for name in FILES:
        fn = name + '.json'
        if src_dir:
            p = os.path.join(src_dir, fn)
            if not os.path.isfile(p):
                die('%s not found' % p)
            if os.path.getsize(p) > MAX_BYTES:
                die('%s is too large' % p)
            b = read_bytes(p)
        else:
            cp = os.path.join(CACHE, commit, fn)
            b = read_bytes(cp) if os.path.isfile(cp) else None
            if b is not None and hashes and sha256(b) != hashes[fn]:
                b = None  # stale or damaged cache: download again
            if b is None:
                print('downloading %s @ %s' % (fn, commit[:7]))
                b = fetch(RAW % (REPO, commit, name))
                try:
                    os.makedirs(os.path.dirname(cp), exist_ok=True)
                    write_bytes(cp, b)
                except OSError:
                    pass  # cache is optional
        h = sha256(b)
        if hashes and h != hashes[fn]:
            die('%s does not match the hash pinned in data/source.json (expected %s…, got %s…). '
                'If ClashKing changed it on purpose, run --update.' % (fn, hashes[fn][:12], h[:12]))
        got[fn] = h
        raw[name] = strict_json(b, fn)
    return raw, got


# ---------- Value checks for downloaded data ----------

def num(v, lo, hi, where, none_ok=False):
    if v is None and none_ok:
        return None
    if isinstance(v, bool) or not isinstance(v, int) or not lo <= v <= hi:
        P.err('%s: expected a whole number %d–%d, got %r' % (where, lo, hi, v))
        return None
    return v


def text(v, where, maxlen=80):
    if not isinstance(v, str) or not v.strip() or len(v) > maxlen or re.search(r'[\x00-\x1f<>]', v):
        P.err('%s: bad name %r' % (where, v))
        return None
    return v


def slugify(name):
    s = re.sub(r"['’.]", '', name.lower())
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def res_code(name, where):
    if name not in RES:
        P.err('%s: unknown resource %r' % (where, name))
        return ''
    return RES[name]


# ---------- Convert ClashKing to our format ----------

def items_of(raw, name):
    d = raw[name]
    if not isinstance(d, dict) or not isinstance(d.get('items'), list):
        P.err('%s.json: expected {"items": [...]}' % name)
        return []
    out = []
    for i, x in enumerate(d['items']):
        if not isinstance(x, dict) or not isinstance(x.get('levels', []), list):
            P.err('%s.json item %d: not an object with levels' % (name, i))
            continue
        out.append(x)
    return out


def category(fname, x):
    if fname == 'buildings':
        if x['_id'] in CAT_BY_ID:
            return CAT_BY_ID[x['_id']]
        if x.get('type') not in BUILDING_TYPE:
            P.err('building %s: unknown type %r' % (x.get('name'), x.get('type')))
            return None
        return BUILDING_TYPE[x['type']]
    if fname == 'troops':
        if x.get('village') == 'builderBase':
            return 'troop'
        pb = x.get('production_building')
        if pb not in TROOP_HOME:
            P.err('troop %s: unknown production building %r' % (x.get('name'), pb))
            return None
        return TROOP_HOME[pb]
    return {'traps': 'trap', 'spells': 'spell', 'heroes': 'hero', 'pets': 'pet', 'equipment': 'equipment',
            'guardians': 'guardian', 'helpers': 'helper'}[fname]


def level_cost(l, where, fname):
    c = l.get('upgrade_cost', l.get('build_cost'))
    if fname == 'equipment':
        if not isinstance(c, dict):
            P.err(where + ': ore cost missing')
            return None
        return [num(c.get(k, 0), 0, LIMIT['ore'], where + ' ' + k) for k in ('shiny_ore', 'glowy_ore', 'starry_ore')]
    return num(c, 0, LIMIT['cost'], where + ' cost', none_ok=True)


def level_time(l, where, fname):
    if fname in ('helpers', 'equipment'):
        return 0  # helpers and hero equipment level up instantly; ClashKing has no time for them
    t = l.get('upgrade_time', l.get('build_time'))
    return num(t, 0, LIMIT['secs'], where + ' time', none_ok=True)


def level_req(l, where, bb):
    keys = {'required_townhall': 'b' if bb else 't', 'required_lab_level': 'sl' if bb else 'l',
            'required_hero_tavern_level': 'h', 'required_pet_house_level': 'p', 'required_blacksmith_level': 's'}
    r = {}
    for ck, ours in keys.items():
        v = l.get(ck)
        if v is not None:
            v = num(v, 0, LIMIT['req'], '%s %s' % (where, ck))
            if v is not None:
                r[ours] = v
    return r


def convert(raw):
    ents, order, bld = {}, [], {}
    groups = {}  # (fname, 'b') -> items, for the Builder Base offset
    for fname in FILES:
        for x in items_of(raw, fname):
            if x.get('super_troop') or x.get('is_seasonal'):
                continue
            groups.setdefault((fname, x.get('village')), []).append(x)
    top = {}
    for key in (('troops', 'builderBase'), ('heroes', 'builderBase')):
        top[key] = max((len(x.get('levels') or []) for x in groups.get(key, [])), default=0)

    for fname in FILES:
        for x in items_of(raw, fname):
            if x.get('super_troop') or x.get('is_seasonal'):
                continue
            iid = num(x.get('_id'), 1, 999_999_999, '%s.json _id' % fname)
            name = text(x.get('name'), '%s.json %s' % (fname, iid))
            if iid is None or name is None:
                continue
            if fname == 'buildings' and iid in NAME_BY_ID:
                name = NAME_BY_ID[iid]
            vil = x.get('village', 'home')
            if vil not in ('home', 'builderBase'):
                P.err('%s: unknown village %r' % (name, vil))
                continue
            v = 'b' if vil == 'builderBase' else 'h'
            c = category(fname, x)
            if c is None:
                continue
            key = str(iid)
            if key in ents:
                if ents[key]['v'] == v:
                    P.err('%s: id %s appears twice' % (name, key))
                    continue
                key += ':' + v
            e = {'id': iid if key == str(iid) else key, 'n': name, 'v': v, 'c': c, 'slug': slugify(name)}
            if fname == 'equipment':
                hero = text(x.get('hero'), name + ' hero')
                e['hero'] = slugify(hero) if hero else None
                e['rar'] = x.get('rarity') if x.get('rarity') in ('Common', 'Epic') else None
                if e['rar'] is None:
                    P.err('%s: unknown rarity %r' % (name, x.get('rarity')))
            base_res = x.get('upgrade_resource')
            res = res_code(base_res, name) if base_res is not None else ''
            if fname == 'equipment':
                res = 'O'
            levels = x.get('levels') or []
            nums = [l.get('level') if isinstance(l, dict) else None for l in levels]
            if nums != list(range(1, len(levels) + 1)):
                P.err('%s: levels are not numbered 1, 2, 3, … (%s)' % (name, nums[:8]))
                continue
            off = top.get((fname, vil), len(levels)) - len(levels) if v == 'b' and fname in ('troops', 'heroes') else 0
            sh = SHIFT[fname]
            L, sc = [], []
            for i, l in enumerate(levels):
                where = '%s L%d' % (name, l['level'])
                src = levels[i - sh] if i - sh >= 0 else None
                cost = level_cost(src, where, fname) if src is not None else ([0, 0, 0] if fname == 'equipment' else 0)
                secs = level_time(src, where, fname) if src is not None else 0
                r = res
                alt = l.get('alt_upgrade_resource')
                if alt:
                    pair = (base_res, alt)
                    r = {('Gold', 'Elixir'): 'GE', ('Builder Gold', 'Builder Elixir'): 'BGE'}.get(pair)
                    if r is None:
                        P.err('%s: unknown resource pair %r' % (where, pair))
                        r = res
                L.append([l['level'] + off, cost, r, secs, level_req(l, where, v == 'b')])
                if l.get('supercharge'):
                    s = l['supercharge']
                    if not isinstance(s, dict) or not isinstance(s.get('levels'), list):
                        P.err(where + ': bad supercharge')
                        continue
                    sr = res_code(s.get('upgrade_resource'), where + ' supercharge')
                    st = num(s.get('required_townhall'), 1, LIMIT['req'], where + ' supercharge town hall')
                    for j, q in enumerate(s['levels']):
                        w = '%s supercharge %d' % (name, j + 1)
                        if not isinstance(q, dict) or q.get('level') != j + 1:
                            P.err(w + ': levels are not numbered 1, 2, …')
                            break
                        sc.append([j + 1, num(q.get('build_cost'), 0, LIMIT['cost'], w + ' cost', True), sr,
                                   num(q.get('build_time'), 0, LIMIT['secs'], w + ' time', True), {'t': st}])
            if fname == 'buildings':
                bld[(name if iid not in NAME_BY_ID else x['name'], vil)] = x
            if key in ('1000001', '1000034'):
                for r in L:  # a hall level needing the hall below it is implied; the app treats halls on their own
                    r[4].pop('b' if v == 'b' else 't', None)
            if L:
                unlock_floor(fname, x, L, v, vil, bld, name)
            e['L'] = L
            if sc:
                e['sc'] = sc
            ents[key] = e
            order.append((fname, key, x))
    return ents, order


def unlock_floor(fname, x, L, v, vil, bld, name):
    """Level 1 needs at least what unlocks it: the production building level (Spell Factory 10 for the Heroic Spell,
    so Town Hall 17) or the Blacksmith / Pet House level. ClashKing's own level 1 says Town Hall 3 for most spells."""
    pl = x.get('production_building_level')
    if pl is None:
        return
    pl = num(pl, 1, LIMIT['req'], name + ' production building level')
    if pl is None:
        return
    req = L[0][4]
    if fname == 'equipment':
        req['s'] = max(req.get('s', 0), pl)
    elif fname == 'pets':
        req['p'] = max(req.get('p', 0), pl)
    elif fname in ('troops', 'spells'):
        b = bld.get((x.get('production_building'), vil))
        if not b or pl > len(b['levels']):
            P.err('%s: unlocked by %s level %s, which is not in the data' % (name, x.get('production_building'), pl))
            return
        need = b['levels'][pl - 1].get('required_townhall')
        k = 'b' if v == 'b' else 't'
        if isinstance(need, int) and need > req.get(k, 0):
            req[k] = need


def hall_counts(ents, order):
    """Copies per Town Hall / Builder Hall level, from each hall level's 'unlocks', then what merges take away."""
    by_hall = {'h': '1000001', 'b': '1000034'}
    xs = {key: x for fname, key, x in order}
    for v, hid in by_hall.items():
        hall = xs.get(hid)
        if not hall:
            P.err('hall %s missing, counts cannot be worked out' % hid)
            continue
        run, cnt = {}, {}
        for l in hall['levels']:
            for u in l.get('unlocks') or []:
                uid = str(u.get('_id'))
                q = num(u.get('quantity'), 0, LIMIT['count'], 'hall %s L%s unlocks %s' % (hid, l['level'], uid))
                if q is not None:
                    run[uid] = run.get(uid, 0) + q
            for uid, q in run.items():
                cnt.setdefault(uid, {})[str(l['level'])] = q
        top = len(hall['levels'])
        for uid, m in cnt.items():
            key = uid if uid in ents and ents[uid]['v'] == v else uid + ':' + v
            if key not in ents:
                continue  # decorations and the like
            ents[key]['cnt'] = {str(t): m.get(str(t), 0) for t in range(1, top + 1)}
    th_top = len(xs['1000001']['levels']) if '1000001' in xs else 0
    # Guardians aren't in the unlock lists: one each from the Town Hall that unlocks it.
    for e in ents.values():
        if e['c'] == 'guardian' and e['L']:
            t0 = e['L'][0][4].get('t')
            if t0:
                e['cnt'] = {str(t): int(t >= t0) for t in range(1, th_top + 1)}
    # Merges: a building whose level 1 needs others (Ricochet Cannon takes two Cannons) leaves fewer of them.
    take = {}  # key -> {hall: n}
    for fname, key, x in order:
        if fname != 'buildings':
            continue
        for l in x['levels']:
            mr = l.get('merge_requirement')
            if not mr:
                continue
            for m in mr:
                mid = str(m.get('_id'))
                if mid not in ents:
                    P.err('%s: merges unknown building %s' % (x['name'], mid))
                    continue
                if key == '1000001':  # the Town Hall itself takes it in at that level
                    per = {t: 1 for t in range(l['level'], th_top + 1)}
                elif l['level'] == 1 and ents[key].get('cnt'):
                    per = {int(t): n for t, n in ents[key]['cnt'].items()}
                else:
                    P.warn('%s L%d merges %s: not counted' % (x['name'], l['level'], m.get('name')))
                    continue
                tk = take.setdefault(mid, {})
                for t, n in per.items():
                    tk[t] = tk.get(t, 0) + n
    for mid, tk in take.items():
        e = ents[mid]
        cm = {}
        for t, n in sorted(tk.items()):
            have = (e.get('cnt') or {}).get(str(t))
            if have is None or n == 0:
                continue
            if n > have:
                P.warn('%s: merges at hall %d take %d of %d' % (e['n'], t, n, have))
            cm[str(t)] = max(0, have - n)
        if cm:
            e['cntm'] = cm


# ---------- Hand-kept tables (data/manual/*.csv) ----------

def parse_num(s, where):
    s = s.strip().replace(',', '').replace('_', '')
    if s == '?':
        return None
    m = re.fullmatch(r'(\d+(?:\.\d+)?)\s*([kKmMbB]?)', s)
    if not m:
        P.err('%s: %r is not an amount (examples: 0, 2500, 500K, 18.5M, ? for unknown)' % (where, s))
        return None
    try:
        v = Decimal(m.group(1)) * {'': 1, 'k': 10 ** 3, 'm': 10 ** 6, 'b': 10 ** 9}[m.group(2).lower()]
    except InvalidOperation:
        v = Decimal('0.5')
    if v != v.to_integral_value() or v > LIMIT['cost']:
        P.err('%s: %r is not a whole amount' % (where, s))
        return None
    return int(v)


def parse_dur(s, where):
    s = s.strip().lower()
    if s == '?':
        return None
    if re.fullmatch(r'\d+', s):
        return int(s)
    parts = re.findall(r'(\d+(?:\.\d+)?)\s*([dhms])', s)
    if not parts or re.sub(r'(\d+(?:\.\d+)?)\s*([dhms])', '', s).strip():
        P.err('%s: %r is not a time (examples: 0, 45m, 4d 12h, 10.5d, ? for unknown)' % (where, s))
        return None
    v = sum(Decimal(n) * {'d': DAY, 'h': 3600, 'm': 60, 's': 1}[u] for n, u in parts)
    if v != v.to_integral_value() or v > LIMIT['secs']:
        P.err('%s: %r is not a whole number of seconds up to 90 days' % (where, s))
        return None
    return int(v)


def parse_int(s, lo, hi, where):
    if not re.fullmatch(r'\d+', s.strip()):
        P.err('%s: %r is not a whole number' % (where, s))
        return None
    return num(int(s), lo, hi, where)


def parse_res(s, where):
    s = s.strip()
    if s in RES:
        return RES[s]
    for code, name in RES_NAME.items():
        if s.lower() in (name.lower(), code.lower()):
            return code
    P.err('%s: unknown resource %r (use %s)' % (where, s, ', '.join(sorted(RES_NAME.values()))))
    return None


def read_csv(name, cols, required):
    p = os.path.join(MANUAL, name)
    if not os.path.exists(p):
        return []
    with open(p, encoding='utf-8-sig', newline='') as f:
        rows = list(csv.reader(f))
    if not rows:
        return []
    head = [h.strip().lower() for h in rows[0]]
    unknown = [h for h in head if h and h not in cols]
    if unknown:
        P.err('data/manual/%s: unknown column%s %s (allowed: %s)' % (
            name, 's' if len(unknown) > 1 else '', ', '.join(unknown), ', '.join(cols)))
    missing = [c for c in required if c not in head]
    if missing:
        P.err('data/manual/%s: missing column %s' % (name, ', '.join(missing)))
        return []
    out = []
    for n, r in enumerate(rows[1:], start=2):
        if not any(c.strip() for c in r) or r[0].strip().startswith('#'):
            continue
        if len(r) > len(head) and any(c.strip() for c in r[len(head):]):
            P.err('data/manual/%s line %d: more cells than columns (a comma inside a value needs quotes)' % (name, n))
        d = {head[i]: (r[i].strip() if i < len(r) else '') for i in range(len(head)) if head[i]}
        d['_where'] = 'data/manual/%s line %d' % (name, n)
        out.append(d)
    return out


def find(ents, name, village, where):
    v = {'home': 'h', 'builder': 'b', '': 'h'}.get(village.strip().lower())
    if v is None:
        P.err('%s: village must be home or builder, not %r' % (where, village))
        return None
    hits = [e for e in ents.values() if e['n'].lower() == name.strip().lower() and e['v'] == v]
    if len(hits) != 1:
        P.err('%s: %s %r in the %s village' % (where, 'no item called' if not hits else 'more than one',
                                                name, 'home' if v == 'h' else 'builder'))
        return None
    return hits[0]


FIX_COLS = ['name', 'village', 'level', 'cost', 'resource', 'time', 'town hall', 'lab', 'hero hall', 'pet house',
            'blacksmith', 'builder hall', 'star lab', 'note']
REQ_COL = {'town hall': 't', 'lab': 'l', 'hero hall': 'h', 'pet house': 'p', 'blacksmith': 's', 'builder hall': 'b',
           'star lab': 'sl'}


def apply_fixes(ents, notes):
    for d in read_csv('fixes.csv', FIX_COLS, ['name', 'level']):
        w = d['_where']
        e = find(ents, d['name'], d.get('village', ''), w)
        lvl = parse_int(d['level'], 1, LIMIT['level'], w + ' level')
        if not e or lvl is None:
            continue
        if e['c'] == 'equipment' and d.get('cost'):
            P.err(w + ': ore costs are not editable here')
            continue
        row = next((r for r in e['L'] if r[0] == lvl), None)
        new = row is None
        if new:
            if not d.get('resource') and not e['L']:
                P.err(w + ': a new level needs a resource')
                continue
            row = [lvl, None, e['L'][-1][2] if e['L'] else '', None, {}]
        same = []
        if d.get('cost'):
            v = parse_num(d['cost'], w + ' cost')
            same.append(v == row[1])
            row[1] = v
        if d.get('resource'):
            v = parse_res(d['resource'], w + ' resource')
            if v is not None:
                same.append(v == row[2])
                row[2] = v
        if d.get('time'):
            v = parse_dur(d['time'], w + ' time')
            same.append(v == row[3])
            row[3] = v
        for col, k in REQ_COL.items():
            s = d.get(col, '')
            if s == '-':
                same.append(k not in row[4])
                row[4].pop(k, None)
            elif s:
                v = parse_int(s, 0, LIMIT['req'], '%s %s' % (w, col))
                if v is not None:
                    same.append(row[4].get(k) == v)
                    row[4][k] = v
        if not same:
            P.err(w + ': nothing to change (fill in cost, resource, time or a requirement)')
        elif not new and all(same):
            P.warn('%s: %s L%d already has these values; the fix can go' % (w, e['n'], lvl))
        if new:
            e['L'].append(row)
            e['L'].sort(key=lambda r: r[0])
        if d.get('note'):
            notes.append('%s level %d: %s' % (e['n'], lvl, d['note']))


def apply_counts(ents, notes):
    for d in read_csv('counts.csv', ['name', 'village', 'hall', 'count', 'note'], ['name', 'hall', 'count']):
        w = d['_where']
        e = find(ents, d['name'], d.get('village', ''), w)
        hall = parse_int(d['hall'], 1, LIMIT['req'], w + ' hall')
        n = parse_int(d['count'], 0, LIMIT['count'], w + ' count')
        if not e or hall is None or n is None:
            continue
        c = e.setdefault('cnt', {})
        if c.get(str(hall)) == n:
            P.warn('%s: %s at hall %d is already %d; the fix can go' % (w, e['n'], hall, n))
        c[str(hall)] = n
        if d.get('note'):
            notes.append('%s count at hall %d: %s' % (e['n'], hall, d['note']))


CRAFT_COLS = ['defense', 'defense id', 'phase', 'current', 'module', 'module id', 'level', 'cost', 'resource', 'time',
              'sparky stones']


def add_crafted(ents):
    for d in read_csv('crafted.csv', CRAFT_COLS, CRAFT_COLS):
        w = d['_where']
        did = d['defense id']
        if not re.fullmatch(r'\d{1,9}|[a-z0-9-]{1,40}', did) or did in BAD_KEYS:
            P.err('%s: defense id must be a number or lower-case-words, got %r' % (w, did))
            continue
        name = text(d['defense'], w + ' defense')
        if not name:
            continue
        e = ents.get(did)
        if e is None:
            if any(x['n'] == name and x['v'] == 'h' for x in ents.values()):
                P.err('%s: %s is already in the database' % (w, name))
                continue
            phase = parse_int(d['phase'], 0, 99, w + ' phase')
            if d['current'].lower() not in ('yes', 'no'):
                P.err(w + ': current must be yes or no')
            e = ents[did] = {'id': int(did) if did.isdigit() else did, 'n': name, 'v': 'h', 'c': 'crafted',
                             'slug': slugify(name), 'L': [], 'phase': phase, 'cur': d['current'].lower() == 'yes',
                             'mods': []}
        elif e['c'] != 'crafted' or e['n'] != name:
            P.err('%s: defense id %s is %s' % (w, did, e['n']))
            continue
        mname = text(d['module'], w + ' module')
        mid = d['module id']
        if mid and not re.fullmatch(r'\d{1,9}', mid):
            P.err(w + ': module id must be a number or empty')
            continue
        mid = int(mid) if mid else None
        mod = next((m for m in e['mods'] if m['n'] == mname), None)
        if mod is None:
            mod = {'id': mid, 'n': mname, 'L': []}
            e['mods'].append(mod)
        lvl = parse_int(d['level'], 1, LIMIT['level'], w + ' level')
        if mod['L'] and lvl is not None and lvl != mod['L'][-1][0] + 1:
            P.err('%s: %s %s levels must go up by one' % (w, name, mname))
        mod['L'].append([lvl, parse_num(d['cost'], w + ' cost'), parse_res(d['resource'], w + ' resource'),
                         parse_dur(d['time'], w + ' time'),
                         {'ss': parse_int(d['sparky stones'], 0, 1000, w + ' sparky stones')}])


def add_capacity(ents):
    for d in read_csv('capacity.csv', ['name', 'level', 'gold', 'elixir', 'dark elixir'], ['name', 'level']):
        w = d['_where']
        e = find(ents, d['name'], 'home', w)
        lvl = parse_int(d['level'], 1, LIMIT['level'], w + ' level')
        if not e or lvl is None:
            continue
        vals = {k: parse_num(d[k], '%s %s' % (w, k)) for k in ('gold', 'elixir', 'dark elixir') if d.get(k)}
        if e['id'] == 1000001:
            e.setdefault('stor', {})[str(lvl)] = {'gold': vals.get('gold', 0), 'elixir': vals.get('elixir', 0),
                                                  'darkElixir': vals.get('dark elixir', 0)}
        elif len(vals) == 1:
            e.setdefault('cap', {})[str(lvl)] = list(vals.values())[0]
        else:
            P.err(w + ': a storage has one capacity (only the Town Hall has three)')


def add_rings(ents):
    for d in read_csv('wall-rings.csv', ['village', 'level', 'rings'], ['village', 'level', 'rings']):
        w = d['_where']
        e = find(ents, 'Wall', d['village'], w)
        lvl = parse_int(d['level'], 1, LIMIT['level'], w + ' level')
        n = parse_int(d['rings'], 0, 1000, w + ' rings')
        if e and lvl is not None and n is not None:
            e.setdefault('wr', {})[str(lvl)] = n


def manual_hash():
    h = hashlib.sha256()
    for f in sorted(os.listdir(MANUAL)) if os.path.isdir(MANUAL) else []:
        if f.endswith('.csv'):
            h.update(f.encode() + b'\0' + read_bytes(os.path.join(MANUAL, f)) + b'\0')
    return h.hexdigest()


# ---------- Check the finished database ----------

def check_db(db):
    def bad_keys(o, path):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in BAD_KEYS:
                    P.err('%s: forbidden key %s' % (path, k))
                bad_keys(v, path + '.' + k)
        elif isinstance(o, list):
            for i, v in enumerate(o):
                bad_keys(v, '%s[%d]' % (path, i))

    def row_ok(r, where, ore):
        if not isinstance(r, list) or len(r) != 5:
            P.err(where + ': a level must be [level, cost, resource, seconds, requirements]')
            return False
        lv, cost, res, secs, req = r
        num(lv, 1, LIMIT['level'], where + ' level')
        if ore:
            if not (isinstance(cost, list) and len(cost) == 3 and all(isinstance(c, int) and c >= 0 for c in cost)):
                P.err(where + ': ore cost must be [shiny, glowy, starry]')
        elif cost is not None:
            num(cost, 0, LIMIT['cost'], where + ' cost')
        if res not in RES_CODES:
            P.err('%s: unknown resource code %r' % (where, res))
        if secs is not None:
            num(secs, 0, LIMIT['secs'], where + ' seconds')
        if not isinstance(req, dict):
            P.err(where + ': requirements must be an object')
        else:
            for k, v in req.items():
                if k not in REQ and k != 'ss':
                    P.err('%s: unknown requirement %s' % (where, k))
                num(v, 0, 1000 if k == 'ss' else LIMIT['req'], '%s requirement %s' % (where, k))
        return True

    def levels_ok(L, where, ore=False):
        prev = 0
        for r in L:
            if row_ok(r, where, ore) and isinstance(r[0], int):
                if r[0] <= prev:
                    P.err('%s: levels out of order at %s' % (where, r[0]))
                prev = r[0]

    bad_keys(db, 'db')
    ents = db.get('e')
    if not isinstance(ents, dict) or len(ents) < 100:
        P.err('db.e: expected the item table')
        return
    names = {}
    heroes = {e.get('slug') for e in ents.values() if e.get('c') == 'hero' and e.get('v') == 'h'}
    for k, e in ents.items():
        w = 'db %s (%s)' % (k, e.get('n'))
        if str(e.get('id')) != k.split(':')[0] and str(e.get('id')) != k:
            P.err(w + ': key and id differ')
        text(e.get('n'), w)
        if e.get('v') not in ('h', 'b'):
            P.err(w + ': village must be h or b')
        if e.get('c') not in CATS:
            P.err('%s: unknown category %r' % (w, e.get('c')))
        nk = (str(e.get('n')).lower(), e.get('v'))
        if nk in names:
            P.err('%s: same name as %s in the same village' % (w, names[nk]))
        names[nk] = k
        if not isinstance(e.get('L'), list):
            P.err(w + ': L must be a list')
            continue
        if not e['L'] and e.get('c') != 'crafted':
            P.err(w + ': has no levels')
        levels_ok(e['L'], w, e.get('c') == 'equipment')
        levels_ok(e.get('sc', []), w + ' supercharge')
        for m in e.get('mods', []):
            levels_ok(m.get('L', []), '%s %s' % (w, m.get('n')))
        for f in ('cnt', 'cntm'):
            for t, n in (e.get(f) or {}).items():
                if not re.fullmatch(r'\d{1,2}', t):
                    P.err('%s %s: hall %r' % (w, f, t))
                num(n, 0, LIMIT['count'], '%s %s[%s]' % (w, f, t))
        if e.get('c') == 'equipment' and e.get('hero') not in heroes:
            P.err('%s: hero %r is not a home village hero' % (w, e.get('hero')))
    for k, n in NEEDED.items():
        if k not in ents:
            P.err('db: %s (%s) is missing; the app looks it up by id' % (n, k))


# ---------- Change report ----------

def fnum(n):
    if n is None:
        return '?'
    if isinstance(n, list):
        return '/'.join(fnum(x) for x in n) + ' ore'
    for div, suf in ((10 ** 9, 'B'), (10 ** 6, 'M'), (10 ** 3, 'K')):
        if n >= div and n * 100 % div == 0:
            return ('%.2f' % (n / div)).rstrip('0').rstrip('.') + suf
    return str(n)


def fdur(s):
    if s is None:
        return '?'
    if s == 0:
        return '0'
    out = []
    for div, u in ((DAY, 'd'), (3600, 'h'), (60, 'm'), (1, 's')):
        if s >= div:
            out.append('%d%s' % (s // div, u))
            s %= div
    return ' '.join(out)


def freq(r):
    return ', '.join('%s %d' % (REQ_NAME.get(k, k), v) for k, v in sorted(r.items())) or 'none'


def report(old, new, src_from, src_to):
    oe, ne = old.get('e', {}), new['e']
    lines, added, removed, changed = [], [], [], []

    def label(e):
        return '%s (%s, %s)' % (e['n'], 'home' if e['v'] == 'h' else 'builder', e['c'])

    def rows(L):
        return {r[0]: r for r in L or []}

    for k in sorted(set(oe) | set(ne), key=lambda k: ((ne.get(k) or oe.get(k))['v'], (ne.get(k) or oe.get(k))['n'])):
        a, b = oe.get(k), ne.get(k)
        if not a:
            added.append('+ %s: levels %d–%d' % (label(b), b['L'][0][0], b['L'][-1][0]) if b['L'] else '+ ' + label(b))
            continue
        if not b:
            removed.append('- ' + label(a))
            continue
        ch = []
        if a['n'] != b['n']:
            ch.append('name %s → %s' % (a['n'], b['n']))
        if a['c'] != b['c']:
            ch.append('category %s → %s' % (a['c'], b['c']))
        for tag, la, lb in (('', a.get('L'), b.get('L')), ('supercharge ', a.get('sc'), b.get('sc'))):
            ra, rb = rows(la), rows(lb)
            gone = sorted(set(ra) - set(rb))
            new_l = sorted(set(rb) - set(ra))
            if gone:
                ch.append('%slevels removed: %s' % (tag, ', '.join(map(str, gone))))
            for L in new_l:
                r = rb[L]
                ch.append('%slevel %d added: %s %s, %s, needs %s' % (
                    tag, L, fnum(r[1]), RES_NAME.get(r[2], r[2]), fdur(r[3]), freq(r[4])))
            for L in sorted(set(ra) & set(rb)):
                x, y = ra[L], rb[L]
                d = []
                if x[1] != y[1]:
                    d.append('cost %s → %s' % (fnum(x[1]), fnum(y[1])))
                if x[2] != y[2]:
                    d.append('resource %s → %s' % (RES_NAME.get(x[2], x[2]), RES_NAME.get(y[2], y[2])))
                if x[3] != y[3]:
                    d.append('time %s → %s' % (fdur(x[3]), fdur(y[3])))
                if x[4] != y[4]:
                    d.append('needs %s → %s' % (freq(x[4]), freq(y[4])))
                if d:
                    ch.append('%slevel %d: %s' % (tag, L, '; '.join(d)))
        for f, what in (('cnt', 'count'), ('cntm', 'count after merges')):
            ca, cb = a.get(f) or {}, b.get(f) or {}
            z = 0 if f == 'cnt' else '-'  # the app reads a missing count as none
            diffs = ['hall %s: %s → %s' % (t, ca.get(t, z), cb.get(t, z))
                     for t in sorted(set(ca) | set(cb), key=int) if ca.get(t, z) != cb.get(t, z)]
            if diffs:
                ch.append('%s: %s' % (what, ', '.join(diffs)))
        for f, what in (('cap', 'storage capacity'), ('stor', 'Town Hall storage'), ('wr', 'wall rings'),
                        ('mods', 'crafted modules'), ('hero', 'hero'), ('rar', 'rarity'), ('phase', 'phase'),
                        ('cur', 'current')):
            if a.get(f) != b.get(f):
                ch.append(what + ' changed')
        if ch:
            changed.append(label(b) + '\n' + '\n'.join('    ' + c for c in ch))
    lines.append('Database changes: %s → %s' % (src_from or 'old database', src_to))
    lines.append('%d added, %d removed, %d changed' % (len(added), len(removed), len(changed)))
    lines.append('Generated by tools/build_db.py; review before committing. Your in-game timers win over these.')
    for title, part in (('Added', added), ('Removed', removed), ('Changed', changed)):
        if part:
            lines += ['', '== %s ==' % title] + part
    return '\n'.join(lines) + '\n', len(added) + len(removed) + len(changed)


# ---------- Main ----------

def build(src, raw):
    ents, order = convert(raw)
    P.stop_if_any('Reading ClashKing data')
    hall_counts(ents, order)
    notes = []
    apply_fixes(ents, notes)
    apply_counts(ents, notes)
    add_crafted(ents)
    add_capacity(ents)
    add_rings(ents)
    P.stop_if_any('Reading data/manual')
    keys = sorted(ents, key=lambda k: (0, int(k), '') if k.isdigit() else (1, 0, k))
    date = src.get('date', '')
    db = {
        'version': date,
        'source': 'ClashKing static data (github.com/%s @ %s, %s) + data/manual' % (REPO, src['commit'][:7], date),
        'notes': ['Costs and times come from the game\'s own data files via ClashKing. Crafted defenses, storage '
                  'capacities and wall rings are kept by hand in data/manual.'] + notes,
        'inputs': {'source': src['commit'], 'manual': manual_hash()},
        'e': {k: ents[k] for k in keys},
    }
    check_db(db)
    P.stop_if_any('Checking the finished database')
    return db


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--update', action='store_true', help="pin ClashKing's newest commit, then build")
    ap.add_argument('--check', action='store_true', help='exit 1 if data/db.json is not what a build would make')
    ap.add_argument('--src', help='read the ClashKing files from this folder')
    a = ap.parse_args()
    if a.update and a.check:
        die('--update and --check do not go together')
    if a.update:
        if a.src:
            die('--update downloads; use it without --src')
        info = strict_json(fetch(API % REPO), 'GitHub commit info')
        commit = info.get('sha') if isinstance(info, dict) else None
        if not isinstance(commit, str) or not re.fullmatch(r'[0-9a-f]{40}', commit):
            die('GitHub did not return a commit hash')
        date = str(((info.get('commit') or {}).get('committer') or {}).get('date', ''))[:10]
        raw, hashes = get_files(commit, None, None)
        src = {'repo': REPO, 'commit': commit, 'date': date, 'files': hashes}
    else:
        src = load_source()
        raw, _ = get_files(src['commit'], src['files'], a.src)
    db = build(src, raw)
    old = strict_json(read_bytes(OUT), 'data/db.json') if os.path.exists(OUT) else {}
    old_cmp = dict(old)
    if a.check:
        if json.dumps(old_cmp, sort_keys=True) != json.dumps(db, sort_keys=True):
            die('data/db.json is out of date: run python3 tools/build_db.py')
        print('data/db.json is up to date (%d items, ClashKing %s)' % (len(db['e']), src['commit'][:7]))
        return
    for w in P.warnings:
        print('warning: ' + w)
    text_, n = report(old, db, old.get('source'), db['source'])
    if a.update:
        with open(SOURCE, 'w', encoding='utf-8') as f:
            json.dump(src, f, indent=2)
            f.write('\n')
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(db, f, separators=(',', ':'))
    if n:
        with open(CHANGES, 'w', encoding='utf-8') as f:
            f.write(text_)
        print(text_.split('\n')[1] + ' (details in data/db-changes.txt)')
    else:
        print('no changes to the items')
    print('data/db.json: %d items, %d KB · run python3 tools/build.py next' % (len(db['e']), os.path.getsize(OUT) // 1024))


if __name__ == '__main__':
    main()
