#!/usr/bin/env python3
"""Build the single-file app (index.html at the repo root) from src/ and data/.

Usage:  python3 tools/build.py            # writes ./index.html
        python3 tools/build.py --bump     # also bumps VERSION in sw.js so installed apps update
"""
import glob, json, os, re, sys, datetime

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

t = rd('src/index.tpl.html')
t = t.replace('<title>Clash Planner</title>', '<title>Clash Planner</title>\n' + head)
t = t.replace('</body>', sw_reg)
t = t.replace('/*CSS*/', rd('src/style.css'))
t = t.replace('/*DB*/', js_json(rd('data/db.json')))
t = t.replace('/*EQ*/', js_json(rd('data/equipment.json')))
t = t.replace('/*SEED*/', js_json(json.dumps(seed, separators=(',', ':'))))
t = t.replace('/*CORE*/', joined('core', CORE_HEAD, CORE_TAIL)).replace('/*UI*/', joined('ui', UI_HEAD, UI_TAIL))
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(t)
print('index.html', len(t) // 1024, 'KB')

if '--bump' in sys.argv:
    p = os.path.join(ROOT, 'sw.js'); s = open(p, encoding='utf-8').read()
    v = 'cp-' + datetime.datetime.now().strftime('%Y-%m-%d-%H%M')
    # either quote style (sw.js is formatted by Prettier); fail loudly rather than silently not bumping
    s, n = re.subn(r"const VERSION = (['\"])[^'\"]*\1;", 'const VERSION = "' + v + '";', s)
    if n != 1: sys.exit('sw.js: VERSION line not found, cache not bumped')
    open(p, 'w', encoding='utf-8').write(s); print('sw.js VERSION', v)
