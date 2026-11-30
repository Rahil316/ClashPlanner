// ---------- Database checks ----------
// validateDB(db) checks the shape of every item, with your Database edits applied (db from makeDB). It returns
// [{id, name, sev: "error", kind: "invalid", msg}] in the same form as dbGaps, so Data health can list both, and the
// test runs it on data/db.json. tools/build_db.py checks the same rules before it writes the file.
const VALID = {
  maxLevel: 300,
  maxCost: 2000000000,
  maxSecs: 90 * DAY,
  maxReq: 60,
  maxCount: 1000,
  req: { t: 1, l: 1, h: 1, p: 1, s: 1, b: 1, sl: 1, ss: 1 },
  // A list, not an object: in an object literal `__proto__: 1` sets the prototype instead of adding a key.
  bad: ["__proto__", "constructor", "prototype"],
};
function isWhole(v, lo, hi) {
  return typeof v === "number" && Math.floor(v) === v && v >= lo && v <= hi;
}
function badKeyPath(o, path, depth) {
  if (!o || typeof o !== "object" || depth > 8) return null;
  const keys = Object.getOwnPropertyNames(o);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (VALID.bad.indexOf(k) >= 0) return path + k;
    const hit = badKeyPath(o[k], path + k + ".", depth + 1);
    if (hit) return hit;
  }
  return null;
}
function rowProblems(r, ore) {
  const out = [];
  if (!Array.isArray(r) || r.length < 5)
    return ["a level is not [level, cost, resource, time, needs]"];
  const L = r[0];
  if (!isWhole(L, 1, VALID.maxLevel))
    out.push("level " + JSON.stringify(L) + " is not a level number");
  const at = "level " + L + ": ";
  if (ore) {
    if (
      !Array.isArray(r[1]) ||
      r[1].length !== 3 ||
      !r[1].every(function (n) {
        return isWhole(n, 0, VALID.maxCost);
      })
    )
      out.push(at + "ore cost must be three amounts (shiny, glowy, starry)");
  } else if (r[1] !== null && !isWhole(r[1], 0, VALID.maxCost))
    out.push(at + "cost is not an amount");
  if (!Object.prototype.hasOwnProperty.call(RES_LABEL, r[2]))
    out.push(at + "unknown resource " + JSON.stringify(r[2]));
  if (r[3] !== null && !isWhole(r[3], 0, VALID.maxSecs))
    out.push(at + "time is not a number of seconds up to 90 days");
  if (!r[4] || typeof r[4] !== "object" || Array.isArray(r[4]))
    out.push(at + "requirements are not a list of buildings");
  else
    Object.keys(r[4]).forEach(function (k) {
      if (!VALID.req[k]) out.push(at + "unknown requirement " + k);
      else if (!isWhole(r[4][k], 0, k === "ss" ? VALID.maxCount : VALID.maxReq))
        out.push(at + "requirement " + k + " is not a level");
    });
  return out;
}
function levelProblems(L, ore, label) {
  const out = [];
  if (!Array.isArray(L)) return [label + "levels are not a list"];
  let prev = 0;
  L.forEach(function (r) {
    rowProblems(r, ore).forEach(function (m) {
      out.push(label + m);
    });
    if (Array.isArray(r) && typeof r[0] === "number") {
      if (r[0] <= prev) out.push(label + "levels out of order at " + r[0]);
      prev = r[0];
    }
  });
  return out;
}
function validateDB(db) {
  const out = [];
  const push = function (e, id, msg) {
    out.push({
      id: id,
      name: (e && typeof e.n === "string" && e.n) || "#" + id,
      sev: "error",
      kind: "invalid",
      msg: msg,
    });
  };
  const bad = badKeyPath(db.base, "", 0) || badKeyPath(db.ov, "ov.", 0);
  if (bad) push(null, "db", "forbidden key " + bad);
  const all = db.all();
  const heroes = {};
  all.forEach(function (e) {
    if (e && e.c === "hero" && e.v === "h" && e.slug) heroes[e.slug] = 1;
  });
  const names = {};
  all.forEach(function (e) {
    const id = String(e.id);
    const msgs = [];
    if (
      typeof e.n !== "string" ||
      !e.n.trim() ||
      e.n.length > 80 ||
      /[\u0000-\u001f]/.test(e.n)
    )
      msgs.push("name is missing or not plain text");
    if (e.v !== "h" && e.v !== "b") msgs.push("village is not home or builder");
    if (!Object.prototype.hasOwnProperty.call(CAT_LABEL, e.c))
      msgs.push("unknown category " + JSON.stringify(e.c));
    const nk = String(e.n).toLowerCase() + "|" + e.v;
    if (names[nk])
      msgs.push("same name as #" + names[nk] + " in the same village");
    else names[nk] = id;
    if (!Array.isArray(e.L)) msgs.push("levels are not a list");
    else {
      if (!e.L.length && e.c !== "crafted" && !e.user)
        msgs.push("has no levels");
      Array.prototype.push.apply(
        msgs,
        levelProblems(e.L, e.c === "equipment", ""),
      );
    }
    if (e.sc)
      Array.prototype.push.apply(
        msgs,
        levelProblems(e.sc, false, "supercharge "),
      );
    (e.mods || []).forEach(function (m) {
      Array.prototype.push.apply(
        msgs,
        levelProblems(m && m.L, false, ((m && m.n) || "module") + " "),
      );
    });
    ["cnt", "cntm"].forEach(function (f) {
      if (!e[f]) return;
      Object.keys(e[f]).forEach(function (t) {
        if (!/^\d{1,2}$/.test(t) || !isWhole(e[f][t], 0, VALID.maxCount))
          msgs.push("count for hall " + t + " is not a number");
      });
    });
    if (e.c === "equipment" && !heroes[e.hero])
      msgs.push("hero " + JSON.stringify(e.hero) + " is not a home hero");
    msgs.forEach(function (m) {
      push(e, id, m);
    });
  });
  Object.keys(ID).forEach(function (k) {
    if (!db.ent(ID[k]))
      push(null, ID[k], "missing; the app looks this item up by its id");
  });
  return out;
}
