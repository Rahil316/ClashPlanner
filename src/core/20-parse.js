// ---------- Parse export ----------
const SECTIONS = {
  buildings: "h",
  traps: "h",
  units: "h",
  siege_machines: "h",
  spells: "h",
  heroes: "h",
  guardians: "h",
  pets: "h",
  equipment: "h",
  helpers: "h",
  buildings2: "b",
  traps2: "b",
  units2: "b",
  heroes2: "b",
};
function parseExport(raw, db) {
  const j = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!j || typeof j !== "object" || !j.tag)
    throw new Error('This does not look like a village export (no "tag").');
  const items = {};
  const unknown = {};
  const lockedEq = [];
  let crafting = null;
  // Crafting Station module upgrades take a builder. Their timers sit inside the station entry, which isn't an item.
  const craftRun = [];
  let th = 0,
    bh = 0,
    thWeapon = null;
  Object.keys(SECTIONS).forEach(function (sec) {
    (j[sec] || []).forEach(function (x) {
      if (x.data === 1000097 && x.types) {
        crafting = x.types;
        // The timer sits on the module being upgraded; also read one on a defense or the station in case it moves.
        if (x.timer)
          craftRun.push({
            def: null,
            mod: null,
            lvl: x.lvl || 0,
            timer: x.timer,
          });
        x.types.forEach(function (t) {
          if (t.timer)
            craftRun.push({
              def: t.data,
              mod: null,
              lvl: t.lvl || 0,
              timer: t.timer,
            });
          (t.modules || []).forEach(function (m) {
            if (m.timer)
              craftRun.push({
                def: t.data,
                mod: m.data,
                lvl: m.lvl || 0,
                timer: m.timer,
              });
          });
        });
        return;
      }
      let id = String(x.data);
      let e = db.ent(id);
      if (SECTIONS[sec] === "b" && db.ent(id + ":b")) {
        id = id + ":b";
        e = db.ent(id);
      }
      if (!e) {
        unknown[id] = unknown[id] || {
          id: id,
          sec: sec,
          v: SECTIONS[sec],
          lvl: x.lvl,
        };
      }
      // The export lists every piece of hero equipment, owned or not; pieces you don't have show as level 1. Treat L1 as not unlocked.
      if (sec === "equipment" && (x.lvl || 0) <= 1) {
        lockedEq.push(id);
        return;
      }
      if (id === ID.TH) {
        th = x.lvl;
        thWeapon = x.weapon || null;
      }
      if (id === ID.BH) bh = x.lvl;
      const it =
        items[id] ||
        (items[id] = { id: id, sec: sec, v: SECTIONS[sec], entries: [] });
      it.entries.push({
        lvl: x.lvl || 0,
        cnt: x.cnt || 1,
        timer: x.timer || 0,
        helper: !!x.helper_recurrent,
        gear: x.gear_up || 0,
        cool: x.helper_cooldown,
      });
    });
  });
  return {
    tag: j.tag,
    ts: (j.timestamp || 0) * 1000,
    th: th,
    bh: bh,
    thWeapon: thWeapon,
    items: items,
    unknown: Object.values(unknown),
    crafting: crafting,
    craftRun: craftRun,
    lockedEq: lockedEq,
    boosts: j.boosts || {},
    misc: {
      skins: (j.skins || []).length,
      sceneries: (j.sceneries || []).length,
      decos: (j.decos || []).length,
      obstacles: (j.obstacles || []).reduce(function (s, o) {
        return s + (o.cnt || 1);
      }, 0),
    },
  };
}
