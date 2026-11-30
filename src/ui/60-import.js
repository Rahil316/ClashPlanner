// ---------- import ----------
function importExportText(text, nameHint) {
  let j;
  try {
    j = JSON.parse(text.trim());
  } catch (e) {
    toast("That is not valid JSON. Paste the whole export.");
    return;
  }
  if (j && j.villages && j.v) {
    restore(j);
    return;
  }
  if (!j || !j.tag) {
    toast("No village tag found in that text.");
    return;
  }
  const db = CP.makeDB(BASE, APP.ov);
  try {
    CP.parseExport(j, db);
  } catch (e) {
    toast(e.message);
    return;
  }
  let vid = Object.keys(APP.villages).find(function (k) {
    return APP.villages[k].tag === j.tag;
  });
  if (!vid) {
    vid = "v" + Date.now();
    APP.villages[vid] = {
      id: vid,
      name: nameHint || "Village " + j.tag,
      tag: j.tag,
      snaps: [],
      profile: { ore: { income: [33000, 2000, 150] }, items: {} },
      settings: deepClone(DEFAULT_SETTINGS),
      manual: {},
      magic: [],
    };
  }
  const v = APP.villages[vid];
  const ts = (j.timestamp || Math.floor(Date.now() / 1000)) * 1000;
  if (
    v.snaps.some(function (s) {
      return s.ts === ts;
    })
  ) {
    toast("That export is already saved.");
    APP.cur = vid;
    save();
    render();
    return;
  }
  v.snaps.push({ ts: ts, raw: j });
  v.snaps.sort(function (a, b) {
    return a.ts - b.ts;
  });
  APP.cur = vid;
  ui.offer = null;
  save();
  ui.tab = "home";
  ui.sub.home = "overview";
  saveView();
  render();
  toast("Imported " + v.name + " (" + j.tag + ")");
}
function looksLikeExport(text) {
  return (
    /^\s*\{[\s\S]*"tag"\s*:\s*"#/.test(text || "") && /"timestamp"/.test(text)
  );
}
function pasteClip(quiet) {
  if (!CAN_CLIP) {
    if (!quiet)
      toast("Clipboard is not available here. Paste into the box in Data.");
    return;
  }
  navigator.clipboard.readText().then(
    function (text) {
      if (!looksLikeExport(text)) {
        if (!quiet)
          toast(
            "No village export on the clipboard. Copy it in the game first.",
          );
        return;
      }
      if (quiet && text === lastClip) return;
      lastClip = text;
      let j;
      try {
        j = JSON.parse(text);
      } catch (e) {
        if (!quiet) toast("The clipboard export is incomplete. Copy it again.");
        return;
      }
      const ts = (j.timestamp || 0) * 1000;
      const known = Object.values(APP.villages).some(function (v) {
        return (
          v.tag === j.tag &&
          v.snaps.some(function (sn) {
            return sn.ts === ts;
          })
        );
      });
      if (known) {
        if (!quiet) toast("That export is already saved.");
        return;
      }
      importExportText(text);
    },
    function () {
      if (!quiet)
        toast(
          "The browser blocked clipboard access. Allow it, or paste into the box in Data.",
        );
    },
  );
}
function restore(j) {
  if (!j || !j.villages) {
    toast("That is not a Clash Planner backup.");
    return;
  }
  APP = j;
  normalize();
  save();
  ui.tab = "home";
  saveView();
  render();
  toast("Backup restored");
}
