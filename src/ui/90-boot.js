function checkClip() {
  if (!CAN_CLIP || document.visibilityState !== "visible") return;
  const mode = APP.prefs.clipMode || (APP.prefs.autoClip ? "auto" : "offer");
  if (mode === "off") return;
  navigator.clipboard.readText().then(
    function (text) {
      if (!looksLikeExport(text)) return;
      let j;
      try {
        j = JSON.parse(text);
      } catch (e) {
        return;
      }
      const ts = (j.timestamp || 0) * 1000;
      const key = j.tag + "|" + ts;
      const vid = Object.keys(APP.villages).find(function (k) {
        return APP.villages[k].tag === j.tag;
      });
      const vv = vid ? APP.villages[vid] : null;
      const latest =
        vv && vv.snaps.length ? vv.snaps[vv.snaps.length - 1].ts : 0;
      if (vv && ts <= latest) return;
      if (mode === "auto") {
        importExportText(text);
        return;
      }
      if (APP.prefs.clipSkip === key || (ui.offer && ui.offer.key === key))
        return;
      ui.offer = {
        text: text,
        tag: j.tag,
        ts: ts,
        vname: vv ? vv.name : null,
        key: key,
      };
      render();
    },
    function () {},
  );
}
window.addEventListener("focus", checkClip);
// iOS Safari applies :active (the avatar press effect) only when a touch listener exists.
document.addEventListener("touchstart", function () {}, { passive: true });
document.addEventListener("visibilitychange", checkClip);
document.addEventListener("keydown", function (ev) {
  if (
    (ev.ctrlKey || ev.metaKey) &&
    (ev.key === "z" || ev.key === "Z" || ev.key === "y") &&
    !/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName || "")
  ) {
    ev.preventDefault();
    if (ev.key === "y" || ev.shiftKey) redo();
    else undo();
    return;
  }
});
document.addEventListener("keydown", function (ev) {
  if (ev.key === "Escape") {
    const tt = document.querySelector(".toast");
    if (tt) tt.remove();
    else if (document.getElementById("sheet")) closeSheet();
    else if (ui.vsheet) vsheetOpen(false);
    else if (ui.drawer) drawerOpen(false);
  }
});
setInterval(function () {
  notifyCheck();
  if (
    !document.getElementById("sheet") &&
    ["home", "calendar", "reminders"].indexOf(ui.tab) >= 0 &&
    document.activeElement &&
    document.activeElement.tagName !== "INPUT"
  )
    render();
}, 60000);
// Which village opens: prefs.startMode "last" (default, keep APP.cur), "pick" (prefs.startVid) or "ask" (open the
// village list to choose). Only when the app is opened, not on a refresh in the same session.
function startVillage() {
  try {
    if (sessionStorage.getItem("clashPlanner.opened")) return false;
    sessionStorage.setItem("clashPlanner.opened", "1");
  } catch (e) {}
  const m = APP.prefs.startMode;
  if (m === "pick" && APP.villages[APP.prefs.startVid]) {
    if (APP.cur === APP.prefs.startVid) return false;
    APP.cur = APP.prefs.startVid;
    return true;
  }
  if (m === "ask" && Object.keys(APP.villages).length > 1) {
    ui.vsheet = true;
    ui.ask = true;
  }
  return false;
}
lastJSON = JSON.stringify(APP);
lastSig = sig(lastJSON);
if (startVillage()) save();
render();
// From here an error doesn't stop the app: src/errors.js logs it and we say where to find it, at most every 20 s.
window.CP_READY = true;
let lastErrToast = 0;
window.addEventListener("cp-error", function () {
  if (Date.now() - lastErrToast < 20000) return;
  lastErrToast = Date.now();
  toastAct("Something went wrong. It's saved in Settings → About → Error log."); // not toast(): keep a pending Undo
});
setTimeout(notifyCheck, 2000);
setTimeout(checkClip, 700);
