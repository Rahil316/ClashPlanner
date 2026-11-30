#!/usr/bin/env python3
"""Build the single-file app (index.html at the repo root) from src/ and data/.

Usage:  python3 tools/build.py                # writes ./index.html
        python3 tools/build.py --bump         # also bumps the last number of VERSION in sw.js (0.1.4 -> 0.1.5)
        python3 tools/build.py --bump:0.2.0   # also sets VERSION in sw.js to exactly this version

VERSION in sw.js is the app version: it names the service worker cache (a new one makes installed apps update) and
is shown in Settings -> About.
"""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rd(p): return open(os.path.join(ROOT, p), encoding='utf-8').read()
def js_json(s): return s.replace('<', '\\u003c')  # safe inside <script type="application/json">

# Core and UI are split by concern into src/core/NN-name.js and src/ui/NN-name.js. Each set shares one closure, so its
# parts are joined in file-name order inside a single function. tests/load.js does the same join for Node.
CORE_HEAD = "/* Clash Planner core — pure logic, no DOM. Works in browser and Node. */\n(function (root) {\n  'use strict';\n"
CORE_TAIL = "})(typeof window !== 'undefined' ? window : this);\n"
UI_HEAD = "/* Clash Planner UI */\n(function () {\n  'use strict';\n"
UI_TAIL = '})();\n'
def joined(folder, head, tail):
    # A stray src/core.js or src/ui.js next to its folder means an edit went to the old single file; it would be ignored.
    if os.path.exists(os.path.join(ROOT, 'src', folder + '.js')):
        sys.exit('src/%s.js exists next to src/%s/: move its changes into src/%s/ and delete it.' % (folder, folder, folder))
    parts = sorted(glob.glob(os.path.join(ROOT, 'src', folder, '*.js')))
    if not parts: sys.exit('no parts in src/%s/' % folder)
    return head + ''.join(open(p, encoding='utf-8').read() for p in parts) + tail

seed = {'v': 1, 'cur': None, 'villages': {}, 'prefs': {'autoClip': False}, 'ov': {'lv': {}, 'names': {}, 'ents': {}}}
head = ('<link rel="manifest" href="manifest.json">\n<meta name="theme-color" content="#1d2027">\n'
        '<link rel="icon" type="image/png" sizes="48x48" href="icon-48.png">\n<link rel="apple-touch-icon" href="icon-192.png">\n'
        '<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n')
sw_reg = ("<script>if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) "
          "{ navigator.serviceWorker.register('sw.js').catch(function () {}); }</script>\n</body>")

# Either quote style (sw.js is formatted by Prettier). Fail loudly rather than silently not bumping.
VERSION_RE = r"const VERSION = (['\"])([^'\"]*)\1;"
SEMVER = re.compile(r'^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$')
bump = [a for a in sys.argv[1:] if a == '--bump' or a.startswith('--bump:') or a.startswith('--bump=')]
if len(bump) > 1: sys.exit('pass --bump once')
m = re.search(VERSION_RE, rd('sw.js'))
if not m: sys.exit('sw.js: VERSION line not found')
APP_VERSION = m.group(2)
if bump:
    arg = bump[0][len('--bump'):].lstrip(':=')
    if arg:
        new = arg
        if not SEMVER.match(new): sys.exit('--bump:%s is not a version like 1.2.3 (or 1.2.3-rc.1)' % new)
    else:
        cur = re.match(r'^(\d+)\.(\d+)\.(\d+)$', APP_VERSION)
        if not cur: sys.exit('sw.js VERSION "%s" is not a plain x.y.z version; set one with --bump:x.y.z' % APP_VERSION)
        new = '%s.%s.%d' % (cur.group(1), cur.group(2), int(cur.group(3)) + 1)
    p = os.path.join(ROOT, 'sw.js'); s = open(p, encoding='utf-8').read()
    s, n = re.subn(VERSION_RE, 'const VERSION = "' + new + '";', s)
    if n != 1: sys.exit('sw.js: VERSION line not found, version not bumped')
    open(p, 'w', encoding='utf-8').write(s); print('sw.js VERSION', APP_VERSION, '->', new)
    APP_VERSION = new

t = rd('src/index.tpl.html')
t = t.replace('<title>Clash Planner</title>', '<title>Clash Planner</title>\n' + head)
t = t.replace('</body>', sw_reg)
t = t.replace('/*CSS*/', rd('src/style.css'))
# The error log runs before everything else so it also catches the app failing to start (tests/test_errors.js).
err = rd('src/errors.js')
if err.count('__CP_VERSION__') != 1: sys.exit('src/errors.js: expected one __CP_VERSION__ placeholder')
if t.count('/*ERR*/') != 1: sys.exit('src/index.tpl.html: expected one /*ERR*/ placeholder')
t = t.replace('/*ERR*/', err.replace('__CP_VERSION__', APP_VERSION))
db_text = rd('data/db.json')
db_inputs = json.loads(db_text).get('inputs') or {}
src_pin = json.loads(rd('data/source.json')).get('commit')
if db_inputs.get('source') != src_pin:
    sys.exit('data/db.json was built from another ClashKing commit than data/source.json: run python3 tools/build_db.py')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_db import manual_hash
if db_inputs.get('manual') != manual_hash():
    sys.exit('data/manual/*.csv changed since data/db.json was built: run python3 tools/build_db.py')
t = t.replace('/*DB*/', js_json(db_text))
t = t.replace('/*EQ*/', js_json(rd('data/equipment.json')))
t = t.replace('/*PRIO*/', js_json(rd('data/priorities.json')))
t = t.replace('/*SEED*/', js_json(json.dumps(seed, separators=(',', ':'))))
ui = joined('ui', UI_HEAD, UI_TAIL)
if ui.count('__CP_VERSION__') != 1: sys.exit('src/ui: expected one __CP_VERSION__ placeholder')
t = t.replace('/*CORE*/', joined('core', CORE_HEAD, CORE_TAIL)).replace('/*UI*/', ui.replace('__CP_VERSION__', APP_VERSION))
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(t)
print('index.html', len(t) // 1024, 'KB', '·', APP_VERSION)
