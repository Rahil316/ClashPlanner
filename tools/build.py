#!/usr/bin/env python3
"""Build the single-file app (index.html at the repo root) from src/ and data/.

Usage:  python3 tools/build.py            # writes ./index.html
        python3 tools/build.py --bump     # also bumps VERSION in sw.js so installed apps update
"""
import json, os, re, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rd(p): return open(os.path.join(ROOT, p), encoding='utf-8').read()
def js_json(s): return s.replace('<', '\\u003c')  # safe inside <script type="application/json">

seed = {'v': 1, 'cur': None, 'villages': {}, 'prefs': {'autoClip': False}, 'ov': {'lv': {}, 'names': {}, 'ents': {}}}
head = ('<link rel="manifest" href="manifest.json">\n<meta name="theme-color" content="#1d2027">\n'
        '<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-192.png">\n'
        '<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n')
sw_reg = ("<script>if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) "
          "{ navigator.serviceWorker.register('sw.js').catch(function () {}); }</script>\n</body>")

t = rd('src/index.tpl.html')
t = t.replace('<title>Clash Planner</title>', '<title>Clash Planner</title>\n' + head)
t = t.replace('</body>', sw_reg)
t = t.replace('/*CSS*/', rd('src/style.css'))
t = t.replace('/*DB*/', js_json(rd('data/db.json')))
t = t.replace('/*SEED*/', js_json(json.dumps(seed, separators=(',', ':'))))
t = t.replace('/*CORE*/', rd('src/core.js')).replace('/*UI*/', rd('src/ui.js'))
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(t)
print('index.html', len(t) // 1024, 'KB')

if '--bump' in sys.argv:
    p = os.path.join(ROOT, 'sw.js'); s = open(p, encoding='utf-8').read()
    v = 'cp-' + datetime.datetime.now().strftime('%Y-%m-%d-%H%M')
    s = re.sub(r"const VERSION = '[^']*';", "const VERSION = '" + v + "';", s)
    open(p, 'w', encoding='utf-8').write(s); print('sw.js VERSION', v)
