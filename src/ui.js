/* Clash Planner UI */
(function () {
  'use strict';
  const CP = window.CP;
  const BASE = JSON.parse(document.getElementById('db-json').textContent);
  const SEED = JSON.parse(document.getElementById('seed-json').textContent);
  const KEY = 'clashPlanner.v1';
  const TABS = [
    { id: 'home', label: 'Home', icon: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
    { id: 'items', label: 'Upgrades', icon: '<path d="M4 6h16M4 12h16M4 18h10"/>' },
    { id: 'plan', label: 'Plan', icon: '<path d="M4 5h16v14H4zM8 9h8M8 13h5"/>' },
    { id: 'calendar', label: 'Calendar', icon: '<path d="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4"/>' },
    { id: 'reminders', label: 'Reminders', icon: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>' },
    { id: 'tools', label: 'Tools', icon: '<path d="M14 7l3-3 3 3-3 3M4 20l9-9M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>' },
    { id: 'database', more: 1, label: 'Database', icon: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>' },
    { id: 'files', more: 1, label: 'Data', icon: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>' }
  ];
  const LANE_LABEL = { builder: 'Builders', lab: 'Laboratory', pet: 'Pet House', bb: 'Builder Base', bblab: 'Star Lab' };
  const DEFAULT_SETTINGS = { builders: 0, maxHeroes: 2, builderPct: 100, labPct: 100, petPct: 100, costPct: 100, discountUntil: '', bbBuilders: 2, unknownDays: 7, wallPct: 100 };

  let APP = load() || deepClone(SEED);
  normalize();
  let ui = { sub: {}, drawer: false, offer: null, tab: 'home', remV: 'all', remK: 'all', remW: '7', remDone: false, remPlanned: true, itemsCat: 'all', status: 'notmax', sortKey: 'default', sortDir: 1, tlType: 'all', tlQ: '', calLanes: { builder: true, lab: true, pet: true, bb: false, bblab: false }, hideMaxed: true, itemsV: 'h', q: '', calMonth: null, calSel: null, dbQ: '', dbSel: null, dbView: 'health', mapF: 'all', mapV: 'all', mapQ: '', toolBook: 'building', diffA: null, diffB: null, planLane: 'builder', showAll: false };
  let saveOK = true;
  let FRAMED = true; try { FRAMED = window.top !== window.self; } catch (e) { }
  const CAN_CLIP = !FRAMED && !!(navigator.clipboard && navigator.clipboard.readText);
  let lastClip = '';
  let cache = null;

  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load() { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  // ---------- undo / redo ----------
  // Every save that changes your data (not just display prefs) keeps the previous state, so any action can be undone.
  // Kept for this session (sessionStorage), up to UNDO_MAX steps. Typing in one field counts as one step.
  const UNDO_KEY = 'clashPlanner.undo', UNDO_MAX = 25;
  const SKIP_PREFS = { theme: 1, clipMode: 1, clipSkip: 1, notify: 1, notified: 1, autoClip: 1, cur: 1 };
  const ACT_LABEL = {
    remDone: 'Marked done', remDelete: 'Reminder deleted', remSave: 'Reminder saved', delSnap: 'Export deleted', delVillage: 'Village deleted',
    resetAll: 'All data cleared', resetPrio: 'Order reset', import: 'Export imported', restore: 'Backup restored', moveUp: 'Order changed', moveDown: 'Order changed',
    moveTop: 'Order changed', prioDel: 'Removed from plan', prioAdd: 'Added to plan', setting: 'Setting changed',
    thinSnaps: 'Old exports thinned', pasteClip: 'Export imported', offerYes: 'Export imported', importText: 'Export imported', unName: 'Name removed', addLevel: 'Level added', resetDb: 'Database edits cleared',
    saveName: 'Name saved', saveManual: 'Level saved', clearManual: 'Level cleared', remSnooze: 'Reminder moved'
  };
  let UNDO = [], REDO = [], curAct = '', lastJSON = null, lastSig = null, lastPush = { label: '', t: 0 }, freshUndo = null, restoring = false;
  try { const u = JSON.parse(sessionStorage.getItem(UNDO_KEY) || 'null'); if (u) { UNDO = u.undo || []; REDO = u.redo || []; } } catch (e) { }
  function sig(json) { return JSON.stringify(JSON.parse(json), function (k, val) { return SKIP_PREFS[k] ? undefined : val; }); }
  function keepUndo() { try { sessionStorage.setItem(UNDO_KEY, JSON.stringify({ undo: UNDO, redo: REDO })); } catch (e) { UNDO = UNDO.slice(-5); try { sessionStorage.setItem(UNDO_KEY, JSON.stringify({ undo: UNDO, redo: [] })); } catch (e2) { } } }
  function save(label) {
    cache = null; cacheAll = {};
    const json = JSON.stringify(APP);
    if (lastJSON === null) { lastJSON = json; lastSig = sig(json); }
    if (!restoring && json !== lastJSON) {
      const sg = sig(json);
      if (sg !== lastSig) {
        const lb = label || ACT_LABEL[curAct] || 'Change saved'; const now = Date.now();
        const merge = lb === lastPush.label && now - lastPush.t < 2500 && curAct.indexOf('input:') === 0;
        if (!merge) { UNDO.push({ json: lastJSON, label: lb }); if (UNDO.length > UNDO_MAX) UNDO.shift(); REDO = []; keepUndo(); }
        lastPush = { label: lb, t: now }; lastSig = sg;
        freshUndo = lb; setTimeout(function () { if (freshUndo) toast(freshUndo); }, 0);
      }
    }
    lastJSON = json;
    try { localStorage.setItem(KEY, json); saveOK = true; } catch (e) { saveOK = false; freshUndo = null; }
  }
  function applyState(json) {
    const keep = {}; Object.keys(SKIP_PREFS).forEach(function (k) { if (k !== 'cur' && APP.prefs && APP.prefs[k] !== undefined) keep[k] = APP.prefs[k]; }); const cur0 = APP.cur;
    APP = JSON.parse(json); normalize(); Object.assign(APP.prefs, keep); if (APP.villages[cur0]) APP.cur = cur0;
    restoring = true; save(); restoring = false; lastSig = sig(lastJSON);
    ui.offer = null; render();
  }
  function undo() {
    const u = UNDO.pop(); if (!u) { toast('Nothing to undo'); return; }
    REDO.push({ json: lastJSON, label: u.label }); keepUndo(); applyState(u.json); toastAct('Undone: ' + u.label, 'redo', 'Redo');
  }
  function redo() {
    const r = REDO.pop(); if (!r) { toast('Nothing to redo'); return; }
    UNDO.push({ json: lastJSON, label: r.label }); keepUndo(); applyState(r.json); toastAct('Redone: ' + r.label, 'undo', 'Undo');
  }
  function normalize() {
    APP.v = 1; APP.prefs = APP.prefs || {}; APP.prefs.ack = APP.prefs.ack || {}; APP.prefs.notified = APP.prefs.notified || {}; APP.reminders = APP.reminders || []; APP.villages = APP.villages || {}; APP.ov = APP.ov || { lv: {}, names: {}, ents: {} };
    ['lv', 'names', 'ents'].forEach(function (k) { APP.ov[k] = APP.ov[k] || {}; });
    Object.values(APP.villages).forEach(function (v) {
      v.snaps = v.snaps || []; v.profile = v.profile || {}; v.settings = Object.assign({}, DEFAULT_SETTINGS, v.settings || {}); v.manual = v.manual || {};
      v.profile.ore = v.profile.ore || { income: [33000, 2000, 150] }; v.profile.items = v.profile.items || {};
    });
    if (APP.prefs.autoClip && !APP.prefs.clipMode) APP.prefs.clipMode = 'auto';
    delete APP.prefs.autoClip;
    if (!APP.cur || !APP.villages[APP.cur]) APP.cur = Object.keys(APP.villages)[0] || null;
  }

  // ---------- derived ----------
  function V() { return APP.cur ? APP.villages[APP.cur] : null; }
  let cacheAll = {};
  function derive() {
    if (cache) return cache;
    cache = deriveFor(APP.cur);
    return cache;
  }
  function deriveFor(vid) {
    if (cacheAll[vid]) return cacheAll[vid];
    const db = CP.makeDB(BASE, APP.ov);
    const v = vid ? APP.villages[vid] : null;
    if (!v || !v.snaps.length) return (cacheAll[vid] = { db: db, v: v });
    const snap = v.snaps[v.snaps.length - 1];
    let state;
    try { state = CP.parseExport(snap.raw, db); } catch (e) { return (cacheAll[vid] = { db: db, v: v, err: e.message }); }
    const sum = CP.summarize(state, db, v.manual);
    const defs = CP.defaultPriorities(sum);
    const prio = mergePrio(v.prio, defs, sum);
    const s = v.settings;
    const settings = {
      builders: +s.builders || 0, maxHeroes: (s.maxHeroes === '' || s.maxHeroes === null || isNaN(+s.maxHeroes)) ? 99 : +s.maxHeroes, builderMult: (+s.builderPct || 100) / 100, labMult: (+s.labPct || 100) / 100, petMult: (+s.petPct || 100) / 100,
      costMult: (+s.costPct || 100) / 100, discountUntil: s.discountUntil ? new Date(s.discountUntil).getTime() : 0, bbBuilders: +s.bbBuilders || 2, unknownDays: +s.unknownDays || 7, manual: v.manual
    };
    const sch = CP.schedule(state, db, prio, settings, sum);
    return (cacheAll[vid] = { db: db, v: v, state: state, sum: sum, prio: prio, defs: defs, settings: settings, sch: sch });
  }
  // keep user order, drop maxed/unknown, append new items at the end
  function mergePrio(user, defs, sum) {
    if (!user) return defs;
    const out = {}; const byId = {}; sum.rows.forEach(function (r) { byId[r.id] = r; });
    Object.keys(defs).forEach(function (lane) {
      const u = (user[lane] || []).filter(function (p) { return byId[p.id] && byId[p.id].cap; });
      const seen = new Set(u.map(function (p) { return p.id; }));
      const removed = new Set(((user.removed || {})[lane]) || []);
      out[lane] = u.concat(defs[lane].filter(function (p) { return !seen.has(p.id) && !removed.has(p.id); }));
    });
    out.removed = user.removed || {};
    return out;
  }
  function editPrio(fn) { const d = derive(); const v = V(); const p = deepClone(d.prio); fn(p); v.prio = p; save(); render(); }

  // ---------- formatting ----------
  const dtf = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const df = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const mf = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
  function when(ms) { return dtf.format(new Date(ms)); }
  function day(ms) { return df.format(new Date(ms)); }
  function rel(ms) { const s = (ms - Date.now()) / 1000; if (s <= 0) return 'done'; return 'in ' + CP.fmtDur(s); }
  // Resource icons: short numbers + a small picture where space matters. Each icon has an accessible name.
  const COIN = function (f, s2) { return '<circle cx="8" cy="8" r="6.4" fill="' + f + '" stroke="' + s2 + '" stroke-width="1.2"/><circle cx="8" cy="8" r="3.4" fill="none" stroke="' + s2 + '" stroke-width="1" opacity=".55"/>'; };
  const DROP = function (f, s2) { return '<path d="M8 1.4C10.6 5 13.1 7.6 13.1 10.3A5.1 5.1 0 0 1 2.9 10.3C2.9 7.6 5.4 5 8 1.4Z" fill="' + f + '" stroke="' + s2 + '" stroke-width="1.1" stroke-linejoin="round"/><path d="M5.9 10.4a2.2 2.2 0 0 0 1.7 2.1" stroke="#fff" stroke-width="1.1" fill="none" opacity=".65" stroke-linecap="round"/>'; };
  const GEM = function (f, s2) { return '<path d="M4.2 2.6h7.6l3 3.9L8 14.4 1.2 6.5z" fill="' + f + '" stroke="' + s2 + '" stroke-width="1.1" stroke-linejoin="round"/><path d="M1.2 6.5h13.6M5.6 2.6 8 14.4l2.4-11.8" stroke="' + s2 + '" stroke-width=".8" fill="none" opacity=".8"/>'; };
  const RES_ICON = {
    G: COIN('#f6c443', '#9c7210'), E: DROP('#d85ce3', '#86298f'), D: DROP('#3b2a43', '#8a7496'),
    GE: '<path d="M8 1.6a6.4 6.4 0 0 0 0 12.8z" fill="#f6c443" stroke="#9c7210" stroke-width="1.1"/><path d="M8 1.6a6.4 6.4 0 0 1 0 12.8z" fill="#d85ce3" stroke="#86298f" stroke-width="1.1"/>',
    BG: COIN('#e6d69a', '#7d6a2c'), BE: DROP('#b7a0ff', '#5f47c0'), GM: GEM('#3fcf70', '#15813c'),
    shiny: '<path d="M8 1.5l5.6 3.2v6.6L8 14.5l-5.6-3.2V4.7z" fill="#b6cde0" stroke="#5d7891" stroke-width="1.1" stroke-linejoin="round"/><path d="M8 1.5v13M2.4 4.7l11.2 6.6" stroke="#5d7891" stroke-width=".7" opacity=".6"/>',
    glowy: '<path d="M8 1.5l5.6 3.2v6.6L8 14.5l-5.6-3.2V4.7z" fill="#a37cf6" stroke="#5a32b3" stroke-width="1.1" stroke-linejoin="round"/><path d="M8 1.5v13M2.4 4.7l11.2 6.6" stroke="#5a32b3" stroke-width=".7" opacity=".6"/>',
    starry: '<path d="M8 1.3l2 4.3 4.7.5-3.5 3.2 1 4.6L8 11.6l-4.2 2.3 1-4.6L1.3 6.1 6 5.6z" fill="#f8cf4a" stroke="#a5760b" stroke-width="1.1" stroke-linejoin="round"/>'
  };
  RES_ICON.O = RES_ICON.shiny;
  const ORE_NAME = { shiny: 'Shiny Ore', glowy: 'Glowy Ore', starry: 'Starry Ore' };
  function resIcon(k) { const n = ORE_NAME[k] || CP.RES_LABEL[k] || k; return RES_ICON[k] ? '<svg class="ri" viewBox="0 0 16 16" role="img" aria-label="' + esc(n) + '"><title>' + esc(n) + '</title>' + RES_ICON[k] + '</svg>' : ' ' + esc(n); }
  function amt(n, k) { return '<span class="amt">' + esc(CP.fmtNum(n)) + resIcon(k) + '</span>'; }
  function costStr(cost) {
    const parts = []; ['G', 'E', 'D', 'GE', 'BG', 'BE', 'GM', 'O', 'shiny', 'glowy', 'starry'].concat(Object.keys(cost || {})).forEach(function (k, i, all) { if (all.indexOf(k) === i && cost && cost[k]) parts.push(amt(cost[k], k)); });
    return parts.join(' ') || '—';
  }
  function levelsStr(r) {
    if (!r.entries.length) return r.locked ? '<span class="pill">not unlocked</span>' : r.missing ? '<span class="pill warn">not built</span>' : '';
    const m = {}; r.entries.forEach(function (x) { const k = x.lvl + (x.timer ? '↑' : ''); m[k] = (m[k] || 0) + x.cnt; });
    return Object.keys(m).sort(function (a, b) { return parseInt(a) - parseInt(b); }).map(function (k) {
      const lv = parseInt(k); const run = k.indexOf('↑') > 0;
      const cls = run ? 'run' : (lv >= r.cap ? 'max' : '');
      return '<span class="pill ' + cls + '">' + (m[k] > 1 ? m[k] + '×' : '') + 'L' + lv + (run ? ' ↑' : '') + '</span>';
    }).join(' ');
  }
  function icon(path) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>'; }

  const CAT_ICON = {
    townhall: '<path d="M4 21V10l2-1V5h2v2h2V5h4v2h2V5h2v4l2 1v11"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/><path d="M3 21h18"/>',
    defense: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M12 8v6M9 11h6"/>',
    guardian: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><circle cx="12" cy="11" r="2.5"/>',
    crafted: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    trap: '<circle cx="11" cy="14" r="6"/><path d="M15.5 9.5l2.5-2.5"/><path d="M19 3v2M21 5h-2M20.5 3.5l-1 1"/>',
    wall: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M3 12h18M9 6v6M15 12v6"/>',
    army: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
    resource: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/>',
    other: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    hero: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    pet: '<circle cx="6.5" cy="10.5" r="1.8"/><circle cx="17.5" cy="10.5" r="1.8"/><circle cx="9.5" cy="6" r="1.8"/><circle cx="14.5" cy="6" r="1.8"/><path d="M12 12c-3 0-5 3-5 5.5 0 1.5 1.5 2.5 3 2 1-.3 1.4-.5 2-.5s1 .2 2 .5c1.5.5 3-.5 3-2 0-2.5-2-5.5-5-5.5z"/>',
    troop: '<path d="M14.5 3H21v6.5L10 20.5 3.5 14z"/><path d="M7 17l-3 3M14 10l-2.5 2.5"/>',
    spell: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3"/><path d="M7.5 15h9"/>',
    siege: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v6M12 14v6M4 12h6M14 12h6"/>',
    equipment: '<path d="M14 3l7 7-3 3-7-7z"/><path d="M12.5 8.5L4 17l3 3 8.5-8.5"/>',
    helper: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/>',
    squad: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 2.5-5 6-5s6 2 6 5M14 15c3.5 0 8 1.5 8 5"/>',
    unknown: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5v.01"/>'
  };
  // Builder jobs are "upgrading"; Laboratory, Pet House and Star Lab jobs are "researching".
  const RESEARCH_LANES = { lab: 1, pet: 1, bblab: 1 }, RESEARCH_CATS = { troop: 1, spell: 1, siege: 1, pet: 1 };
  function jobWord(lane, cat) { return (lane ? RESEARCH_LANES[lane] : RESEARCH_CATS[cat]) ? 'researching' : 'upgrading'; }
  function catIcon(cat, cls) { return '<span class="cico' + (cls ? ' ' + cls : '') + '" title="' + esc(CP.CAT_LABEL[cat] || cat) + '">' + icon(CAT_ICON[cat] || CAT_ICON.other) + '</span>'; }

  // ---------- shell ----------
  function initials(name) { const w = String(name || '?').trim().split(/\s+/); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0] || '')[1] || '')).toUpperCase(); }
  function avatar(vid, size) { const v = APP.villages[vid]; return '<span class="avatar' + (size ? ' ' + size : '') + '" style="background:' + vColor(vid) + '" aria-hidden="true">' + esc(v ? initials(v.name) : '+') + '</span>'; }
  function sub(page, items) { const cur = ui.sub[page]; return items.some(function (x) { return x[0] === cur; }) ? cur : items[0][0]; }
  function subtabs(page, items) {
    const cur = sub(page, items);
    return '<div class="subtabs" role="tablist" aria-label="Sections of this page">' + items.map(function (x) { return '<button role="tab" aria-selected="' + (cur === x[0]) + '" data-act="sub" data-page="' + page + '" data-v="' + x[0] + '">' + esc(x[1]) + (x[2] ? ' <b class="badge">' + x[2] + '</b>' : '') + '</button>'; }).join('') + '</div>';
  }
  // Re-rendering replaces the whole page, so keep scroll positions (page, tab bars, chip rows, tables, drawer) across it.
  const KEEP_SCROLL = ['#main', '.subtabs', '.chips', '.tablewrap', '.nav', '.drawer'];
  function grabScroll() { const o = {}; KEEP_SCROLL.forEach(function (q) { o[q] = Array.prototype.map.call(document.querySelectorAll(q), function (el) { return [el.scrollLeft, el.scrollTop]; }); }); return o; }
  function putScroll(o) { KEEP_SCROLL.forEach(function (q) { const a = o[q] || []; document.querySelectorAll(q).forEach(function (el, i) { if (a[i]) { el.scrollLeft = a[i][0]; el.scrollTop = a[i][1]; } }); }); }
  function showSelectedTab() { document.querySelectorAll('.subtabs').forEach(function (bar) { const b = bar.querySelector('[aria-selected="true"]'); if (!b) return; const br = bar.getBoundingClientRect(), bb = b.getBoundingClientRect(); const l = bb.left - br.left + bar.scrollLeft, r = l + bb.width; if (l < bar.scrollLeft) bar.scrollLeft = l - 12; else if (r > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = r - bar.clientWidth + 12; }); }
  function render() {
    const keep = grabScroll();
    renderNow();
    putScroll(keep);
  }
  function renderNow() {
    const d = derive(); const v = V();
    applyTheme();
    const st = d.state;
    document.getElementById('app').innerHTML =
      '<header class="topbar"><button class="avatar-btn" data-act="drawer" aria-label="Villages and menu">' + (v ? avatar(v.id) : '<span class="avatar" style="background:var(--muted)">+</span>') + '</button>' +
      '<div class="title">' + (v ? '<div class="tname">' + esc(v.name) + '</div><div class="tsub">' + (st ? 'TH' + st.th + ' · ' : '') + esc(v.tag) + '</div>' : '<div class="tname">Clash Planner</div><div class="tsub">Add a village to start</div>') + '</div>' +
      '<div class="spacer"></div>' + (CAN_CLIP ? '<button class="btn sm" data-act="pasteClip" aria-label="Paste village export from clipboard">Paste</button>' : '') +
      '<span class="savestate" title="Your data is kept on this device. Save a backup from the menu.">' + (saveOK ? 'Saved' : 'Not saved') + '</span></header>' +
      '<nav class="nav" aria-label="Sections">' + TABS.map(function (t) { const n = t.id === 'reminders' ? dueCount() : 0; return '<button class="' + (t.more ? 'more' : '') + '" data-tab="' + t.id + '"' + (ui.tab === t.id ? ' aria-current="page"' : '') + (n ? ' aria-label="' + t.label + ', ' + n + ' due"' : '') + '><span class="nico">' + icon(t.icon) + (n ? '<b class="badge" aria-hidden="true">' + (n > 99 ? '99+' : n) + '</b>' : '') + '</span><span>' + t.label + '</span></button>'; }).join('') + '</nav>' +
      '<main class="main" id="main">' + storageBar() + offerBar() + body(d, v) + '</main>';
    if (ui.drawer) drawerOpen(true);
  }
  // Saving fails once browser storage is full (each export is ~11 KB and all are kept). Say so plainly and offer a fix.
  function storageBar() {
    if (saveOK) return '';
    return '<div class="notice bad" role="alert"><b>Your last change was not saved: this browser\'s storage is full.</b> Save a backup file now, then thin out old exports (keeps everything from the last 60 days and one export a week before that).' +
      '<div class="row" style="margin-top:8px"><button class="btn sm primary" data-act="exportApp">Save backup file</button><button class="btn sm" data-act="thinSnaps">Thin old exports</button></div></div>';
  }
  function thinSnaps() {
    const cutoff = Date.now() - 60 * 86400000; let removed = 0;
    Object.values(APP.villages).forEach(function (v) {
      const keep = []; const weeks = {};
      v.snaps.forEach(function (sn, i) {
        if (sn.ts >= cutoff || i === v.snaps.length - 1 || i === 0) { keep.push(sn); return; }
        const wk = Math.floor(sn.ts / (7 * 86400000)); if (weeks[wk]) { removed++; return; } weeks[wk] = 1; keep.push(sn);
      });
      v.snaps = keep;
    });
    return removed;
  }
  function offerBar() {
    const o = ui.offer; if (!o) return '';
    return '<div class="offer" role="status"><div><b>' + (o.vname ? 'Newer export for ' + esc(o.vname) : 'New village ' + esc(o.tag)) + '</b> is on your clipboard <span class="muted small">(exported ' + esc(when(o.ts)) + ')</span></div><div class="row"><button class="btn sm primary" data-act="offerYes">Import</button><button class="btn sm" data-act="offerNo">Not now</button></div></div>';
  }
  function applyTheme() { const t = APP.prefs.theme; const r = document.documentElement; if (t === 'light' || t === 'dark') r.setAttribute('data-theme', t); else if (r.getAttribute('data-cp-theme')) r.removeAttribute('data-theme'); r.setAttribute('data-cp-theme', t || 'system'); }
  function drawerHtml() {
    const vs = Object.values(APP.villages);
    const age = function (v) { if (!v.snaps.length) return 'no export'; const a = (Date.now() - v.snaps[v.snaps.length - 1].ts) / 1000; return 'export ' + CP.fmtDur(a) + ' ago'; };
    const th = function (v) { try { return 'TH' + CP.parseExport(v.snaps[v.snaps.length - 1].raw, CP.makeDB(BASE, APP.ov)).th; } catch (e) { return ''; } };
    return '<div class="drawer" role="dialog" aria-modal="true" aria-label="Villages and menu"><header><h2>Villages</h2><button class="btn sm" data-act="drawerClose" aria-label="Close menu">Close</button></header>' +
      '<div class="vlist">' + vs.map(function (v) { return '<button class="vrow' + (v.id === APP.cur ? ' cur' : '') + '" data-act="switchV" data-id="' + esc(v.id) + '">' + avatar(v.id) + '<span><span class="t">' + esc(v.name) + '</span><span class="s">' + esc([th(v), v.tag, age(v)].filter(Boolean).join(' · ')) + '</span></span>' + (v.id === APP.cur ? '<span class="pill max">current</span>' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="row"><button class="btn primary" data-act="goSub" data-tab="files" data-v="import">Add village from export</button>' + (APP.cur ? '<button class="btn" data-act="goSub" data-tab="files" data-v="village">Rename or edit</button>' : '') + '</div>' +
      '<h3>Go to</h3><div class="dnav">' + TABS.map(function (t) { return '<button data-tab="' + t.id + '"' + (ui.tab === t.id ? ' aria-current="page"' : '') + '>' + icon(t.icon) + '<span>' + t.label + '</span></button>'; }).join('') + '</div>' +
      (UNDO.length || REDO.length ? '<h3>Undo</h3><div class="row">' + (UNDO.length ? '<button class="btn" data-act="undo">Undo: ' + esc(UNDO[UNDO.length - 1].label) + '</button>' : '') + (REDO.length ? '<button class="btn" data-act="redo">Redo: ' + esc(REDO[REDO.length - 1].label) + '</button>' : '') + '</div>' : '') +
      '<h3>Backup</h3><div class="row"><button class="btn" data-act="exportApp">Save backup file</button><button class="btn" data-act="goSub" data-tab="files" data-v="backup">Restore</button></div>' +
      '<h3>Theme</h3><div class="chips" role="group" aria-label="Theme">' + [['system', 'Match phone'], ['light', 'Light'], ['dark', 'Dark']].map(function (x) { return '<button class="chip" data-act="theme" data-v="' + x[0] + '" aria-pressed="' + ((APP.prefs.theme || 'system') === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<p class="tiny muted">Data ' + esc(BASE.version) + ' · everything stays on this device</p></div>';
  }
  function drawerOpen(on) {
    const ex = document.getElementById('drawer-bg'); if (ex) ex.remove();
    ui.drawer = !!on; if (!on) return;
    const bg = document.createElement('div'); bg.className = 'drawer-bg'; bg.id = 'drawer-bg'; bg.innerHTML = drawerHtml();
    bg.addEventListener('click', function (ev) { if (ev.target === bg) drawerOpen(false); });
    document.body.appendChild(bg);
  }
  function body(d, v) {
    if (!v && ui.tab !== 'database') return pFiles(d, v);
    if (d.err && ui.tab !== 'files' && ui.tab !== 'database') return '<div class="notice bad">Could not read this village\'s latest export: ' + esc(d.err) + '. Import a fresh export in Data.</div>' + pFiles(d, v);
    switch (ui.tab) {
      case 'home': return pHome(d, v);
      case 'items': return pItems(d, v);
      case 'plan': return pPlan(d, v);
      case 'calendar': return pCalendar(d, v);
      case 'reminders': return pReminders(d, v);
      case 'tools': return pTools(d, v);
      case 'database': return pDatabase(d, v);
      case 'files': return pFiles(d, v);
    }
    return '';
  }

  // ---------- Home ----------
  function pHome(d, v) {
    const st = d.state, sum = d.sum, sch = d.sch;
    const running = sch.tasks.filter(function (t) { return t.running; }).sort(function (a, b) { return a.end - b.end; });
    const unk = st.unknown.filter(function (u) { return !(APP.ov.names[u.id]); });
    const tabs = [['overview', 'Overview'], ['running', 'Running', running.length], ['progress', 'Progress']];
    if (v.snaps.length > 1) tabs.push(['changes', 'Changes']);
    const cur = sub('home', tabs);
    let html = subtabs('home', tabs);
    if (unk.length) html += '<div class="notice">This export has ' + unk.length + ' ID' + (unk.length > 1 ? 's' : '') + ' the database doesn\'t know (' + unk.map(function (u) { return esc(u.id); }).join(', ') + '). <a href="#database" data-act="dbView" data-v="health">Name them in Database</a> so they show up properly.</div>';
    if (cur === 'overview') {
      const next = nextFree(d);
      const heroesBehind = sum.rows.filter(function (r) { return r.cat === 'hero' && r.v === 'h'; }).reduce(function (s2, r) { return s2 + r.behind; }, 0);
      const age = (Date.now() - st.ts) / 1000;
      html += '<section class="panel"><header><div><h1>' + esc(v.name) + '</h1><div class="sub">' + esc(st.tag) + ' · Town Hall ' + st.th + (st.bh ? ' · Builder Hall ' + st.bh : '') + ' · export from ' + when(st.ts) + (age > 86400 ? ' <span class="pill warn">' + CP.fmtDur(age) + ' old</span>' : '') + '</div></div>' +
        '<div class="row">' + (CAN_CLIP ? '<button class="btn sm primary" data-act="pasteClip">Paste export</button>' : '') + '<button class="btn sm" data-act="goSub" data-tab="files" data-v="import">Import new export</button></div></header>' +
        '<div class="kpis">' +
        kpi('Max TH' + st.th + ' (builders)', sch.laneEnd.builder ? day(sch.laneEnd.builder) : '—', sch.builders + ' builders · ' + (v.settings.maxHeroes) + ' heroes at once') +
        kpi('Lab done', sch.laneEnd.lab ? day(sch.laneEnd.lab) : '—', 'every queued research') +
        kpi('Pets done', sch.laneEnd.pet ? day(sch.laneEnd.pet) : '—', 'Pet House queue') +
        kpi('Hero levels left', heroesBehind, 'to TH' + st.th + ' caps') + '</div></section>';
      const dueAll = allReminders().filter(function (r) { return !r.done && r.at <= Date.now() + 86400000; }).slice(0, 5);
      if (dueAll.length) html += '<section class="panel"><header><h2>Reminders, next 24 hours</h2><button class="btn sm" data-tab="reminders">All reminders</button></header><div class="list">' + dueAll.map(remLi).join('') + '</div></section>';
      html += '<section class="panel"><header><h2>Start next</h2><span class="sub">from your Plan order</span></header><div class="list">' +
        (next.length ? next.map(function (t) { return '<div class="li lane-' + t.lane + '"><span class="dot"></span><div><div class="t">' + esc(t.name) + ' ' + t.from + ' → ' + t.to + '</div><div class="s">' + LANE_LABEL[t.lane] + ' frees ' + when(t.start) + ' · takes ' + CP.fmtDur(t.secs) + (t.cost ? ' · ' + amt(t.cost, t.res) : '') + '</div></div><div class="r">' + rel(t.start) + '</div></div>'; }).join('') : '<p class="muted">Your queues are empty.</p>') + '</div></section>';
    } else if (cur === 'running') {
      html += runningHtml(d, v, running);
    } else if (cur === 'progress') {
      html += '<div class="grid2">' + progPanel(d, v, 'h') + (st.bh ? progPanel(d, v, 'b') : '') + '</div>';
    } else if (cur === 'changes') {
      const a = CP.parseExport(v.snaps[v.snaps.length - 2].raw, d.db); const df2 = CP.diff(a, st, d.db);
      html += '<section class="panel"><header><h2>Since your previous export</h2><span class="sub">' + df2.days.toFixed(1) + ' days</span></header>' + diffHtml(df2) + '</section>';
    }
    return html;
  }
  const RUN_LANES = [['builder', 'Builders'], ['lab', 'Laboratory'], ['pet', 'Pet House'], ['bb', 'Builder Base builders'], ['bblab', 'Star Laboratory']];
  function runningHtml(d, v, running) {
    const st = d.state, now = Date.now();
    const has = function (id) { return st.items[id] && st.items[id].entries.length; };
    let html = '';
    RUN_LANES.forEach(function (L) {
      const lane = L[0];
      const list = running.filter(function (t) { return t.lane === lane; });
      if ((lane === 'bb' || lane === 'bblab') && !st.bh) return;
      if (lane === 'pet' && !has(CP.ID.PH)) return;
      if (lane === 'bblab' && !list.length && !has(CP.ID.SL)) return;
      const busy = list.filter(function (t) { return t.end > now; }).length;
      let head = '';
      if (lane === 'builder') {
        const total = d.sch.builders; const free = Math.max(0, total - busy);
        const heroes = list.filter(function (t) { return t.cat === 'hero' && t.end > now; }).length;
        head = busy + ' of ' + total + ' upgrading' + (heroes ? ' · ' + heroes + ' hero' + (heroes > 1 ? 'es' : '') + ' (max ' + v.settings.maxHeroes + ')' : '') + (free ? ' <span class="pill warn">' + free + ' free</span>' : '');
      } else if (lane === 'bb') head = busy + ' upgrading';
      else head = busy ? 'researching' : '<span class="pill warn">free</span>';
      html += '<section class="panel lane-' + lane + '"><header><h2 class="lanehead"><span class="dot"></span>' + L[1] + '</h2><span class="sub">' + head + '</span></header><div class="list">' +
        (list.length ? list.map(function (t) { return runLi(d, t, now); }).join('') : '<p class="muted small">Nothing ' + jobWord(lane) + ' here' + (lane !== 'builder' && lane !== 'bb' ? '. Start something from the Plan tab.' : '.') + '</p>') + '</div></section>';
    });
    return html || '<section class="panel"><p class="muted">Nothing upgrading or researching in this export.</p></section>';
  }
  function runLi(d, t, now) {
    const e = d.db.ent(t.id); const row = e ? CP.lvRow(e, t.to) : null; const total = row && row[3] ? row[3] : 0;
    const rem = Math.max(0, (t.end - now) / 1000); const done = rem <= 0;
    const pct = done ? 100 : (total && rem <= total ? Math.round(100 * (1 - rem / total)) : null);
    return '<div class="li run">' + catIcon(t.cat) + '<div><div class="t">' + esc(t.name) + ' <span class="muted">' + t.from + ' → ' + t.to + '</span></div>' +
      '<div class="s">' + (done ? 'done, collect it in game' : 'done ' + when(t.end)) + '</div>' +
      (pct !== null ? '<div class="track thin" role="progressbar" aria-label="' + esc(t.name) + ' progress" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><div class="fill" style="width:' + pct + '%"></div></div>' : '') +
      '</div><div class="r' + (done ? ' due' : '') + '">' + (done ? 'done' : rel(t.end)) + '</div></div>';
  }
  function durShort(sec) { return sec >= 2 * CP.DAY ? CP.fmtNum(Math.round(sec / CP.DAY)) + 'd' : CP.fmtDur(sec); }
  function progPanel(d, v, vil) {
    const st = d.state; const cur = vil === 'h' ? st.th : st.bh; const max = Math.max(cur, CP.maxHall(d.db, vil));
    const key = APP.cur + ':' + vil; ui.progT = ui.progT || {};
    const target = Math.min(max, ui.progT[key] || cur);
    const P = CP.progressDetail(st, d.db, v.manual, vil, target, (+v.settings.unknownDays || 7) * CP.DAY);
    const hall = vil === 'h' ? 'TH' : 'BH';
    let opts = ''; for (let t = Math.max(1, cur - 3); t <= max; t++) opts += '<option value="' + t + '"' + (t === target ? ' selected' : '') + '>' + hall + t + (t === cur ? ' (now)' : '') + '</option>';
    // incomplete data note for targets above the current hall
    let note = '';
    if (target > cur) {
      const k = String(target), kp = String(target - 1);
      const ents = d.db.all().filter(function (e) { return e.v === vil && e.cnt; });
      const known = ents.filter(function (e) { return e.cnt[k] !== undefined; }).length, prev = ents.filter(function (e) { return e.cnt[kp] !== undefined; }).length;
      if (known < prev * 0.7) note = '<div class="notice">' + hall + target + ' data is incomplete, so this target is a rough guide. Add what you know in Database.</div>';
    }
    let html = '<section class="panel"><header><div><h2>' + (vil === 'h' ? 'Home village' : 'Builder Base') + '</h2><div class="sub">' + (target === cur ? 'max for your ' + hall + cur : 'what ' + hall + target + ' max needs') + '</div></div>' +
      '<label class="f inline"><span>Target</span><select data-change="progT" data-vil="' + vil + '" aria-label="Target ' + (vil === 'h' ? 'Town Hall' : 'Builder Hall') + '">' + opts + '</select></label></header>' + note +
      '<div class="progtop"><span class="big">' + P.pct.toFixed(1) + '%</span><span class="sub">of upgrade time done · ' + durShort(P.tLeft) + ' left, all builder, lab and pet time added up' + (P.guessed ? ' (some times guessed)' : '') + '</span></div>' +
      '<div class="pcats">';
    const sep = function (c) { return c.cat === 'wall' || c.cat === 'equipment'; };
    const own = P.cats.filter(sep);
    P.cats.filter(function (c) { return !sep(c); }).concat(own).forEach(function (c, n, all) {
      if (own.length && c === own[0]) html += '</div><h3 class="psep">Walls and hero equipment</h3><p class="tiny muted pnote">Counted by levels, not time, and not part of the ' + hall + ' progress above.</p><div class="pcats">';
      const k = vil + ':' + c.cat; const open = !!(ui.progOpen && ui.progOpen[k]);
      const todo = c.items.filter(function (it) { return it.pct < 100; }); const maxed = c.items.filter(function (it) { return it.pct >= 100; });
      html += '<div class="pcat"><button class="bar pbar" data-act="progCat" data-k="' + k + '" aria-expanded="' + open + '">' + catIcon(c.cat, 'sm') +
        '<span class="pl">' + esc(c.label) + ' <span class="tiny muted">' + (c.cat === 'wall' ? CP.fmtNum(c.maxed) + ' of ' + CP.fmtNum(c.total) + ' pieces maxed' : maxed.length + ' of ' + c.items.length + ' maxed') + (c.byLevel && !sep(c) ? ' · by levels' : (c.tLeft ? ' · ' + durShort(c.tLeft) + ' left' : '')) + '</span></span><div class="track"><div class="fill' + (c.pct < 70 ? ' lo' : '') + '" style="width:' + c.pct + '%"></div></div><span class="v">' + c.pct.toFixed(1) + '%</span><span class="chev" aria-hidden="true">›</span></button>';
      if (open) {
        html += '<div class="pitems">' + todo.map(function (it) {
          const lvs = Object.keys(it.lv).map(Number).sort(function (a, b) { return b - a; }).map(function (l) { return 'L' + l + (it.lv[l] > 1 ? ' ×' + it.lv[l] : ''); }).join(', ');
          const parts = [];
          if (it.locked) parts.push(['troop', 'spell', 'siege', 'hero', 'pet'].indexOf(c.cat) >= 0 ? 'not unlocked' : 'not built');
          else { parts.push(lvs); if (it.need > it.have) parts.push((it.need - it.have) + ' more to build'); }
          parts.push('max ' + it.cap);
          if (it.tLeft) parts.push(durShort(it.tLeft) + ' left' + (it.guessed ? ' (guessed)' : ''));
          return '<div class="pit"><div><div class="t">' + esc(it.name) + (it.running ? ' <span class="pill">' + jobWord(null, c.cat) + '</span>' : '') + '</div><div class="s">' + esc(parts.join(' · ')) + '</div>' +
            '<div class="track thin"><div class="fill' + (it.pct < 70 ? ' lo' : '') + '" style="width:' + it.pct + '%"></div></div></div><span class="v">' + Math.floor(it.pct) + '%</span></div>';
        }).join('') + (maxed.length ? '<p class="tiny muted pmax">Maxed: ' + esc(maxed.map(function (it) { return it.name; }).join(', ')) + '</p>' : '') + (!todo.length ? '<p class="small muted">All maxed.</p>' : '') + '</div>';
      }
      html += '</div>';
    });
    return html + '</div></section>';
  }
  function kpi(k, v, h) { return '<div class="kpi"><span class="k">' + esc(k) + '</span><span class="v">' + esc(v) + '</span><span class="h">' + esc(h) + '</span></div>'; }
  function taskLi(t) {
    return '<div class="li lane-' + t.lane + '"><span class="dot"></span><div><div class="t">' + esc(t.name) + ' ' + t.from + ' → ' + t.to + '</div><div class="s">' + LANE_LABEL[t.lane] + ' · done ' + when(t.end) + '</div></div><div class="r">' + rel(t.end) + '</div></div>';
  }
  function nextFree(d) {
    const lanesSeen = {}; const out = [];
    d.sch.tasks.filter(function (t) { return !t.running; }).sort(function (a, b) { return a.start - b.start; }).forEach(function (t) {
      const k = t.lane; lanesSeen[k] = (lanesSeen[k] || 0) + 1;
      if (out.length < 8 && lanesSeen[k] <= (k === 'builder' ? 4 : 1) && (k !== 'bb' && k !== 'bblab')) out.push(t);
    });
    return out;
  }
  function diffHtml(df2) {
    let h = '';
    h += '<h3>Finished</h3>' + (df2.done.length ? '<ul class="small">' + df2.done.map(function (x) { return '<li>' + esc(x.name) + ': +' + x.levels + ' level' + (x.levels > 1 ? 's' : '') + ' <span class="muted">(' + lvMap(x.from) + ' → ' + lvMap(x.to) + ')</span></li>'; }).join('') + '</ul>' : '<p class="muted small">Nothing new.</p>');
    h += '<h3>Started</h3>' + (df2.started.length ? '<ul class="small">' + df2.started.map(function (x) { return '<li>' + esc(x.name) + ' ' + x.from + ' → ' + x.to + ' <span class="muted">done ' + when(x.end) + '</span></li>'; }).join('') + '</ul>' : '<p class="muted small">Nothing new.</p>');
    return h;
  }
  function lvMap(m) { return Object.keys(m).map(function (k) { return (m[k] > 1 ? m[k] + '×' : '') + 'L' + k; }).join(', ') || '—'; }

  // ---------- Items ----------
  function pItems(d, v) {
    ui.itemsV = sub('items', [['h'], ['b']]) === 'b' ? 'b' : 'h';
    const cats = ['all'].concat(CP.CAT_ORDER.filter(function (c) { return d.sum.rows.some(function (r) { return r.cat === c && r.v === ui.itemsV; }); }));
    let rows = d.sum.rows.filter(function (r) { return r.v === ui.itemsV; });
    if (ui.itemsCat !== 'all') rows = rows.filter(function (r) { return r.cat === ui.itemsCat; });
    const isMax = function (r) { return r.cap && !r.missing && r.behind === 0; };
    rows = rows.filter(function (r) {
      switch (ui.status) {
        case 'notmax': return r.behind > 0 || (r.missing && !r.locked) || r.running.length || r.cat === 'unknown';
        case 'running': return r.running.length > 0;
        case 'maxed': return isMax(r) && !r.running.length;
        case 'missing': return (r.missing && !r.locked) || r.unknownCost || r.unv || r.cat === 'unknown';
        default: return true;
      }
    });
    if (ui.q) { const q = ui.q.toLowerCase(); rows = rows.filter(function (r) { return r.name.toLowerCase().indexOf(q) >= 0; }); }
    const costNum = function (r) { const c = r.cost || {}; return r.cat === 'equipment' ? (c.starry || 0) * 1000 + (c.glowy || 0) * 10 + (c.shiny || 0) / 100 : Object.keys(c).reduce(function (s2, k) { return s2 + (k === 'D' ? c[k] * 100 : c[k]); }, 0); };
    const keyFn = { name: function (r) { return r.name.toLowerCase(); }, behind: function (r) { return r.behind; }, time: function (r) { return r.secs; }, cost: costNum, pct: function (r) { return r.sumMax ? r.sumL / r.sumMax : 1; }, cat: function (r) { return CP.CAT_ORDER.indexOf(r.cat) * 1000; } }[ui.sortKey];
    if (keyFn) rows = rows.slice().sort(function (a, b) { const x = keyFn(a), y = keyFn(b); return (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name)) * ui.sortDir; });
    const sortOpts = [['default', 'Category'], ['name', 'Name'], ['behind', 'Levels behind'], ['time', 'Time left'], ['cost', 'Cost left'], ['pct', '% done']];
    const statusOpts = [['notmax', 'Not maxed'], ['all', 'All'], ['running', 'Upgrading or researching'], ['maxed', 'Maxed'], ['missing', 'Needs data']];
    const th = function (label, key, cls) { const on = ui.sortKey === key; return '<th' + (cls ? ' class="' + cls + '"' : '') + '><button class="thsort" data-act="sortBy" data-v="' + key + '" aria-label="Sort by ' + esc(label) + '">' + esc(label) + (on ? (ui.sortDir > 0 ? ' ▲' : ' ▼') : '') + '</button></th>'; };
    let html = subtabs('items', [['h', 'Home village'], ['b', 'Builder Base']]) + '<section class="panel"><header><h1>Upgrades</h1></header>' +
      '<div class="chips" role="group" aria-label="Category">' + cats.map(function (c) { return '<button class="chip" data-act="itemsCat" data-v="' + c + '" aria-pressed="' + (ui.itemsCat === c) + '">' + esc(c === 'all' ? 'All' : (CP.CAT_LABEL[c] || c)) + '</button>'; }).join('') + '</div>' +
      '<div class="row"><input type="text" id="items-q" placeholder="Search" value="' + esc(ui.q) + '" data-input="itemsQ" aria-label="Search upgrades">' +
      '<label class="row small" for="items-status">Show <select id="items-status" data-change="status">' + statusOpts.map(function (o) { return '<option value="' + o[0] + '"' + (ui.status === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="row small" for="items-sort">Sort <select id="items-sort" data-change="sortKey">' + sortOpts.map(function (o) { return '<option value="' + o[0] + '"' + (ui.sortKey === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn sm" data-act="sortDir" aria-label="Reverse sort order">' + (ui.sortDir > 0 ? '↑ Low to high' : '↓ High to low') + '</button></div>' +
      '<span class="muted small">' + rows.length + ' shown · tap a row for levels · tap a column title to sort</span>' +
      '<div class="tablewrap"><table><thead><tr>' + th('Item', 'name') + '<th>Levels</th>' + th('% done', 'pct', 'n') + th('Behind', 'behind', 'n') + th('Cost left', 'cost', 'n') + th('Time left', 'time', 'n') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        const cnt = r.countCap !== null && r.countCap !== undefined ? ' <span class="muted tiny">' + r.have + '/' + (r.countAfterMerges !== undefined ? r.countAfterMerges : r.countCap) + '</span>' : '';
        const cost = costStr(r.cost);
        return '<tr class="click" data-act="openItem" data-id="' + esc(r.id) + '"><td>' + esc(r.name) + cnt + (r.unv ? ' <span class="pill warn">unverified</span>' : '') + (r.unknownCost ? ' <span class="pill warn">missing data</span>' : '') + '<div class="muted tiny">' + esc(CP.CAT_LABEL[r.cat] || r.cat) + '</div></td><td>' + levelsStr(r) + (r.cap ? ' <span class="muted tiny">max ' + r.cap + '</span>' : '') + '</td><td class="n">' + (r.locked || !r.sumMax ? '—' : Math.floor(100 * r.sumL / r.sumMax) + '%') + '</td><td class="n">' + (r.behind || (r.cap && !r.missing ? '<span class="pill max">max</span>' : '')) + '</td><td class="n">' + cost + '</td><td class="n">' + (r.secs ? CP.fmtDur(r.secs) : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
    return html;
  }
  function openItem(id) {
    const d = derive(); const r = d.sum.rows.find(function (x) { return x.id === id; }); if (!r) return;
    const e = r.e; const v = V();
    let h = '<header><h2>' + esc(r.name) + '</h2><button class="btn sm" data-act="closeSheet">Close</button></header>';
    h += '<div class="row">' + levelsStr(r) + ' <span class="muted small">TH' + d.state.th + ' max: L' + (r.cap || '?') + '</span></div>';
    if (e && e.L.length) {
      h += '<div class="tablewrap"><table><thead><tr><th class="n">Level</th><th class="n">Cost</th><th class="n">Time</th><th>Needs</th></tr></thead><tbody>' +
        e.L.map(function (row) {
          const cur = r.entries.some(function (x) { return x.lvl === row[0]; });
          const need = Object.keys(row[4] || {}).map(function (k) { return ({ t: 'TH', l: 'Lab', h: 'Hero Hall', p: 'Pet House', s: 'Blacksmith', b: 'BH', sl: 'Star Lab', ss: 'Sparky' }[k] || k) + ' ' + row[4][k]; }).join(', ');
          const cost = Array.isArray(row[1]) ? ['shiny', 'glowy', 'starry'].map(function (k, j) { return row[1][j] ? amt(row[1][j], k) : ''; }).join(' ') : (row[1] === null ? '?' : amt(row[1], row[2]));
          return '<tr' + (row.ov ? ' class="ov"' : '') + '><td class="n">' + row[0] + (cur ? ' ◂' : '') + (row[0] > r.cap ? ' <span class="muted tiny">later TH</span>' : '') + '</td><td class="n">' + cost + '</td><td class="n">' + CP.fmtDur(row[3]) + '</td><td class="small">' + esc(need) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    const lane = { hero: 'builder', defense: 'builder', trap: 'builder', army: 'builder', resource: 'builder', other: 'builder', troop: 'lab', spell: 'lab', siege: 'lab', pet: 'pet', equipment: 'ore' }[r.cat];
    const laneKey = r.v === 'b' ? (r.cat === 'troop' ? 'bblab' : 'bb') : lane;
    h += '<div class="row">' + (laneKey ? '<button class="btn primary" data-act="prioTop" data-lane="' + laneKey + '" data-id="' + esc(r.id) + '">Move to top of ' + esc(LANE_LABEL[laneKey] || 'Ore') + ' queue</button>' : '') +
      '<button class="btn" data-act="editDb" data-id="' + esc(r.id) + '">Correct database values</button></div>';
    const m = v.manual[r.id] || {};
    h += '<details><summary>Set level by hand</summary><p class="small muted">Use this when the export is missing or wrong for this item. Leave blank to use the export.</p><div class="fields"><label class="f"><span>Level</span><input type="number" id="man-lvl" value="' + esc(m.lvl !== undefined ? m.lvl : '') + '"></label><label class="f"><span>Count</span><input type="number" id="man-cnt" value="' + esc(m.cnt || '') + '"></label></div><div class="row"><button class="btn" data-act="saveManual" data-id="' + esc(r.id) + '">Save level</button><button class="btn" data-act="clearManual" data-id="' + esc(r.id) + '">Use export</button></div></details>';
    sheet(h);
  }

  // ---------- Plan ----------
  function pPlan(d, v) {
    const s = v.settings;
    const lanes = [['builder', 'Builders'], ['lab', 'Laboratory'], ['pet', 'Pet House'], ['bb', 'Builder Base'], ['bblab', 'Star Lab'], ['ore', 'Ore']];
    const cur = sub('plan', [['queue'], ['timeline'], ['rules']]);
    let html = subtabs('plan', [['queue', 'Queue order'], ['timeline', 'Timeline'], ['rules', 'Rules & dates']]);
    if (cur !== 'rules') html += '<div class="chips lanechips" role="group" aria-label="Queue">' + lanes.map(function (l) { return '<button class="chip" data-act="planLane" data-v="' + l[0] + '" aria-pressed="' + (ui.planLane === l[0]) + '">' + esc(l[1]) + (l[0] !== 'ore' && d.sch.laneEnd[l[0]] ? ' <span class="muted tiny">' + esc(day(d.sch.laneEnd[l[0]])) + '</span>' : '') + '</button>'; }).join('') + '</div>';
    if (cur === 'queue') html += queueHtml(d, ui.planLane);
    else if (cur === 'timeline') html += scheduleHtml(d, ui.planLane);
    else html += '<section class="panel"><header><h2>When each queue finishes</h2><span class="sub">game timers from the Database</span></header><div class="kpis">' + ['builder', 'lab', 'pet', 'bb', 'bblab'].map(function (l) { return kpi(LANE_LABEL[l], d.sch.laneEnd[l] ? day(d.sch.laneEnd[l]) : '—', 'queue finishes'); }).join('') + '</div></section>' +
      '<section class="panel"><header><h2>Rules and boosts</h2></header><div class="fields">' +
      fld('Builders', 'builders', s.builders || d.sch.builders, 'number', 'Home builders, incl. B.O.B') +
      fld('Heroes upgrading at once', 'maxHeroes', s.maxHeroes, 'number', '2 keeps 4 free for war') +
      fld('Builder time %', 'builderPct', s.builderPct, 'number', '80 = Gold Pass 20%') +
      fld('Lab time %', 'labPct', s.labPct, 'number') + fld('Pet time %', 'petPct', s.petPct, 'number') +
      fld('Cost %', 'costPct', s.costPct, 'number', 'For upgrades started before the date below') +
      fld('Discount until', 'discountUntil', s.discountUntil, 'datetime-local') +
      fld('Builder Base builders', 'bbBuilders', s.bbBuilders, 'number') + fld('Unknown time (days)', 'unknownDays', s.unknownDays, 'number', 'Used when a time is missing') +
      '</div></section>';
    return html;
  }
  function fld(label, key, val, type, hint) {
    return '<label class="f"><span>' + esc(label) + '</span><input type="' + type + '" id="set-' + key + '" data-setting="' + key + '" value="' + esc(val === undefined || val === null ? '' : val) + '">' + (hint ? '<span class="tiny">' + esc(hint) + '</span>' : '') + '</label>';
  }
  function queueHtml(d, lane) {
    const list = d.prio[lane] || []; const byId = {}; d.sum.rows.forEach(function (r) { byId[r.id] = r; });
    const removed = ((d.prio.removed || {})[lane]) || [];
    const candidates = d.sum.rows.filter(function (r) {
      if (!r.cap || list.some(function (p) { return p.id === r.id; })) return false;
      if (lane === 'ore') return r.cat === 'equipment' && r.behind > 0;
      if (lane === 'bb') return r.v === 'b' && r.cat !== 'troop' && r.cat !== 'wall' && r.behind > 0;
      if (lane === 'bblab') return r.v === 'b' && r.cat === 'troop' && r.behind > 0;
      if (r.v !== 'h' || r.behind <= 0) return false;
      return ({ builder: ['hero', 'defense', 'trap', 'army', 'resource', 'other'], lab: ['troop', 'spell', 'siege'], pet: ['pet'] }[lane] || []).indexOf(r.cat) >= 0 && r.id !== CP.ID.WALL;
    });
    let h = '<section class="panel"><header><h2>Queue order</h2><button class="btn sm" data-act="resetPrio" data-lane="' + lane + '">Reset to suggested</button></header>';
    if (lane === 'builder') h += '<p class="small muted">Heroes near the top take builders first, up to ' + esc(V().settings.maxHeroes) + ' at a time. Each hero upgrades one level at a time.</p>';
    h += '<div class="queue">' + list.map(function (p, i) {
      const r = byId[p.id]; if (!r) return '';
      const cur = r.entries.length ? Math.min.apply(null, r.entries.map(function (x) { return x.lvl; })) : 0;
      let opts = ''; for (let L = cur + 1; L <= r.cap; L++) opts += '<option value="' + L + '"' + (L === Math.min(p.target || r.cap, r.cap) ? ' selected' : '') + '>to ' + L + '</option>';
      return '<div class="qi"><span class="idx">' + (i + 1) + '</span><span>' + esc(r.name) + ' <span class="muted tiny">' + esc(CP.CAT_LABEL[r.cat] || '') + ' · L' + cur + (r.entries.length > 1 ? '+' : '') + '</span></span>' +
        '<select aria-label="Target level for ' + esc(r.name) + '" data-change="prioTarget" data-lane="' + lane + '" data-i="' + i + '">' + opts + '</select>' +
        '<span class="ctl"><button class="btn icon sm" title="Move to top" aria-label="Move to top" data-act="prioMove" data-lane="' + lane + '" data-i="' + i + '" data-to="top">⤒</button><button class="btn icon sm" aria-label="Move up" data-act="prioMove" data-lane="' + lane + '" data-i="' + i + '" data-to="up">↑</button><button class="btn icon sm" aria-label="Move down" data-act="prioMove" data-lane="' + lane + '" data-i="' + i + '" data-to="down">↓</button><button class="btn icon sm" aria-label="Remove" data-act="prioRemove" data-lane="' + lane + '" data-i="' + i + '">✕</button></span></div>';
    }).join('') + '</div>';
    if (candidates.length || removed.length) {
      h += '<div class="row"><select id="prio-add" aria-label="Add to queue">' + candidates.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>'; }).join('') + '</select><button class="btn sm" data-act="prioAdd" data-lane="' + lane + '">Add to queue</button></div>';
    }
    return h + '</section>';
  }
  function scheduleHtml(d, lane) {
    if (lane === 'ore') return oreHtml(d);
    const types = { builder: [['all', 'All'], ['hero', 'Heroes'], ['bld', 'Buildings'], ['trap', 'Traps']], lab: [['all', 'All'], ['troop', 'Troops'], ['spell', 'Spells'], ['siege', 'Sieges']] }[lane];
    const allT = d.sch.tasks.filter(function (t) { return t.lane === lane; });
    const tt = types ? ui.tlType : 'all';
    let tasks = allT.filter(function (t) { if (tt === 'all') return true; if (tt === 'bld') return ['defense', 'army', 'resource', 'other', 'townhall'].indexOf(t.cat) >= 0; return t.cat === tt; });
    if (ui.tlQ) { const q = ui.tlQ.toLowerCase(); tasks = tasks.filter(function (t) { return t.name.toLowerCase().indexOf(q) >= 0; }); }
    const show = ui.showAll ? tasks : tasks.slice(0, 40);
    let h = '<section class="panel"><header><h2>Timeline</h2><span class="sub">' + tasks.length + ' upgrades' + (tasks.length ? ' · last ' + day(tasks[tasks.length - 1].end) : '') + '</span></header>' +
      '<div class="row">' + (types ? '<div class="chips" role="group" aria-label="Show">' + types.map(function (o) { return '<button class="chip" data-act="tlType" data-v="' + o[0] + '" aria-pressed="' + (tt === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' : '') +
      '<input type="text" id="tl-q" data-input="tlQ" placeholder="Find in timeline" value="' + esc(ui.tlQ) + '" aria-label="Find in timeline"></div><div class="list">';
    let month = '';
    show.forEach(function (t) {
      const m = mf.format(new Date(t.end)); if (m !== month) { month = m; h += '<div class="li" style="grid-template-columns:1fr"><h3>' + esc(m) + '</h3></div>'; }
      const cost = t.cost === null || t.cost === undefined ? (t.running ? '' : '? cost') : amt(t.cost, t.res);
      h += '<div class="li lane-' + t.lane + '"><span class="dot"></span><div><div class="t">' + esc(t.name) + ' ' + t.from + ' → ' + t.to + (t.running ? ' <span class="pill run">running</span>' : '') + (t.unknown ? ' <span class="pill warn">time guessed</span>' : '') + '</div><div class="s">' + (t.running ? '' : 'start ' + esc(when(t.start)) + ' · ') + 'done ' + esc(when(t.end)) + '</div></div><div class="r">' + CP.fmtDur(t.secs) + '<div class="s">' + cost + '</div></div></div>';
    });
    h += '</div>';
    if (tasks.length > 40) h += '<button class="btn sm" data-act="showAll">' + (ui.showAll ? 'Show first 40' : 'Show all ' + tasks.length) + '</button>';
    return h + '</section>';
  }
  function oreHtml(d) {
    const v = V(); const inc = v.profile.ore.income || [33000, 2000, 150];
    const plan = CP.orePlan(d.sum, d.prio.ore, inc);
    let h = '<section class="panel"><header><h2>Ore plan</h2><span class="sub">at your monthly income</span></header><div class="fields">' +
      ['Shiny', 'Glowy', 'Starry'].map(function (n, i) { return '<label class="f"><span>' + resIcon(n.toLowerCase()) + ' ' + n + ' Ore / month</span><input type="number" id="inc-' + i + '" data-ore="' + i + '" value="' + esc(inc[i]) + '"></label>'; }).join('') + '</div>';
    h += '<div class="tablewrap"><table><thead><tr><th>Equipment</th><th class="n">Levels</th><th class="n">' + resIcon('shiny') + '</th><th class="n">' + resIcon('glowy') + '</th><th class="n">' + resIcon('starry') + '</th><th class="n">Done after</th></tr></thead><tbody>' +
      plan.map(function (p) { return '<tr><td>' + esc(p.name) + '<div class="muted tiny">' + esc((p.hero || '').replace(/-/g, ' ')) + '</div></td><td class="n">' + p.from + '→' + p.to + '</td><td class="n">' + CP.fmtNum(p.ore[0]) + '</td><td class="n">' + CP.fmtNum(p.ore[1]) + '</td><td class="n">' + CP.fmtNum(p.ore[2]) + '</td><td class="n">' + p.months.toFixed(1) + ' mo</td></tr>'; }).join('') + '</tbody></table></div>';
    return h + '</section>';
  }

  // ---------- Calendar ----------
  function pCalendar(d, v) {
    const now = new Date(); if (!ui.calMonth) ui.calMonth = [now.getFullYear(), now.getMonth()];
    const y = ui.calMonth[0], m = ui.calMonth[1];
    const first = new Date(y, m, 1); const startDow = (first.getDay() + 6) % 7; const start = new Date(y, m, 1 - startDow);
    const tasks = d.sch.tasks.filter(function (t) { return ui.calLanes[t.lane]; });
    const byDay = {}; tasks.forEach(function (t) { const k = new Date(t.end).toDateString(); (byDay[k] = byDay[k] || []).push(t); });
    const ccur = sub('calendar', [['month'], ['agenda']]);
    const lanesRow = '<div class="row small">' + [['builder', 'Builders'], ['lab', 'Lab'], ['pet', 'Pets'], ['bb', 'Builder Base'], ['bblab', 'Star Lab']].map(function (o) { return '<label class="row lane-' + o[0] + '" for="cal-' + o[0] + '"><input type="checkbox" id="cal-' + o[0] + '" data-calLane="' + o[0] + '"' + (ui.calLanes[o[0]] ? ' checked' : '') + '><span class="dot"></span>' + o[1] + '</label>'; }).join('') + '<button class="btn sm" data-act="ics">Export to phone calendar</button></div>';
    if (ccur === 'agenda') {
      const nowMs = Date.now(); const upcoming = tasks.filter(function (t) { return t.end >= nowMs - 3600000 && t.end <= nowMs + 60 * 86400000; }).sort(function (a, b) { return a.end - b.end; });
      let ag = subtabs('calendar', [['month', 'Month'], ['agenda', 'Agenda']]) + '<section class="panel"><header><h1>Next 60 days</h1><span class="sub">' + upcoming.length + ' finishes</span></header>' + lanesRow + '</section>';
      let dk = ''; let open = false;
      upcoming.forEach(function (t) { const k = new Date(t.end).toDateString(); if (k !== dk) { if (open) ag += '</div></section>'; dk = k; open = true; ag += '<section class="panel"><header><h2>' + esc(day(t.end)) + '</h2><span class="sub">' + esc(new Date(t.end).toLocaleDateString(undefined, { weekday: 'long' })) + '</span></header><div class="list">'; } ag += taskLi(t); });
      if (open) ag += '</div></section>'; if (!upcoming.length) ag += '<section class="panel"><p class="muted">Nothing finishes in the next 60 days.</p></section>';
      return ag;
    }
    let h = subtabs('calendar', [['month', 'Month'], ['agenda', 'Agenda']]) + '<section class="panel"><header><h1>' + esc(mf.format(first)) + '</h1><div class="row"><button class="btn sm" data-act="calMove" data-v="-1" aria-label="Previous month">‹</button><button class="btn sm" data-act="calToday">Today</button><button class="btn sm" data-act="calMove" data-v="1" aria-label="Next month">›</button></div></header>' +
      lanesRow + '<div class="cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (x) { return '<div class="dow">' + x + '</div>'; }).join('');
    for (let i = 0; i < 42; i++) {
      const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); const k = dt.toDateString(); const evs = byDay[k] || [];
      h += '<button class="d' + (dt.getMonth() !== m ? ' out' : '') + (k === now.toDateString() ? ' today' : '') + (ui.calSel === k ? ' sel' : '') + '" data-act="calSel" data-v="' + esc(k) + '" aria-label="' + esc(dt.toDateString() + ', ' + evs.length + ' finishes') + '"><span class="dn">' + dt.getDate() + '</span><span class="evs">' +
        evs.slice(0, 4).map(function (t) { return '<span class="ev lane-' + t.lane + '"><span class="dot"></span><span>' + esc(t.name) + '</span></span>'; }).join('') + (evs.length > 4 ? '<span class="tiny muted">+' + (evs.length - 4) + '</span>' : '') + '</span></button>';
      if (i === 34 && new Date(start.getFullYear(), start.getMonth(), start.getDate() + 35).getMonth() !== m) break;
    }
    h += '</div></section>';
    const selK = ui.calSel || now.toDateString(); const sel = (byDay[selK] || []).sort(function (a, b) { return a.end - b.end; });
    h += '<section class="panel"><header><h2>' + esc(selK) + '</h2><span class="sub">' + sel.length + ' finishing</span></header><div class="list">' + (sel.length ? sel.map(taskLi).join('') : '<p class="muted">Nothing finishes this day.</p>') + '</div></section>';
    return h;
  }

  // ---------- Reminders ----------
  const LANE_FREE = { builder: 'Builder free', lab: 'Lab free', pet: 'Pet House free', bb: 'Builder Base builder free', bblab: 'Star Lab free' };
  function vColor(vid) { const ids = Object.keys(APP.villages); const i = ids.indexOf(vid); return ['var(--accent)', 'var(--elixir)', 'var(--dark)', 'var(--good)', 'var(--bad)', 'var(--muted)'][i % 6]; }
  function allReminders() {
    const out = []; const now = Date.now(); const horizon = now + 14 * 86400000;
    Object.keys(APP.villages).forEach(function (vid) {
      const d = deriveFor(vid); if (!d.sch) return; const v = d.v;
      const planned = d.sch.tasks.filter(function (t) { return !t.running; });
      d.sch.tasks.forEach(function (t) {
        if (!t.running && !(ui.remPlanned && t.end <= horizon)) return;
        const next = planned.find(function (p) { return p.lane === t.lane && Math.abs(p.start - t.end) < 60000; });
        const id = vid + '|' + t.lane + '|' + t.name + '|' + t.to + '|' + Math.round(t.end / 60000);
        out.push({ id: id, vid: vid, vname: v.name, kind: t.running ? 'run' : 'plan', lane: t.lane, at: t.end,
          title: t.name + ' ' + t.from + ' → ' + t.to + ' done', sub: (LANE_FREE[t.lane] || 'Free') + (next ? ' · next: ' + next.name + ' ' + next.from + ' → ' + next.to : ''), done: !!APP.prefs.ack[id] });
      });
    });
    APP.reminders.forEach(function (r) {
      out.push({ id: 'c|' + r.id, rid: r.id, vid: r.vid, vname: r.vid === 'all' ? 'All villages' : ((APP.villages[r.vid] || {}).name || 'Deleted village'), kind: 'custom', at: r.at, title: r.title, sub: (r.notes || '') + (r.repeat && r.repeat !== 'none' ? (r.notes ? ' · ' : '') + 'repeats ' + r.repeat : ''), done: !!r.done, repeat: r.repeat });
    });
    return out.sort(function (a, b) { return a.at - b.at; });
  }
  function dueCount() { try { const now = Date.now(); return allReminders().filter(function (r) { return !r.done && r.at <= now; }).length; } catch (e) { return 0; } }
  function filteredReminders() {
    const now = Date.now(); const w = ui.remW === 'all' ? Infinity : now + (+ui.remW) * 86400000;
    return allReminders().filter(function (r) {
      if (ui.remV !== 'all' && r.vid !== ui.remV && r.vid !== 'all') return false;
      if (ui.remK === 'custom' && r.kind !== 'custom') return false;
      if (ui.remK === 'upgrades' && r.kind === 'custom') return false;
      if (!ui.remDone && r.done) return false;
      if (r.at > w) return false;
      return true;
    });
  }
  function pReminders(d, v) {
    const list = filteredReminders(); const now = Date.now();
    const sod = new Date(); sod.setHours(0, 0, 0, 0); const t0 = sod.getTime();
    const groups = [['Due now', function (r) { return r.at <= now; }], ['Later today', function (r) { return r.at < t0 + 86400000; }], ['Tomorrow', function (r) { return r.at < t0 + 2 * 86400000; }], ['This week', function (r) { return r.at < t0 + 7 * 86400000; }], ['Later', function () { return true; }]];
    const used = new Set();
    const vchips = [['all', 'All villages']].concat(Object.values(APP.villages).map(function (x) { return [x.id, x.name]; }));
    ui.remK = sub('reminders', [['all'], ['upgrades'], ['custom']]);
    let h = subtabs('reminders', [['all', 'All'], ['upgrades', 'Upgrades'], ['custom', 'My reminders']]) + '<section class="panel"><header><h1>Reminders</h1><span class="sub">every village together</span></header>' +
      '<div class="chips" role="group" aria-label="Village">' + vchips.map(function (c) { return '<button class="chip" data-act="remV" data-v="' + esc(c[0]) + '" aria-pressed="' + (ui.remV === c[0]) + '">' + (c[0] !== 'all' ? '<span class="dot" style="background:' + vColor(c[0]) + '"></span> ' : '') + esc(c[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="row small">' +
      '<label class="row" for="rem-w">Within <select id="rem-w" data-change="remW">' + [['1', '24 hours'], ['3', '3 days'], ['7', '7 days'], ['14', '14 days'], ['all', 'any time']].map(function (o) { return '<option value="' + o[0] + '"' + (ui.remW === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="row" for="rem-planned"><input type="checkbox" id="rem-planned" data-change="remPlanned"' + (ui.remPlanned ? ' checked' : '') + '> Include planned</label>' +
      '<label class="row" for="rem-done"><input type="checkbox" id="rem-done" data-change="remDone"' + (ui.remDone ? ' checked' : '') + '> Show done</label></div>' +
      '<div class="row"><button class="btn primary" data-act="remNew">Add reminder</button><button class="btn" data-act="remIcsAll">Add these to my calendar</button>' + notifyBtn() + '</div></section>';
    if (!list.length) h += '<section class="panel"><p class="muted">No reminders in this window.</p></section>';
    groups.forEach(function (g) {
      const items = list.filter(function (r) { return !used.has(r.id) && g[1](r); }); items.forEach(function (r) { used.add(r.id); });
      if (!items.length) return;
      h += '<section class="panel"><header><h2>' + g[0] + '</h2><span class="sub">' + items.length + '</span></header><div class="list">' + items.map(remLi).join('') + '</div></section>';
    });
    return h;
  }
  function remLi(r) {
    const now = Date.now(); const overdue = !r.done && r.at <= now;
    const kindPill = r.kind === 'custom' ? '<span class="pill">reminder</span>' : r.kind === 'run' ? '<span class="pill run">' + jobWord(r.lane) + '</span>' : '<span class="pill">planned</span>';
    return '<div class="li rem' + (r.done ? ' done' : '') + '"><span class="vbar" style="background:' + (r.vid === 'all' ? 'var(--ink)' : vColor(r.vid)) + '"></span><div><div class="t">' + esc(r.title) + '</div><div class="s"><b>' + esc(r.vname) + '</b> · ' + esc(when(r.at)) + (r.sub ? ' · ' + esc(r.sub) : '') + '</div><div class="row" style="margin-top:4px">' + kindPill +
      '<button class="btn sm" data-act="remDone" data-id="' + esc(r.id) + '">' + (r.done ? 'Undo' : 'Done') + '</button><button class="btn sm" data-act="remIcs" data-id="' + esc(r.id) + '">Add to calendar</button>' + (r.kind === 'custom' ? '<button class="btn sm" data-act="remEdit" data-id="' + esc(r.rid) + '">Edit</button>' : '') + '</div></div><div class="r' + (overdue ? ' due' : '') + '">' + (r.done ? 'done' : rel(r.at).replace('done', 'now')) + '</div></div>';
  }
  function notifyBtn() {
    if (FRAMED || typeof Notification === 'undefined') return '';
    if (Notification.permission === 'granted' && APP.prefs.notify) return '<button class="btn" data-act="notifyOff">Notifications on</button>';
    return '<button class="btn" data-act="notifyOn">Notify me while the app is open</button>';
  }
  function remForm(r) {
    r = r || { id: '', vid: APP.cur || 'all', title: '', at: Date.now() + 3600000, repeat: 'none', notes: '' };
    const local = new Date(r.at - new Date(r.at).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const vopts = [['all', 'All villages']].concat(Object.values(APP.villages).map(function (x) { return [x.id, x.name]; }));
    sheet('<header><h2>' + (r.id ? 'Edit reminder' : 'New reminder') + '</h2><button class="btn sm" data-act="closeSheet">Close</button></header>' +
      '<div class="fields"><label class="f" style="grid-column:1/-1"><span>What</span><input type="text" id="rf-title" value="' + esc(r.title) + '" placeholder="e.g. Gold Pass ends: dump storages into walls"></label>' +
      '<label class="f"><span>Village</span><select id="rf-vid">' + vopts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (r.vid === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span>When</span><input type="datetime-local" id="rf-at" value="' + esc(local) + '"></label>' +
      '<label class="f"><span>Repeat</span><select id="rf-rep">' + [['none', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly']].map(function (o) { return '<option value="' + o[0] + '"' + (r.repeat === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="f" style="grid-column:1/-1"><span>Notes</span><input type="text" id="rf-notes" value="' + esc(r.notes || '') + '"></label></div>' +
      '<div class="row"><button class="btn primary" data-act="remSave" data-id="' + esc(r.id) + '">Save reminder</button>' + (r.id ? '<button class="btn danger" data-act="remDelete" data-id="' + esc(r.id) + '">Delete</button>' : '') + '</div>');
    const el = document.getElementById('rf-title'); if (el) el.focus();
  }
  function remEvent(r) { return { start: r.at, title: r.vname + ': ' + r.title, desc: r.sub || '', uid: r.id }; }
  function notifyCheck() {
    if (FRAMED || typeof Notification === 'undefined' || Notification.permission !== 'granted' || !APP.prefs.notify) return;
    const now = Date.now(); let changed = false;
    allReminders().forEach(function (r) {
      if (r.done || r.at > now || r.at < now - 6 * 3600000 || APP.prefs.notified[r.id]) return;
      APP.prefs.notified[r.id] = now; changed = true;
      const opts = { body: r.vname + (r.sub ? ' · ' + r.sub : ''), tag: r.id, icon: 'icon-192.png' };
      if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(function (reg) { reg.showNotification(r.title, opts); }).catch(function () { });
      else { try { new Notification(r.title, opts); } catch (e) { } }
    });
    if (changed) { const keys = Object.keys(APP.prefs.notified); if (keys.length > 500) keys.sort(function (a, b) { return APP.prefs.notified[a] - APP.prefs.notified[b]; }).slice(0, keys.length - 500).forEach(function (k) { delete APP.prefs.notified[k]; }); save(); }
  }

  // ---------- Tools ----------
  function pTools(d, v) {
    const TT = [['books', 'Books'], ['walls', 'Walls'], ['items', 'Magic items'], ['helpers', 'Helpers'], ['crafted', 'Crafted']];
    if (v.snaps.length > 1) TT.splice(2, 0, ['report', 'Progress report']);
    const tcur = sub('tools', TT);
    let h = subtabs('tools', TT) + '<div class="grid2">';
    // books
    const opts = CP.bookOptions(ui.toolBook, d.sum, d.settings);
    if (tcur === 'books') h += '<section class="panel"><header><h2>Where to use a book</h2></header><div class="chips">' + Object.keys(CP.BOOKS).map(function (k) { return '<button class="chip" data-act="toolBook" data-v="' + k + '" aria-pressed="' + (ui.toolBook === k) + '">' + esc(CP.BOOKS[k].label) + '</button>'; }).join('') + '</div>' +
      '<p class="small muted">A book finishes the time left. Biggest saving first. Running = use now; next = start it, then book it; later = a longer step further up the levels.</p><div class="list">' +
      (opts.length ? opts.map(function (o) { return '<div class="li"><span class="pill ' + (o.running ? 'run' : '') + '">' + (o.running ? 'running' : o.later ? 'later' : 'next') + '</span><div><div class="t">' + esc(o.name) + ' ' + o.from + ' → ' + o.to + '</div></div><div class="r">' + CP.fmtDur(o.secs) + '</div></div>'; }).join('') : '<p class="muted">Nothing left to use it on.</p>') + '</div></section>';
    // walls
    const s = v.settings; const w = CP.wallCalc(d.sum, d.db, { wallDiscount: (+s.wallPct || 100) / 100 });
    if (w && tcur === 'walls') h += '<section class="panel"><header><h2>Wall calculator</h2><span class="sub">to L' + w.cap + '</span></header><div class="fields">' + fld('Cost %', 'wallPct', s.wallPct, 'number', '75 = 25% off') + '</div>' +
      '<div class="kpis">' + kpi('Gold/Elixir left', CP.fmtNum(w.total), w.per.map(function (p) { return p.cnt + '×L' + p.lvl; }).join(', ')) + kpi('Refills (both)', w.fillsBoth || '—', 'one refill = ' + CP.fmtNum(w.gold) + ' + ' + CP.fmtNum(w.elixir)) + kpi('Refills (one)', w.fillsGold || '—', 'Gold or Elixir only') + kpi('Wall Rings', w.rings ? CP.fmtNum(w.rings) : '—', 'if you used rings for everything') + '</div></section>';
    // progress report
    if (v.snaps.length > 1 && tcur === 'report') {
      const n = v.snaps.length; const ia = ui.diffA === null ? n - 2 : ui.diffA, ib = ui.diffB === null ? n - 1 : ui.diffB;
      const so = function (sel) { return v.snaps.map(function (sn, i) { return '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + esc(when(sn.ts)) + '</option>'; }).join(''); };
      let df2 = null; try { df2 = CP.diff(CP.parseExport(v.snaps[ia].raw, d.db), CP.parseExport(v.snaps[ib].raw, d.db), d.db); } catch (e) { }
      h += '<section class="panel"><header><h2>Progress report</h2></header><div class="row"><select id="diff-a" data-change="diffA" aria-label="From export">' + so(ia) + '</select><span>→</span><select id="diff-b" data-change="diffB" aria-label="To export">' + so(ib) + '</select></div>' + (df2 ? diffHtml(df2) : '') + '</section>';
    }
    // crafted + helpers
    const st = d.state;
    if (tcur === 'crafted' && !st.crafting) h += '<section class="panel"><p class="muted">No Crafting Station in this export.</p></section>';
    if (st.crafting && tcur === 'crafted') {
      h += '<section class="panel"><header><h2>Crafted defenses</h2><span class="sub">module levels</span></header><div class="tablewrap"><table><thead><tr><th>Defense</th><th>Modules</th></tr></thead><tbody>' + st.crafting.map(function (t) {
        const e = d.db.ent(t.data); const nm = e ? e.n : '#' + t.data;
        return '<tr><td>' + esc(nm) + '</td><td>' + t.modules.map(function (m) { const me = e && e.mods ? e.mods.find(function (x) { return x.id === m.data; }) : null; return '<span class="pill">' + esc(me ? me.n : '#' + m.data) + ' ' + m.lvl + '/' + (me ? me.L.length : '?') + '</span>'; }).join(' ') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
    }
    const helpers = d.sum.rows.filter(function (r) { return r.cat === 'helper'; });
    if (helpers.length && tcur === 'helpers') h += '<section class="panel"><header><h2>Helpers</h2></header><div class="list">' + helpers.map(function (r) { return '<div class="li"><span class="pill ' + (r.behind ? '' : 'max') + '">L' + (r.entries[0] ? r.entries[0].lvl : 0) + '/' + r.cap + '</span><div class="t">' + esc(r.name) + '</div><div class="r small">' + (r.behind ? costStr(r.cost) : 'max') + '</div></div>'; }).join('') + '</div></section>';
    // magic items inventory
    const inv = v.profile.items; const mi = ['Book of Building', 'Book of Fighting', 'Book of Spells', 'Book of Heroes', 'Book of Everything', 'Hammer of Building', 'Hammer of Fighting', 'Hammer of Spells', 'Hammer of Heroes', 'Builder Potion', 'Research Potion', 'Pet Potion', 'Hero Potion', 'Wall Ring'];
    if (tcur === 'items') h += '<section class="panel"><header><h2>Magic items</h2><span class="sub">your inventory (not in the export)</span></header><div class="fields">' + mi.map(function (n) { const k = n.replace(/\W/g, ''); return '<label class="f"><span>' + esc(n) + '</span><input type="number" min="0" id="mi-' + k + '" data-mi="' + esc(n) + '" value="' + esc(inv[n] || '') + '"></label>'; }).join('') + '</div></section>';
    return h + '</div>';
  }

  // ---------- Database ----------
  function pDatabase(d, v) {
    const views = [['health', 'Data health'], ['map', 'Key map'], ['edit', 'Edit entries']];
    if (ui.dbView && !ui.sub.database) ui.sub.database = ui.dbView;
    ui.dbView = sub('database', views);
    let h = subtabs('database', views) + '<section class="panel"><header><h1>Database</h1><span class="sub">' + esc(BASE.source) + ' · version ' + esc(BASE.version) + '</span></header></section>';
    if (ui.dbView === 'map') return h + pKeyMap(d, v);
    if (ui.dbView === 'edit') return h + pDbEdit(d, v);
    return h + pHealth(d, v);
  }
  function sevPill(sev) { return '<span class="pill ' + (sev === 'error' ? 'warn' : sev === 'warn' ? 'run' : '') + '">' + (sev === 'error' ? 'error' : sev === 'warn' ? 'warning' : 'info') + '</span>'; }
  function issueLi(x) { return '<div class="li">' + sevPill(x.sev) + '<div><div class="t">' + esc(x.name) + '</div><div class="s">' + esc(x.msg) + '</div></div>' + (x.id && d0().db.ent(x.id) ? '<button class="btn sm" data-act="editDb" data-id="' + esc(x.id) + '">Fix</button>' : '<span></span>') + '</div>'; }
  function d0() { return derive(); }
  function allUnknown(d) {
    const all = {};
    Object.values(APP.villages).forEach(function (vv) { try { const st = CP.parseExport(vv.snaps[vv.snaps.length - 1].raw, d.db); st.unknown.forEach(function (u) { all[u.id] = Object.assign({ villages: [] }, all[u.id] || u); all[u.id].villages.push(vv.name); }); } catch (e) { } });
    return all;
  }
  function pHealth(d, v) {
    const gaps = CP.dbGaps(d.db);
    const warns = d.state ? CP.villageWarnings(d.state, d.sum, d.db, d.sch, v.manual) : [];
    const unk = allUnknown(d);
    const cnt = function (arr, sev) { return arr.filter(function (x) { return x.sev === sev; }).length; };
    let h = '<section class="panel"><header><h2>Summary</h2><span class="sub">' + esc(v ? v.name : '') + '</span></header><div class="kpis">' +
      kpi('Missing keys', Object.keys(unk).length, 'IDs in your exports with no entry') +
      kpi('Village warnings', cnt(warns, 'error') + cnt(warns, 'warn'), cnt(warns, 'info') + ' more notes') +
      kpi('Database gaps', cnt(gaps, 'error') + cnt(gaps, 'warn'), 'missing costs, times or levels') +
      kpi('Database notes', cnt(gaps, 'info'), 'TH19 coverage, unverified entries') + '</div></section>';
    // missing keys
    h += '<section class="panel"><header><h2>Missing keys</h2><span class="sub">name them so they count</span></header>';
    const keys = Object.values(unk);
    h += keys.length ? '<div class="list">' + keys.map(function (u) {
      const nm = APP.ov.names[u.id] || {}; const k = String(u.id).replace(/\W/g, '');
      return '<div class="li" style="grid-template-columns:1fr"><div class="row"><span class="pill warn">#' + esc(u.id) + '</span><span class="small muted">' + esc(u.sec) + ' · L' + esc(u.lvl || '?') + ' · in ' + esc(u.villages.join(', ')) + '</span></div><div class="fields"><label class="f"><span>Name</span><input type="text" id="nm-' + k + '" value="' + esc(nm.n || '') + '" placeholder="e.g. Squad Barracks"></label><label class="f"><span>Type</span><select id="nc-' + k + '">' + CP.CAT_ORDER.map(function (c) { return '<option value="' + c + '"' + ((nm.c || guessCat(u.sec)) === c ? ' selected' : '') + '>' + esc(CP.CAT_LABEL[c]) + '</option>'; }).join('') + '</select></label></div><div class="row"><button class="btn sm primary" data-act="saveName" data-id="' + esc(u.id) + '" data-sec="' + esc(u.sec || '') + '">Save name</button></div></div>';
    }).join('') + '</div>' : '<p class="muted small">Every ID in your exports has an entry.</p>';
    const named = Object.keys(APP.ov.names);
    if (named.length) h += '<details><summary>Names you gave (' + named.length + ')</summary><div class="list">' + named.map(function (id) { const nm = APP.ov.names[id]; return '<div class="li"><span class="pill">#' + esc(id) + '</span><div><div class="t">' + esc(nm.n) + '</div><div class="s">' + esc(CP.CAT_LABEL[nm.c] || nm.c) + '</div></div><button class="btn sm danger" data-act="unName" data-id="' + esc(id) + '">Remove</button></div>'; }).join('') + '</div></details>';
    h += '</section>';
    // village warnings
    h += '<section class="panel"><header><h2>Warnings for ' + esc(v ? v.name : 'this village') + '</h2><span class="sub">from the latest export</span></header><div class="list">' + (warns.length ? warns.map(issueLi).join('') : '<p class="muted small">No warnings.</p>') + '</div></section>';
    // database gaps grouped
    const kinds = { 'no-levels': 'Entries with no levels', cost: 'Missing costs', time: 'Missing times', gap: 'Missing levels', unverified: 'Unverified entries', th19: 'No TH19 levels yet', count: 'No TH19 building count' };
    const groups = {}; gaps.forEach(function (g) { (groups[g.kind] = groups[g.kind] || []).push(g); });
    h += '<section class="panel"><header><h2>Database gaps</h2><span class="sub">' + gaps.length + ' items</span></header>' + Object.keys(kinds).filter(function (k) { return groups[k]; }).map(function (k) {
      const arr = groups[k];
      return '<details' + (arr[0].sev !== 'info' ? ' open' : '') + '><summary>' + esc(kinds[k]) + ' (' + arr.length + ')</summary><div class="list">' + arr.map(issueLi).join('') + '</div></details>';
    }).join('') + '<p class="small muted">The built-in data stops before the 16 Nov 2026 update, so TH19 levels and some new items are missing. Add them with Fix or in Edit entries.</p></section>';
    return h;
  }
  function pKeyMap(d, v) {
    const rows0 = CP.keyMap(d.db, d.state, APP.ov);
    const f = ui.mapF; const q = (ui.mapQ || '').toLowerCase();
    const rows = rows0.filter(function (r) {
      if (ui.mapV !== 'all' && r.v !== ui.mapV) return false;
      if (f === 'mine' && !r.have) return false;
      if (f === 'edited' && !r.edited) return false;
      if (f === 'named' && r.src !== 'named by you' && r.src !== 'added') return false;
      if (f === 'unv' && r.src !== 'release notes') return false;
      if (f === 'missing' && r.src !== 'missing') return false;
      if (q && (r.name.toLowerCase().indexOf(q) < 0 && r.key.indexOf(q) < 0 && (CP.CAT_LABEL[r.cat] || '').toLowerCase().indexOf(q) < 0)) return false;
      return true;
    });
    const fl = [['all', 'All'], ['mine', 'In this village'], ['edited', 'Edited'], ['named', 'Named by you'], ['unv', 'Unverified'], ['missing', 'Missing']];
    let h = '<section class="panel"><header><h2>Key map</h2><span class="sub">' + rows.length + ' of ' + rows0.length + ' keys</span></header>' +
      '<p class="small muted">Every export ID (the "data" number) and the entry it maps to. "Yours" shows the levels in ' + esc(v ? v.name : 'this village') + '\'s latest export.</p>' +
      '<div class="chips" role="group" aria-label="Filter keys">' + fl.map(function (x) { return '<button class="chip" data-act="mapF" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="row"><input type="text" id="map-q" data-input="mapQ" placeholder="Search name, key or type" value="' + esc(ui.mapQ || '') + '" aria-label="Search keys"><div class="chips" role="group" aria-label="Village">' + [['all', 'Both'], ['h', 'Home'], ['b', 'Builder Base']].map(function (x) { return '<button class="chip" data-act="mapV" data-v="' + x[0] + '" aria-pressed="' + (ui.mapV === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="tablewrap"><table><thead><tr><th class="n">Key</th><th>Entity</th><th class="n">Levels</th><th class="n">Yours</th><th>Source</th><th></th></tr></thead><tbody>' +
      rows.map(function (r) {
        const srcCls = r.src === 'missing' ? 'warn' : r.src === 'built-in' ? '' : 'run';
        return '<tr><td class="n tiny">' + esc(r.key) + '</td><td>' + esc(r.name) + '<div class="muted tiny">' + esc(CP.CAT_LABEL[r.cat] || r.cat) + ' · ' + (r.v === 'b' ? 'Builder Base' : 'Home') + (r.sec ? ' · export "' + esc(r.sec) + '"' : '') + '</div></td><td class="n">' + (r.levels ? r.levels + (r.top !== r.levels ? ' (to ' + r.top + ')' : '') : '—') + '</td><td class="n">' + (r.have ? esc(Array.from(new Set(r.have)).join(', ')) : '<span class="muted">—</span>') + '</td><td><span class="pill ' + srcCls + '">' + esc(r.src) + '</span>' + (r.edited ? ' <span class="pill run">edited</span>' : '') + '</td><td>' + (r.src === 'missing' ? '<button class="btn sm" data-act="dbView" data-v="health">Name it</button>' : '<button class="btn sm" data-act="editDb" data-id="' + esc(r.id) + '">Edit</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
    return h;
  }
  function pDbEdit(d, v) {
    let h = '<section class="panel"><header><h2>Edit entries</h2></header>' +
      '<details><summary>What was corrected already</summary><ul class="small">' + BASE.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></details>' +
      '<p class="small muted">Your edits are saved separately from the built-in data and go into your backup. Edited levels are highlighted.</p>' +
      '<input type="text" id="db-q" data-input="dbQ" placeholder="Search, e.g. Inferno" value="' + esc(ui.dbQ) + '" aria-label="Search the database">';
    const q = ui.dbQ.toLowerCase();
    const ents = d.db.all().filter(function (e) { return e.c !== 'crafted' && (!q || e.n.toLowerCase().indexOf(q) >= 0); }).sort(function (a, b) { return a.n.localeCompare(b.n); }).slice(0, q ? 40 : 0);
    if (ents.length) h += '<div class="list">' + ents.map(function (e) { return '<div class="li"><span class="pill">' + (e.v === 'b' ? 'BB' : 'Home') + '</span><div><div class="t">' + esc(e.n) + (e.hasOv ? ' <span class="pill run">edited</span>' : '') + '</div><div class="s">' + esc(CP.CAT_LABEL[e.c] || e.c) + ' · ' + e.L.length + ' levels · key ' + esc(String(e.id).split(':')[0]) + '</div></div><button class="btn sm" data-act="editDb" data-id="' + esc(e.id) + '">Edit</button></div>'; }).join('') + '</div>';
    else if (q) h += '<p class="muted">No match.</p>'; else h += '<p class="muted small">Type a name to find an entry, or open one from Upgrades or the Key map.</p>';
    return h + '</section>';
  }
  function guessCat(sec) { return { buildings: 'army', traps: 'trap', units: 'troop', siege_machines: 'siege', spells: 'spell', heroes: 'hero', pets: 'pet', equipment: 'equipment', helpers: 'helper', buildings2: 'other', units2: 'troop' }[sec] || 'unknown'; }
  function editDb(id) {
    const d = derive(); const e = d.db.ent(id); if (!e) return;
    let h = '<header><h2>Edit ' + esc(e.n) + '</h2><button class="btn sm" data-act="closeSheet">Close</button></header>' +
      '<p class="small muted">Type time as 7d, 10d 12h or 9.5 (days). Cost as 18.5M or 250K. Blank keeps the built-in value.</p>';
    const isEq = e.c === 'equipment';
    h += '<div class="tablewrap"><table><thead><tr><th class="n">Lvl</th><th>' + (isEq ? 'Ore (built-in)' : 'Cost') + '</th><th>Time</th><th>TH</th><th></th></tr></thead><tbody>' + e.L.map(function (r) {
      const k = r[0];
      return '<tr' + (r.ov ? ' class="ov"' : '') + '><td class="n">' + k + '</td><td>' + (isEq ? esc(r[1].map(CP.fmtNum).join(' / ')) : '<input type="text" id="ed-c-' + k + '" value="' + esc(r[1] === null ? '' : CP.fmtNum(r[1])) + '" aria-label="Cost level ' + k + '">') + '</td><td><input type="text" id="ed-t-' + k + '" value="' + esc(r[3] === null ? '' : CP.fmtDur(r[3])) + '" aria-label="Time level ' + k + '"></td><td><input type="number" id="ed-th-' + k + '" value="' + esc((r[4] || {}).t !== undefined ? r[4].t : ((r[4] || {}).b !== undefined ? r[4].b : '')) + '" aria-label="Town Hall for level ' + k + '" style="width:64px"></td><td class="small muted">' + esc(CP.RES_LABEL[r[2]] || r[2] || '') + '</td></tr>';
    }).join('') + '</tbody></table></div>' +
      '<div class="row"><button class="btn primary" data-act="saveDb" data-id="' + esc(id) + '">Save changes</button><button class="btn" data-act="addLevel" data-id="' + esc(id) + '">Add a level</button>' + (APP.ov.lv[id] ? '<button class="btn danger" data-act="resetDb" data-id="' + esc(id) + '">Undo my edits</button>' : '') + '</div>';
    sheet(h);
  }

  // ---------- Data ----------
  function pFiles(d, v) {
    const FT = v ? [['import', 'Import'], ['village', 'This village'], ['backup', 'Backup'], ['settings', 'Settings']] : [['import', 'Import'], ['backup', 'Backup'], ['settings', 'Settings']];
    const fcur = sub('files', FT);
    let h = subtabs('files', FT);
    if (fcur === 'import') h += '<section class="panel"><header><h1>Import a village export</h1></header>' +
      '<p class="small">In Clash of Clans, open Settings → More Settings → copy your village data, then paste it here or pick the saved file. The app reads the tag inside the export: a tag you already have is added to that village\'s history, a new tag makes a new village.</p>' +
      '<textarea id="imp-text" placeholder=\'{"tag":"#...","timestamp":...}\' aria-label="Paste village export"></textarea>' +
      (CAN_CLIP ? '<div class="row"><button class="btn primary" data-act="pasteClip">Paste export from clipboard</button></div>' : '') +
      '<div class="row"><button class="btn' + (CAN_CLIP ? '' : ' primary') + '" data-act="importExport">Import pasted export</button><label class="btn">Pick a file<input type="file" id="imp-file" accept=".json,.txt,application/json,text/plain" data-change="importFile" hidden></label></div></section>';
    if (v && fcur === 'village') {
      h += '<section class="panel"><header><h2>This village</h2><span class="sub">' + esc(v.tag) + ' · ' + v.snaps.length + ' export' + (v.snaps.length > 1 ? 's' : '') + '</span></header><div class="fields"><label class="f"><span>Name</span><input type="text" id="v-name" data-vfield="name" value="' + esc(v.name) + '"></label></div>' +
        '<label class="f"><span>Notes (things the export doesn\'t carry: war plans, goals, reminders)</span><textarea id="v-notes" data-vfield="notes" style="min-height:70px;font-family:inherit;font-size:14px">' + esc(v.profile.notes || '') + '</textarea></label>' +
        '<details><summary>Export history</summary><div class="list">' + v.snaps.map(function (sn, i) { return '<div class="li"><span class="pill">' + (i + 1) + '</span><div class="t">' + esc(when(sn.ts)) + '</div><button class="btn sm danger" data-act="delSnap" data-i="' + i + '">Delete</button></div>'; }).join('') + '</div></details>' +
        '<div class="row"><button class="btn danger" data-act="delVillage">Delete this village</button></div></section>';
    }
    if (fcur === 'settings') {
      const cm = APP.prefs.clipMode || 'offer';
      h += '<section class="panel"><header><h2>When the app opens</h2></header>' + (CAN_CLIP ? '<p class="small">The app can look at your clipboard for a village export that is newer than the one it has.</p><div class="chips" role="group" aria-label="Clipboard check">' + [['offer', 'Offer to import'], ['auto', 'Import automatically'], ['off', 'Don\'t check']].map(function (x) { return '<button class="chip" data-act="clipMode" data-v="' + x[0] + '" aria-pressed="' + (cm === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' : '<p class="small muted">Clipboard checks work in the installed app and the standalone file, not inside Claude.</p>') + '</section>' +
        '<section class="panel"><header><h2>Theme</h2></header><div class="chips" role="group" aria-label="Theme">' + [['system', 'Match phone'], ['light', 'Light'], ['dark', 'Dark']].map(function (x) { return '<button class="chip" data-act="theme" data-v="' + x[0] + '" aria-pressed="' + ((APP.prefs.theme || 'system') === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></section>';
    }
    if (fcur === 'backup') h += '<section class="panel"><header><h2>Backup your app data</h2></header><p class="small">Everything (villages, history, plans, database edits) is kept in this browser only. Save a backup file to keep it safe or move it to another device.</p>' +
      '<div class="row"><button class="btn primary" data-act="exportApp">Save backup file</button><button class="btn" data-act="copyApp">Copy backup text</button><label class="btn">Restore from file<input type="file" id="restore-file" accept=".json,application/json,text/plain" data-change="restoreFile" hidden></label><button class="btn" data-act="restoreText">Restore pasted backup</button></div>' +
      '<textarea id="restore-text" placeholder="Paste a backup here to restore it" aria-label="Paste backup"></textarea>' +
      '<div class="row"><button class="btn danger" data-act="resetAll">' + (Object.keys(SEED.villages || {}).length ? 'Start over with example data' : 'Clear all data') + '</button></div></section>';
    return h;
  }

  // ---------- sheet / toast ----------
  function sheet(html) { closeSheet(); const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'sheet'; bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>'; bg.addEventListener('click', function (ev) { if (ev.target === bg) closeSheet(); }); document.body.appendChild(bg); }
  function closeSheet() { const s = document.getElementById('sheet'); if (s) s.remove(); }
  // A toast right after a data change carries an Undo button.
  function toast(msg) { if (freshUndo) { freshUndo = null; toastAct(msg, 'undo', 'Undo'); return; } toastAct(msg); }
  function toastAct(msg, act, label) {
    document.querySelectorAll('.toast').forEach(function (x) { x.remove(); });
    const t = document.createElement('div'); t.className = 'toast' + (act ? ' has-act' : ''); t.setAttribute('role', 'status');
    const sp = document.createElement('span'); sp.textContent = msg; t.appendChild(sp);
    if (act) { const b = document.createElement('button'); b.setAttribute('data-act', act); b.textContent = label; t.appendChild(b); }
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, act ? 7000 : 2600);
  }
  function confirmBox(msg, onYes) { sheet('<header><h2>Are you sure?</h2></header><p>' + esc(msg) + '</p><div class="row"><button class="btn danger" id="yes-btn">Yes</button><button class="btn" data-act="closeSheet">Cancel</button></div>'); document.getElementById('yes-btn').onclick = function () { closeSheet(); onYes(); }; }

  async function saveFile(name, text, mime) {
    try {
      if (window.claude && window.claude.use) {
        const dl = await window.claude.use('downloads');
        if (dl) { await dl.save({ filename: name, data: text }); toast('Saved ' + name); return; }
      }
    } catch (e) { /* fall through */ }
    try {
      const blob = new Blob([text], { type: mime || 'application/json' }); const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      let framed = true; try { framed = window.top !== window.self; } catch (e) { }
      if (!framed) { toast('Saved ' + name); return; }
    } catch (e) { }
    showText(name, text);
  }
  function showText(name, text) {
    sheet('<header><h2>' + esc(name) + '</h2><button class="btn sm" data-act="closeSheet">Close</button></header><p class="small muted">If no file was saved, copy this text and keep it in a file named ' + esc(name) + '.</p><textarea id="out-text" readonly style="min-height:220px">' + esc(text) + '</textarea><div class="row"><button class="btn primary" id="copy-out">Copy</button></div>');
    document.getElementById('copy-out').onclick = function () { copyText(text); };
  }
  function copyText(text) { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast('Copied'); }, function () { toast('Copy failed — select the text and copy it'); }); else toast('Select the text and copy it'); }

  // ---------- import ----------
  function importExportText(text, nameHint) {
    let j; try { j = JSON.parse(text.trim()); } catch (e) { toast('That is not valid JSON. Paste the whole export.'); return; }
    if (j && j.villages && j.v) { restore(j); return; }
    if (!j || !j.tag) { toast('No village tag found in that text.'); return; }
    const db = CP.makeDB(BASE, APP.ov);
    try { CP.parseExport(j, db); } catch (e) { toast(e.message); return; }
    let vid = Object.keys(APP.villages).find(function (k) { return APP.villages[k].tag === j.tag; });
    if (!vid) {
      vid = 'v' + Date.now();
      APP.villages[vid] = { id: vid, name: nameHint || ('Village ' + j.tag), tag: j.tag, snaps: [], profile: { ore: { income: [33000, 2000, 150] }, items: {} }, settings: deepClone(DEFAULT_SETTINGS), manual: {} };
    }
    const v = APP.villages[vid]; const ts = (j.timestamp || Math.floor(Date.now() / 1000)) * 1000;
    if (v.snaps.some(function (s) { return s.ts === ts; })) { toast('That export is already saved.'); APP.cur = vid; save(); render(); return; }
    v.snaps.push({ ts: ts, raw: j }); v.snaps.sort(function (a, b) { return a.ts - b.ts; });
    APP.cur = vid; ui.offer = null; save(); ui.tab = 'home'; ui.sub.home = 'overview'; saveView(); render(); toast('Imported ' + v.name + ' (' + j.tag + ')');
  }
  function looksLikeExport(text) { return /^\s*\{[\s\S]*"tag"\s*:\s*"#/.test(text || '') && /"timestamp"/.test(text); }
  function pasteClip(quiet) {
    if (!CAN_CLIP) { if (!quiet) toast('Clipboard is not available here. Paste into the box in Data.'); return; }
    navigator.clipboard.readText().then(function (text) {
      if (!looksLikeExport(text)) { if (!quiet) toast('No village export on the clipboard. Copy it in the game first.'); return; }
      if (quiet && text === lastClip) return;
      lastClip = text;
      let j; try { j = JSON.parse(text); } catch (e) { if (!quiet) toast('The clipboard export is incomplete. Copy it again.'); return; }
      const ts = (j.timestamp || 0) * 1000;
      const known = Object.values(APP.villages).some(function (v) { return v.tag === j.tag && v.snaps.some(function (sn) { return sn.ts === ts; }); });
      if (known) { if (!quiet) toast('That export is already saved.'); return; }
      importExportText(text);
    }, function () { if (!quiet) toast('The browser blocked clipboard access. Allow it, or paste into the box in Data.'); });
  }
  function restore(j) {
    if (!j || !j.villages) { toast('That is not a Clash Planner backup.'); return; }
    APP = j; normalize(); save(); ui.tab = 'home'; saveView(); render(); toast('Backup restored');
  }

  // ---------- events ----------
  document.addEventListener('click', function (ev) {
    const tabBtn = ev.target.closest('[data-tab]');
    if (tabBtn && !tabBtn.hasAttribute('data-act')) { ev.preventDefault(); go(tabBtn.getAttribute('data-tab')); return; }
    const b = ev.target.closest('[data-act]'); if (!b) return;
    const act = b.getAttribute('data-act'); const v = V(); curAct = act;
    const lane = b.getAttribute('data-lane'); const i = +b.getAttribute('data-i'); const id = b.getAttribute('data-id');
    switch (act) {
      case 'thinSnaps': { const n = thinSnaps(); save(); render(); toast(n ? 'Removed ' + n + ' old export' + (n > 1 ? 's' : '') : 'Nothing old enough to remove. Delete a village or exports in Data.'); break; }
      case 'undo': drawerOpen(false); document.querySelectorAll('.toast').forEach(function (x) { x.remove(); }); undo(); break;
      case 'redo': drawerOpen(false); document.querySelectorAll('.toast').forEach(function (x) { x.remove(); }); redo(); break;
      case 'itemsV': ui.itemsV = b.getAttribute('data-v'); ui.itemsCat = 'all'; render(); break;
      case 'sub': { const pg = b.getAttribute('data-page'); ui.sub[pg] = b.getAttribute('data-v'); if (pg === 'items') ui.itemsCat = 'all'; saveView(); render(); const m = document.getElementById('main'); if (m) m.scrollTop = 0; showSelectedTab(); break; }
      case 'drawer': drawerOpen(true); break;
      case 'progCat': { const k = b.getAttribute('data-k'); ui.progOpen = ui.progOpen || {}; ui.progOpen[k] = !ui.progOpen[k]; render(); break; }
      case 'drawerClose': drawerOpen(false); break;
      case 'switchV': APP.cur = id; ui.diffA = ui.diffB = null; save(); drawerOpen(false); render(); break;
      case 'goSub': { const tb = b.getAttribute('data-tab'); ui.sub[tb] = b.getAttribute('data-v'); drawerOpen(false); go(tb); break; }
      case 'theme': APP.prefs.theme = b.getAttribute('data-v'); save(); render(); break;
      case 'clipMode': APP.prefs.clipMode = b.getAttribute('data-v'); delete APP.prefs.autoClip; save(); render(); if (APP.prefs.clipMode !== 'off') checkClip(); break;
      case 'offerYes': { const o = ui.offer; ui.offer = null; if (o) importExportText(o.text); break; }
      case 'offerNo': if (ui.offer) APP.prefs.clipSkip = ui.offer.key; ui.offer = null; save(); render(); break;
      case 'itemsCat': ui.itemsCat = b.getAttribute('data-v'); render(); break;
      case 'sortBy': { const k = b.getAttribute('data-v'); if (ui.sortKey === k) ui.sortDir = -ui.sortDir; else { ui.sortKey = k; ui.sortDir = (k === 'name' || k === 'pct') ? 1 : -1; } render(); break; }
      case 'sortDir': ui.sortDir = -ui.sortDir; render(); break;
      case 'tlType': ui.tlType = b.getAttribute('data-v'); render(); break;
      case 'openItem': openItem(id); break;
      case 'closeSheet': closeSheet(); break;
      case 'planLane': ui.planLane = b.getAttribute('data-v'); ui.showAll = false; ui.tlType = 'all'; render(); break;
      case 'showAll': ui.showAll = !ui.showAll; render(); break;
      case 'prioMove': editPrio(function (p) { const L = p[lane]; const x = L.splice(i, 1)[0]; const to = b.getAttribute('data-to'); const j = to === 'top' ? 0 : to === 'up' ? Math.max(0, i - 1) : Math.min(L.length, i + 1); L.splice(j, 0, x); }); break;
      case 'prioRemove': editPrio(function (p) { const x = p[lane].splice(i, 1)[0]; p.removed = p.removed || {}; p.removed[lane] = (p.removed[lane] || []).concat([x.id]); }); break;
      case 'prioAdd': { const sel = document.getElementById('prio-add'); if (!sel || !sel.value) break; const nid = sel.value; editPrio(function (p) { p[lane] = p[lane] || []; p[lane].push({ id: nid, target: 0 }); if (p.removed && p.removed[lane]) p.removed[lane] = p.removed[lane].filter(function (x) { return x !== nid; }); }); break; }
      case 'prioTop': editPrio(function (p) { p[lane] = p[lane] || []; p[lane] = p[lane].filter(function (x) { return x.id !== id; }); p[lane].unshift({ id: id, target: 0 }); if (p.removed && p.removed[lane]) p.removed[lane] = p.removed[lane].filter(function (x) { return x !== id; }); }); closeSheet(); toast('Moved to the top of the queue'); break;
      case 'resetPrio': editPrio(function (p) { const d = derive(); p[lane] = deepClone(d.defs[lane] || []); if (p.removed) p.removed[lane] = []; }); break;
      case 'calMove': { const d0 = new Date(ui.calMonth[0], ui.calMonth[1] + (+b.getAttribute('data-v')), 1); ui.calMonth = [d0.getFullYear(), d0.getMonth()]; render(); break; }
      case 'calToday': ui.calMonth = null; ui.calSel = null; render(); break;
      case 'calSel': ui.calSel = b.getAttribute('data-v'); render(); break;
      case 'ics': { const d = derive(); const t = d.sch.tasks.filter(function (x) { return x.end > Date.now() && ui.calLanes[x.lane]; }).slice(0, 150); saveFile(slug(v.name) + '-upgrades.ics', CP.ics(t, v.name), 'text/calendar'); break; }
      case 'toolBook': ui.toolBook = b.getAttribute('data-v'); render(); break;
      case 'remV': ui.remV = b.getAttribute('data-v'); render(); break;
      case 'remNew': remForm(null); break;
      case 'remEdit': remForm(APP.reminders.find(function (x) { return x.id === id; })); break;
      case 'remSave': {
        const title = document.getElementById('rf-title').value.trim(); const atv = document.getElementById('rf-at').value;
        if (!title || !atv) { toast('Add what and when.'); break; }
        const rec = { id: id || ('r' + Date.now()), vid: document.getElementById('rf-vid').value, title: title, at: new Date(atv).getTime(), repeat: document.getElementById('rf-rep').value, notes: document.getElementById('rf-notes').value.trim(), done: false };
        const i2 = APP.reminders.findIndex(function (x) { return x.id === rec.id; }); if (i2 >= 0) APP.reminders[i2] = rec; else APP.reminders.push(rec);
        save(); closeSheet(); render(); toast('Reminder saved'); break; }
      case 'remDelete': APP.reminders = APP.reminders.filter(function (x) { return x.id !== id; }); save(); closeSheet(); render(); toast('Reminder deleted'); break;
      case 'remDone': {
        if (id.indexOf('c|') === 0) {
          const r = APP.reminders.find(function (x) { return 'c|' + x.id === id; }); if (!r) break;
          if (!r.done && r.repeat && r.repeat !== 'none') { const step = r.repeat === 'daily' ? 86400000 : 7 * 86400000; do { r.at += step; } while (r.at <= Date.now()); toast('Next one: ' + when(r.at)); }
          else r.done = !r.done;
        } else { if (APP.prefs.ack[id]) delete APP.prefs.ack[id]; else APP.prefs.ack[id] = Date.now(); }
        save(); render(); break; }
      case 'remIcs': { const r = allReminders().find(function (x) { return x.id === id; }); if (r) saveFile('reminder.ics', CP.icsEvents([remEvent(r)]), 'text/calendar'); break; }
      case 'remIcsAll': { const list = filteredReminders().filter(function (r) { return !r.done && r.at > Date.now(); }).slice(0, 200); if (!list.length) { toast('Nothing upcoming to add.'); break; } saveFile('clash-reminders.ics', CP.icsEvents(list.map(remEvent)), 'text/calendar'); break; }
      case 'notifyOn': Notification.requestPermission().then(function (p) { if (p === 'granted') { APP.prefs.notify = true; save(); render(); toast('You\'ll get a notification when something is due while the app is open.'); notifyCheck(); } else toast('Notifications are blocked. Allow them in your browser settings.'); }); break;
      case 'notifyOff': APP.prefs.notify = false; save(); render(); break;
      case 'dbView': closeSheet(); ui.dbView = b.getAttribute('data-v'); ui.sub.database = ui.dbView; go('database'); break;
      case 'mapF': ui.mapF = b.getAttribute('data-v'); render(); break;
      case 'mapV': ui.mapV = b.getAttribute('data-v'); render(); break;
      case 'unName': delete APP.ov.names[id]; save(); render(); toast('Name removed'); break;
      case 'editDb': closeSheet(); editDb(id); break;
      case 'saveDb': saveDb(id); break;
      case 'addLevel': { const d = derive(); const e = d.db.ent(id); const nl = e.L.length ? e.L[e.L.length - 1][0] + 1 : 1; APP.ov.lv[id] = APP.ov.lv[id] || {}; APP.ov.lv[id][nl] = { cost: null, res: e.L.length ? e.L[e.L.length - 1][2] : '', secs: null, t: d.state ? d.state.th + 1 : null }; save(); render(); editDb(id); break; }
      case 'resetDb': delete APP.ov.lv[id]; save(); render(); editDb(id); toast('Back to built-in values'); break;
      case 'saveName': { const k = String(id).replace(/\W/g, ''); const n = document.getElementById('nm-' + k).value.trim(); const c = document.getElementById('nc-' + k).value; if (n) APP.ov.names[id] = { n: n, c: c, v: /2$/.test(b.getAttribute('data-sec') || '') ? 'b' : 'h' }; else delete APP.ov.names[id]; save(); render(); toast(n ? 'Saved name' : 'Name cleared'); break; }
      case 'saveManual': { const lvl = document.getElementById('man-lvl').value; const cnt = document.getElementById('man-cnt').value; if (lvl === '') delete v.manual[id]; else v.manual[id] = { lvl: +lvl, cnt: cnt ? +cnt : 1 }; save(); closeSheet(); render(); toast('Saved'); break; }
      case 'clearManual': delete v.manual[id]; save(); closeSheet(); render(); break;
      case 'importExport': importExportText(document.getElementById('imp-text').value); break;
      case 'pasteClip': pasteClip(false); break;
      case 'exportApp': saveFile('clash-planner-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(APP), 'application/json'); break;
      case 'copyApp': copyText(JSON.stringify(APP)); break;
      case 'restoreText': { let j; try { j = JSON.parse(document.getElementById('restore-text').value); } catch (e) { toast('That is not valid JSON.'); break; } restore(j); break; }
      case 'resetAll': confirmBox(Object.keys(SEED.villages || {}).length ? 'This replaces everything in this browser with the example villages. Save a backup first if you need it.' : 'This deletes all villages, plans and edits in this app. Save a backup first if you need it.', function () { APP = deepClone(SEED); normalize(); save(); render(); }); break;
      case 'delSnap': if (v.snaps.length <= 1) { toast('A village needs at least one export. Delete the village instead.'); break; } confirmBox('Delete the export from ' + when(v.snaps[i].ts) + '?', function () { v.snaps.splice(i, 1); save(); render(); }); break;
      case 'delVillage': confirmBox('Delete ' + v.name + ' and all its history and plans?', function () { delete APP.villages[v.id]; APP.cur = Object.keys(APP.villages)[0] || null; save(); render(); }); break;
    }
  });
  function saveDb(id) {
    const d = derive(); const e = d.db.ent(id); const o = APP.ov.lv[id] || {}; const base = BASE.e[id];
    e.L.forEach(function (r) {
      const k = r[0]; const ci = document.getElementById('ed-c-' + k), ti = document.getElementById('ed-t-' + k), hi = document.getElementById('ed-th-' + k);
      const brow = base ? base.L.find(function (x) { return x[0] === k; }) : null;
      const x = Object.assign({}, o[k] || {});
      if (ci) { const c = CP.parseNum(ci.value); if (c !== null && (!brow || brow[1] !== c)) x.cost = c; else delete x.cost; }
      if (ti) { const t = CP.parseDur(ti.value); if (t !== null && (!brow || brow[3] !== t)) x.secs = t; else delete x.secs; }
      if (hi && hi.value !== '') { const t = +hi.value; const bt = brow && brow[4] ? (brow[4].t !== undefined ? brow[4].t : brow[4].b) : undefined; if (t !== bt) x[e.v === 'b' ? 'b' : 't'] = t; }
      if (Object.keys(x).filter(function (kk) { return kk !== 'res'; }).length || (!brow && o[k])) o[k] = Object.assign(x, { res: x.res !== undefined ? x.res : r[2] }); else delete o[k];
    });
    if (Object.keys(o).length) APP.ov.lv[id] = o; else delete APP.ov.lv[id];
    save(); render(); closeSheet(); toast('Database updated — plans recalculated');
  }
  document.addEventListener('change', function (ev) {
    const t = ev.target; const k = t.getAttribute('data-change'); const v = V();
    curAct = t.hasAttribute('data-setting') ? 'setting' : 'input:' + (k || t.getAttribute('data-vfield') || t.getAttribute('data-mi') || t.getAttribute('data-ore') || 'field');
    if (t.hasAttribute('data-callane')) { ui.calLanes[t.getAttribute('data-callane')] = t.checked; render(); return; }
    if (t.hasAttribute('data-setting')) { v.settings[t.getAttribute('data-setting')] = t.value; save(); render(); return; }
    if (t.hasAttribute('data-ore')) { v.profile.ore.income[+t.getAttribute('data-ore')] = +t.value || 0; save(); render(); return; }
    if (t.hasAttribute('data-mi')) { v.profile.items[t.getAttribute('data-mi')] = +t.value || 0; save(); return; }
    if (t.hasAttribute('data-vfield')) { const f = t.getAttribute('data-vfield'); if (f === 'name') v.name = t.value.trim() || v.name; else v.profile[f] = t.value; save(); render(); return; }
    switch (k) {
      case 'progT': ui.progT = ui.progT || {}; ui.progT[APP.cur + ':' + t.getAttribute('data-vil')] = +t.value; render(); break;
      case 'village': APP.cur = t.value; ui.diffA = ui.diffB = null; save(); render(); break;
      case 'status': ui.status = t.value; render(); break;
      case 'remK': ui.remK = t.value; render(); break;
      case 'remW': ui.remW = t.value; render(); break;
      case 'remDone': ui.remDone = t.checked; render(); break;
      case 'remPlanned': ui.remPlanned = t.checked; render(); break;
      case 'sortKey': ui.sortKey = t.value; ui.sortDir = (t.value === 'name' || t.value === 'pct' || t.value === 'default') ? 1 : -1; render(); break;
      case 'calBB': ui.calBB = t.checked; render(); break;
      case 'prioTarget': { const lane = t.getAttribute('data-lane'), i = +t.getAttribute('data-i'); editPrio(function (p) { p[lane][i].target = +t.value; }); break; }
      case 'diffA': ui.diffA = +t.value; render(); break;
      case 'diffB': ui.diffB = +t.value; render(); break;
      case 'importFile': case 'restoreFile': { const f = t.files && t.files[0]; if (!f) break; f.text().then(function (txt) { if (k === 'importFile') importExportText(txt); else { try { restore(JSON.parse(txt)); } catch (e) { toast('That file is not a backup.'); } } }); break; }
    }
  });
  let qTimer = null;
  document.addEventListener('input', function (ev) {
    const t = ev.target; const k = t.getAttribute('data-input'); if (!k) return;
    clearTimeout(qTimer); qTimer = setTimeout(function () {
      const pos = t.selectionStart; const idn = t.id;
      if (k === 'itemsQ') ui.q = t.value; if (k === 'dbQ') ui.dbQ = t.value; if (k === 'tlQ') ui.tlQ = t.value; if (k === 'mapQ') ui.mapQ = t.value;
      render(); const el = document.getElementById(idn); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { } }
    }, 250);
  });
  function slug(s) { return String(s || 'village').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  // The open page and sub-tab survive a refresh or reopening the app: kept in the URL hash (#plan/timeline) and in localStorage.
  const VIEW_KEY = 'clashPlanner.view';
  function saveView() {
    const h = '#' + ui.tab + (ui.sub[ui.tab] ? '/' + ui.sub[ui.tab] : '');
    if (location.hash !== h) { try { history.replaceState(null, '', h); } catch (e) { } }
    try { localStorage.setItem(VIEW_KEY, JSON.stringify({ tab: ui.tab, sub: ui.sub })); } catch (e) { }
  }
  function readHash() { const p = location.hash.slice(1).split('/'); return TABS.some(function (t) { return t.id === p[0]; }) ? p : null; }
  function go(tab) { drawerOpen(false); ui.tab = tab; saveView(); render(); const m = document.getElementById('main'); if (m) m.scrollTop = 0; }
  window.addEventListener('hashchange', function () { drawerOpen(false); const p = readHash(); if (p && (p[0] !== ui.tab || (p[1] && p[1] !== ui.sub[p[0]]))) { ui.tab = p[0]; if (p[1]) ui.sub[p[0]] = p[1]; saveView(); render(); } });
  (function restoreView() {
    try { const sv = JSON.parse(localStorage.getItem(VIEW_KEY) || 'null'); if (sv && TABS.some(function (t) { return t.id === sv.tab; })) { ui.tab = sv.tab; ui.sub = sv.sub || {}; } } catch (e) { }
    const p = readHash(); if (p) { ui.tab = p[0]; if (p[1]) ui.sub[p[0]] = p[1]; }
  })();
  function checkClip() {
    if (!CAN_CLIP || document.visibilityState !== 'visible') return;
    const mode = APP.prefs.clipMode || (APP.prefs.autoClip ? 'auto' : 'offer');
    if (mode === 'off') return;
    navigator.clipboard.readText().then(function (text) {
      if (!looksLikeExport(text)) return;
      let j; try { j = JSON.parse(text); } catch (e) { return; }
      const ts = (j.timestamp || 0) * 1000; const key = j.tag + '|' + ts;
      const vid = Object.keys(APP.villages).find(function (k) { return APP.villages[k].tag === j.tag; });
      const vv = vid ? APP.villages[vid] : null;
      const latest = vv && vv.snaps.length ? vv.snaps[vv.snaps.length - 1].ts : 0;
      if (vv && ts <= latest) return;
      if (mode === 'auto') { importExportText(text); return; }
      if (APP.prefs.clipSkip === key || (ui.offer && ui.offer.key === key)) return;
      ui.offer = { text: text, tag: j.tag, ts: ts, vname: vv ? vv.name : null, key: key }; render();
    }, function () { });
  }
  window.addEventListener('focus', checkClip);
  document.addEventListener('visibilitychange', checkClip);
  document.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z' || ev.key === 'y') && !/INPUT|TEXTAREA|SELECT/.test((ev.target.tagName || ''))) { ev.preventDefault(); if (ev.key === 'y' || ev.shiftKey) redo(); else undo(); return; }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { if (document.getElementById('sheet')) closeSheet(); else if (ui.drawer) drawerOpen(false); } });
  setInterval(function () { notifyCheck(); if (!document.getElementById('sheet') && ['home', 'calendar', 'reminders'].indexOf(ui.tab) >= 0 && document.activeElement && document.activeElement.tagName !== 'INPUT') render(); }, 60000);
  lastJSON = JSON.stringify(APP); lastSig = sig(lastJSON);
  render();
  setTimeout(notifyCheck, 2000);
  setTimeout(checkClip, 700);
})();
