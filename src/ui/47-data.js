// ---------- Data ----------
function pFiles(d, v) {
  const FT = v
    ? [
        ["import", "Import"],
        ["village", "This village"],
      ]
    : [["import", "Import"]];
  const fcur = sub("files", FT);
  let h = subtabs("files", FT);
  if (fcur === "import")
    h +=
      '<section class="panel"><header><h1>Import a village export</h1></header>' +
      '<p class="small">In Clash of Clans, open Settings → More Settings → copy your village data, then paste it here or pick the saved file. The app reads the tag inside the export: a tag you already have is added to that village\'s history, a new tag makes a new village.</p>' +
      '<textarea id="imp-text" placeholder=\'{"tag":"#...","timestamp":...}\' aria-label="Paste village export"></textarea>' +
      (CAN_CLIP
        ? '<div class="row"><button class="btn primary" data-act="pasteClip">Paste export from clipboard</button></div>'
        : "") +
      '<div class="row"><button class="btn' +
      (CAN_CLIP ? "" : " primary") +
      '" data-act="importExport">Import pasted export</button><label class="btn">Pick a file<input type="file" id="imp-file" accept=".json,.txt,application/json,text/plain" data-change="importFile" hidden></label></div></section>';
  if (v && fcur === "village") {
    h +=
      '<section class="panel"><header><h2>This village</h2><span class="sub">' +
      esc(v.tag) +
      " · " +
      v.snaps.length +
      " export" +
      (v.snaps.length > 1 ? "s" : "") +
      '</span></header><div class="fields"><label class="f"><span>Name</span><input type="text" id="v-name" data-vfield="name" value="' +
      esc(v.name) +
      '"></label></div>' +
      '<label class="f"><span>Notes (things the export doesn\'t carry: war plans, goals, reminders)</span><textarea id="v-notes" data-vfield="notes" style="min-height:70px;font-family:inherit;font-size:14px">' +
      esc(v.profile.notes || "") +
      "</textarea></label>" +
      '<details><summary>Export history</summary><div class="list">' +
      v.snaps
        .map(function (sn, i) {
          return (
            '<div class="li"><span class="pill">' +
            (i + 1) +
            '</span><div class="t">' +
            esc(when(sn.ts)) +
            '</div><button class="btn sm danger" data-act="delSnap" data-i="' +
            i +
            '">Delete</button></div>'
          );
        })
        .join("") +
      "</div></details>" +
      '<div class="row"><button class="btn danger" data-act="delVillage">Delete this village</button></div></section>';
  }
  return h;
}
// ---------- Settings (side menu only) ----------
function pSettings(d, v) {
  const ST = [
    ["general", "General"],
    ["backup", "Backup"],
    ["about", "About"],
  ];
  const scur = sub("settings", ST);
  const cm = APP.prefs.clipMode || "offer";
  const seeded = Object.keys(SEED.villages || {}).length > 0;
  let h = subtabs("settings", ST);
  if (scur === "general")
    h +=
      '<section class="panel"><header><h2>When the app opens</h2></header>' +
      (CAN_CLIP
        ? '<p class="small">The app can look at your clipboard for a village export that is newer than the one it has.</p><div class="chips" role="group" aria-label="Clipboard check">' +
          [
            ["offer", "Offer to import"],
            ["auto", "Import automatically"],
            ["off", "Don't check"],
          ]
            .map(function (x) {
              return (
                '<button class="chip" data-act="clipMode" data-v="' +
                x[0] +
                '" aria-pressed="' +
                (cm === x[0]) +
                '">' +
                x[1] +
                "</button>"
              );
            })
            .join("") +
          "</div>"
        : '<p class="small muted">Clipboard checks work in the installed app and the standalone file, not inside Claude.</p>') +
      "</section>" +
      startPanel() +
      '<section class="panel"><header><h2>Theme</h2></header><div class="chips" role="group" aria-label="Theme">' +
      [
        ["system", "Match phone"],
        ["light", "Light"],
        ["dark", "Dark"],
      ]
        .map(function (x) {
          return (
            '<button class="chip" data-act="theme" data-v="' +
            x[0] +
            '" aria-pressed="' +
            ((APP.prefs.theme || "system") === x[0]) +
            '">' +
            x[1] +
            "</button>"
          );
        })
        .join("") +
      "</div></section>";
  if (scur === "about") h += aboutHtml();
  if (scur === "backup")
    h +=
      '<section class="panel"><header><h2>Backup your app data</h2></header><p class="small">Everything (villages, history, plans, database edits) is kept in this browser only. Save a backup file to keep it safe or move it to another device.</p>' +
      '<div class="row"><button class="btn primary" data-act="exportApp">Save backup file</button><button class="btn" data-act="copyApp">Copy backup text</button><label class="btn">Restore from file<input type="file" id="restore-file" accept=".json,application/json,text/plain" data-change="restoreFile" hidden></label><button class="btn" data-act="restoreText">Restore pasted backup</button></div>' +
      '<textarea id="restore-text" placeholder="Paste a backup here to restore it" aria-label="Paste backup"></textarea></section>' +
      '<section class="panel"><header><h2>Start over</h2></header><p class="small">' +
      (seeded
        ? "Replaces every village, plan and database edit on this device with the example villages."
        : "Removes every village, plan and database edit from this device.") +
      ' Save a backup first if you may want them back.</p><div class="row"><button class="btn danger" data-act="resetAll">' +
      (seeded ? "Start over with example data" : "Clear all data") +
      "</button></div></section>";
  return h;
}
// Which village opens when the app starts (applied in 90-boot.js).
function startPanel() {
  const vs = Object.values(APP.villages);
  const sm = APP.prefs.startMode || "last";
  const sv = APP.villages[APP.prefs.startVid] ? APP.prefs.startVid : APP.cur;
  return (
    '<section class="panel"><header><h2>Village on open</h2></header><div class="chips" role="group" aria-label="Village on open">' +
    [
      ["last", "Last viewed"],
      ["pick", "Default village"],
      ["ask", "Always ask"],
    ]
      .map(function (x) {
        return (
          '<button class="chip" data-act="startMode" data-v="' +
          x[0] +
          '" aria-pressed="' +
          (sm === x[0]) +
          '">' +
          x[1] +
          "</button>"
        );
      })
      .join("") +
    "</div>" +
    (sm === "pick" && vs.length
      ? '<div class="fields"><label class="f"><span>Default village</span><select data-change="startVid">' +
        vs
          .map(function (v) {
            return (
              '<option value="' +
              esc(v.id) +
              '"' +
              (v.id === sv ? " selected" : "") +
              ">" +
              esc(v.name) +
              "</option>"
            );
          })
          .join("") +
        "</select></label></div>"
      : "") +
    (sm === "ask"
      ? '<p class="small muted">Your villages drop down from the header when you open the app' +
        (vs.length > 1 ? "" : " (once you have more than one)") +
        ".</p>"
      : "") +
    "</section>"
  );
}
// "0.1.4 beta"
function verLabel() {
  return APP_VERSION + (APP_STAGE ? " " + APP_STAGE : "");
}
function extLink(url, text) {
  if (!/^https:\/\//.test(url || "")) return esc(text);
  return (
    '<a href="' +
    esc(url) +
    '" target="_blank" rel="noopener noreferrer">' +
    esc(text) +
    "</a>"
  );
}
// Errors caught by src/errors.js (window.CPErr), newest first. They stay on this device until cleared.
function errorLogHtml() {
  const log = window.CPErr ? CPErr.list() : [];
  const rows = log
    .slice()
    .reverse()
    .slice(0, 10)
    .map(function (e) {
      return (
        '<div class="li" style="grid-template-columns:1fr"><div class="t">' +
        esc(e.msg) +
        '</div><div class="s">' +
        esc(when(e.at)) +
        " · v" +
        esc(e.ver) +
        (e.n > 1 ? " · " + esc(e.n) + " times" : "") +
        (e.where ? " · " + esc(e.where) : "") +
        "</div></div>"
      );
    })
    .join("");
  return (
    '<section class="panel"><header><h2>Error log</h2><span class="sub">' +
    (log.length
      ? esc(log.length) + (log.length === 1 ? " error" : " errors")
      : "none") +
    "</span></header>" +
    (log.length
      ? '<p class="small">Errors the app ran into on this device. Nothing is sent: copy them into a problem report if you want them looked at.</p><div class="list">' +
        rows +
        "</div>" +
        (log.length > 10
          ? '<p class="tiny muted">' +
            esc(log.length - 10) +
            " older in the copy.</p>"
          : "") +
        '<div class="row"><button class="btn" data-act="errCopy">Copy details</button><button class="btn" data-act="errClear">Clear</button></div>'
      : '<p class="small muted">No errors so far. If something goes wrong, it is noted here so you can report it.</p>') +
    "</section>"
  );
}
function aboutHtml() {
  const notes = (BASE.notes || [])
    .map(function (n) {
      return "<li>" + esc(n) + "</li>";
    })
    .join("");
  const eqSrc = (EQ.sources || [])
    .map(function (x) {
      return (
        "<li>" +
        extLink(x.url, x.title) +
        (x.date ? ' <span class="muted">(' + esc(x.date) + ")</span>" : "") +
        "</li>"
      );
    })
    .join("");
  return (
    '<section class="panel"><header><h2>Clash Planner</h2><span class="sub">Version ' +
    esc(verLabel()) +
    "</span></header>" +
    '<p class="small">An upgrade planner for Clash of Clans. Paste your village export to see what is left to max, plan your builders, Laboratory, Pet House and Ore, and get reminders when upgrades finish.</p>' +
    '<div class="row">' +
    extLink(REPO_URL + "/blob/main/CHANGELOG.md", "What's new") +
    " · " +
    extLink(REPO_URL, "Source code") +
    " · " +
    extLink(REPO_URL + "/issues", "Report a problem") +
    "</div></section>" +
    '<section class="panel"><header><h2>Your data</h2></header>' +
    '<p class="small">Everything stays in this browser on this device. There is no account and no server: the app sends nothing anywhere and only loads its fonts from Google Fonts. Browsers can clear site data, so keep a backup.</p>' +
    '<div class="row"><button class="btn" data-act="goSub" data-tab="settings" data-v="backup">Go to Backup</button></div></section>' +
    errorLogHtml() +
    '<section class="panel"><header><h2>Where the numbers come from</h2></header>' +
    '<p class="small">Upgrade costs and times: the game’s own data files, via ' +
    extLink("https://github.com/ClashKingInc/ClashKingAssets", "ClashKing") +
    " (as of " +
    esc(BASE.version) +
    "), plus crafted defenses, storage capacities and wall rings kept by hand. Your in-game timers win, and you can fix any level in Database.</p>" +
    (notes
      ? '<details><summary>Corrections</summary><ul class="small">' +
        notes +
        "</ul></details>"
      : "") +
    '<p class="small">Hero equipment rankings are community opinion, not game data' +
    (EQ.asOf ? " (as of " + esc(EQ.asOf) + ")" : "") +
    ".</p>" +
    (eqSrc
      ? '<details><summary>Equipment sources</summary><ul class="small">' +
        eqSrc +
        "</ul></details>"
      : "") +
    '<p class="small">The suggested upgrade order in Plan follows community guides for each Town Hall' +
    (PRIO.asOf ? " (as of " + esc(PRIO.asOf) + ")" : "") +
    ". " +
    esc(PRIO.note || "") +
    "</p>" +
    '<details><summary>Upgrade order sources</summary><ul class="small">' +
    (PRIO.sources || [])
      .map(function (x) {
        return (
          "<li>" +
          extLink(x.url, x.title) +
          (x.date ? ' <span class="muted">(' + esc(x.date) + ")</span>" : "") +
          "</li>"
        );
      })
      .join("") +
    '</ul><p class="small">How the guides\' wording was turned into names:</p><ul class="small">' +
    (PRIO.mapping || [])
      .map(function (x) {
        return "<li>" + esc(x) + "</li>";
      })
      .join("") +
    "</ul></details>" +
    "</section>" +
    '<section class="panel"><p class="small muted">This material is unofficial and is not endorsed by Supercell. For more information see ' +
    extLink(
      "https://www.supercell.com/fan-content-policy",
      "Supercell\u2019s Fan Content Policy",
    ) +
    ". Icons are drawn for this app; no game art is used.</p></section>"
  );
}
