const CP = window.CP;
const BASE = JSON.parse(document.getElementById("db-json").textContent);
const SEED = JSON.parse(document.getElementById("seed-json").textContent);
// Hero equipment rankings and how each piece is obtained (data/equipment.json, curated and sourced).
const EQ = JSON.parse(document.getElementById("eq-json").textContent);
// Researched upgrade order by Town Hall (data/priorities.json), used for the default Plan queues.
const PRIO = JSON.parse(document.getElementById("prio-json").textContent);
const KEY = "clashPlanner.v1";
// Filled in by tools/build.py from VERSION in sw.js (changes on --bump). APP_STAGE is shown after it ("" when stable).
const APP_VERSION = "__CP_VERSION__";
const APP_STAGE = "beta";
const REPO_URL = "https://github.com/Rahil316/ClashPlanner";
const TABS = [
  {
    id: "home",
    label: "Home",
    icon: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  },
  {
    id: "items",
    label: "Upgrades",
    icon: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  },
  { id: "plan", label: "Plan", icon: '<path d="M4 5h16v14H4zM8 9h8M8 13h5"/>' },
  // top: icon button on the right of the header on phones (not in the bottom bar); in the side rail on wide screens.
  {
    id: "calendar",
    top: 1,
    label: "Calendar",
    icon: '<path d="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4"/>',
  },
  {
    id: "reminders",
    top: 1,
    label: "Reminders",
    icon: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  },
  {
    id: "tools",
    label: "Tools",
    icon: '<path d="M14 7l3-3 3 3-3 3M4 20l9-9M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>',
  },
  {
    id: "database",
    more: 1,
    label: "Database",
    icon: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  },
  {
    id: "files",
    more: 1,
    label: "Data",
    icon: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
  },
  // menu: only in the side menu (drawer), never in the bottom bar or side rail.
  {
    id: "settings",
    menu: 1,
    label: "Settings",
    icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  },
];
const LANE_LABEL = {
  builder: "Builders",
  lab: "Laboratory",
  pet: "Pet House",
  bb: "Builder Base",
  bblab: "Star Lab",
};
const DEFAULT_SETTINGS = {
  builders: 0,
  maxHeroes: 2,
  builderPct: 100,
  labPct: 100,
  petPct: 100,
  costPct: 100,
  discountUntil: "",
  bbBuilders: 2,
  unknownDays: 7,
  wallPct: 100,
};

let APP = load() || deepClone(SEED);
normalize();
let ui = {
  sub: {},
  drawer: false,
  vsheet: false,
  offer: null,
  tab: "home",
  remV: "all",
  remW: "7",
  remWk: "any",
  remDone: false,
  remPlanned: true,
  itemsCat: "all",
  itemsBy: "worker",
  itemsShut: {},
  status: "notmax",
  sortKey: "prio",
  sortDir: 1,
  tlType: "all",
  tlVil: "h",
  tlWork: "all",
  qEdit: false,
  tlQ: "",
  calLanes: { builder: true, lab: true, pet: true, bb: false, bblab: false },
  calDays: 60,
  hideMaxed: true,
  itemsV: "h",
  q: "",
  calMonth: null,
  calSel: null,
  dbQ: "",
  dbSel: null,
  dbView: "health",
  mapF: "all",
  mapV: "all",
  mapQ: "",
  toolBook: "building",
  diffA: null,
  diffB: null,
  planLane: "builder",
  showAll: false,
};
let saveOK = true;
let FRAMED = true;
try {
  FRAMED = window.top !== window.self;
} catch (e) {}
const CAN_CLIP =
  !FRAMED && !!(navigator.clipboard && navigator.clipboard.readText);
let lastClip = "";
let cache = null;

function deepClone(o) {
  return JSON.parse(JSON.stringify(o));
}
function esc(s) {
  return String(s === null || s === undefined ? "" : s).replace(
    /[&<>"']/g,
    function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    },
  );
}
function load() {
  try {
    const s = localStorage.getItem(KEY);
    return s ? JSON.parse(s) : null;
  } catch (e) {
    return null;
  }
}
// ---------- undo / redo ----------
// Every save that changes your data (not just display prefs) keeps the previous state, so any action can be undone.
// Kept for this session (sessionStorage), up to UNDO_MAX steps. Typing in one field counts as one step.
const UNDO_KEY = "clashPlanner.undo",
  UNDO_MAX = 25;
const SKIP_PREFS = {
  theme: 1,
  clipMode: 1,
  clipSkip: 1,
  notify: 1,
  notified: 1,
  autoClip: 1,
  startMode: 1,
  startVid: 1,
  cur: 1,
};
const ACT_LABEL = {
  eqOreQueue: "Equipment queue from rankings",
  potionFx: "Potion effect changed",
  remDone: "Marked done",
  remAllDone: "Marked done",
  remDelete: "Reminder deleted",
  remSave: "Reminder saved",
  delSnap: "Export deleted",
  delVillage: "Village deleted",
  resetAll: "All data cleared",
  resetPrio: "Order reset",
  import: "Export imported",
  restore: "Backup restored",
  moveUp: "Order changed",
  moveDown: "Order changed",
  moveTop: "Order changed",
  prioDel: "Removed from plan",
  prioAdd: "Added to plan",
  setting: "Setting changed",
  thinSnaps: "Old exports thinned",
  pasteClip: "Export imported",
  offerYes: "Export imported",
  importText: "Export imported",
  unName: "Name removed",
  addLevel: "Level added",
  resetDb: "Database edits cleared",
  saveName: "Name saved",
  saveManual: "Level saved",
  clearManual: "Level cleared",
  remSnooze: "Reminder moved",
  magicSave: "Item added",
  magicDel: "Item removed",
  magicClearOld: "Old items cleared",
  "input:autoHelpers": "Helper setting changed",
};
let UNDO = [],
  REDO = [],
  curAct = "",
  lastJSON = null,
  lastSig = null,
  lastPush = { label: "", t: 0 },
  freshUndo = null,
  restoring = false;
try {
  const u = JSON.parse(sessionStorage.getItem(UNDO_KEY) || "null");
  if (u) {
    UNDO = u.undo || [];
    REDO = u.redo || [];
  }
} catch (e) {}
function sig(json) {
  return JSON.stringify(JSON.parse(json), function (k, val) {
    return SKIP_PREFS[k] ? undefined : val;
  });
}
function keepUndo() {
  try {
    sessionStorage.setItem(
      UNDO_KEY,
      JSON.stringify({ undo: UNDO, redo: REDO }),
    );
  } catch (e) {
    UNDO = UNDO.slice(-5);
    try {
      sessionStorage.setItem(
        UNDO_KEY,
        JSON.stringify({ undo: UNDO, redo: [] }),
      );
    } catch (e2) {}
  }
}
function save(label) {
  cache = null;
  cacheAll = {};
  const json = JSON.stringify(APP);
  if (lastJSON === null) {
    lastJSON = json;
    lastSig = sig(json);
  }
  if (!restoring && json !== lastJSON) {
    const sg = sig(json);
    if (sg !== lastSig) {
      const lb = label || ACT_LABEL[curAct] || "Change saved";
      const now = Date.now();
      const merge =
        lb === lastPush.label &&
        now - lastPush.t < 2500 &&
        curAct.indexOf("input:") === 0;
      if (!merge) {
        UNDO.push({ json: lastJSON, label: lb });
        if (UNDO.length > UNDO_MAX) UNDO.shift();
        REDO = [];
        keepUndo();
      }
      lastPush = { label: lb, t: now };
      lastSig = sg;
      freshUndo = lb;
      setTimeout(function () {
        if (freshUndo) toast(freshUndo);
      }, 0);
    }
  }
  lastJSON = json;
  try {
    localStorage.setItem(KEY, json);
    saveOK = true;
  } catch (e) {
    saveOK = false;
    freshUndo = null;
  }
}
function applyState(json) {
  const keep = {};
  Object.keys(SKIP_PREFS).forEach(function (k) {
    if (k !== "cur" && APP.prefs && APP.prefs[k] !== undefined)
      keep[k] = APP.prefs[k];
  });
  const cur0 = APP.cur;
  APP = JSON.parse(json);
  normalize();
  Object.assign(APP.prefs, keep);
  if (APP.villages[cur0]) APP.cur = cur0;
  restoring = true;
  save();
  restoring = false;
  lastSig = sig(lastJSON);
  ui.offer = null;
  render();
}
function undo() {
  const u = UNDO.pop();
  if (!u) {
    toast("Nothing to undo");
    return;
  }
  REDO.push({ json: lastJSON, label: u.label });
  keepUndo();
  applyState(u.json);
  toastAct("Undone: " + u.label, "redo", "Redo");
}
function redo() {
  const r = REDO.pop();
  if (!r) {
    toast("Nothing to redo");
    return;
  }
  UNDO.push({ json: lastJSON, label: r.label });
  keepUndo();
  applyState(r.json);
  toastAct("Redone: " + r.label, "undo", "Undo");
}
function normalize() {
  APP.v = 1;
  APP.prefs = APP.prefs || {};
  APP.prefs.ack = APP.prefs.ack || {};
  APP.prefs.notified = APP.prefs.notified || {};
  APP.reminders = APP.reminders || [];
  APP.villages = APP.villages || {};
  APP.ov = APP.ov || { lv: {}, names: {}, ents: {} };
  ["lv", "names", "ents", "magic"].forEach(function (k) {
    APP.ov[k] = APP.ov[k] || {};
  });
  Object.values(APP.villages).forEach(function (v) {
    v.snaps = v.snaps || [];
    v.profile = v.profile || {};
    v.settings = Object.assign({}, DEFAULT_SETTINGS, v.settings || {});
    v.manual = v.manual || {};
    v.magic = v.magic || [];
    v.profile.ore = v.profile.ore || { income: [33000, 2000, 150] };
    v.profile.items = v.profile.items || {};
  });
  if (APP.prefs.autoClip && !APP.prefs.clipMode) APP.prefs.clipMode = "auto";
  delete APP.prefs.autoClip;
  if (!APP.cur || !APP.villages[APP.cur])
    APP.cur = Object.keys(APP.villages)[0] || null;
}
// Icon for a worker lane (category icons from CAT_ICON), as in the Upgrades groups.
const LANE_ICO = {
  builder: "townhall",
  lab: "spell",
  pet: "pet",
  bb: "townhall",
  bblab: "troop",
  ore: "equipment",
};
