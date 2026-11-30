// ---------- events ----------
document.addEventListener("click", function (ev) {
  const tabBtn = ev.target.closest("[data-tab]");
  if (tabBtn && !tabBtn.hasAttribute("data-act")) {
    ev.preventDefault();
    go(tabBtn.getAttribute("data-tab"));
    return;
  }
  const b = ev.target.closest("[data-act]");
  if (!b) return;
  const act = b.getAttribute("data-act");
  const v = V();
  curAct = act;
  const lane = b.getAttribute("data-lane");
  const i = +b.getAttribute("data-i");
  const id = b.getAttribute("data-id");
  switch (act) {
    case "thinSnaps": {
      const n = thinSnaps();
      save();
      render();
      toast(
        n
          ? "Removed " + n + " old export" + (n > 1 ? "s" : "")
          : "Nothing old enough to remove. Delete a village or exports in Data.",
      );
      break;
    }
    case "undo":
      drawerOpen(false);
      document.querySelectorAll(".toast").forEach(function (x) {
        x.remove();
      });
      undo();
      break;
    case "redo":
      drawerOpen(false);
      document.querySelectorAll(".toast").forEach(function (x) {
        x.remove();
      });
      redo();
      break;
    case "itemsV":
      ui.itemsV = b.getAttribute("data-v");
      ui.itemsCat = "all";
      render();
      break;
    case "sub": {
      const pg = b.getAttribute("data-page");
      ui.sub[pg] = b.getAttribute("data-v");
      if (pg === "items") ui.itemsCat = "all";
      saveView();
      render();
      const m = document.getElementById("main");
      if (m) m.scrollTop = 0;
      showSelectedTab();
      break;
    }
    case "drawer":
      drawerOpen(true);
      break;
    case "vsheet":
      vsheetOpen(!ui.vsheet);
      break;
    case "itemsGrp": {
      const k = b.getAttribute("data-k");
      ui.itemsShut[k] = !ui.itemsShut[k];
      saveView();
      render();
      break;
    }
    case "eqOreQueue":
      editPrio(function (p) {
        const d = derive();
        p.ore = d.eq.upgrade.slice(0, 8).map(function (x) {
          return { id: x.id, target: 0 };
        });
        if (p.removed) p.removed.ore = [];
      });
      toast("Equipment queue set from the rankings");
      break;
    case "progCat": {
      const k = b.getAttribute("data-k");
      ui.progOpen = ui.progOpen || {};
      ui.progOpen[k] = !ui.progOpen[k];
      render();
      break;
    }
    case "drawerClose":
      drawerOpen(false);
      break;
    case "editV":
      if (APP.cur !== id) {
        APP.cur = id;
        ui.diffA = ui.diffB = null;
        save();
      }
      ui.sub.files = "village";
      vsheetOpen(false);
      go("files");
      break;
    case "switchV":
      ui.chgN = 0;
      APP.cur = id;
      ui.diffA = ui.diffB = null;
      save();
      vsheetOpen(false);
      render();
      break;
    case "planQueue":
      ev.preventDefault();
      ui.planLane = lane;
      ui.sub.plan = "queue";
      saveView();
      ui.showAll = false;
      go("plan");
      break;
    case "goSub": {
      if (b.tagName === "A") ev.preventDefault();
      const tb = b.getAttribute("data-tab");
      ui.sub[tb] = b.getAttribute("data-v");
      drawerOpen(false);
      go(tb);
      break;
    }
    case "theme":
      APP.prefs.theme = b.getAttribute("data-v");
      save();
      render();
      break;
    case "startMode":
      APP.prefs.startMode = b.getAttribute("data-v");
      if (APP.prefs.startMode === "pick" && !APP.villages[APP.prefs.startVid])
        APP.prefs.startVid = APP.cur;
      save();
      render();
      break;
    case "clipMode":
      APP.prefs.clipMode = b.getAttribute("data-v");
      delete APP.prefs.autoClip;
      save();
      render();
      if (APP.prefs.clipMode !== "off") checkClip();
      break;
    case "offerYes": {
      const o = ui.offer;
      ui.offer = null;
      if (o) importExportText(o.text);
      break;
    }
    case "offerNo":
      if (ui.offer) APP.prefs.clipSkip = ui.offer.key;
      ui.offer = null;
      save();
      render();
      break;
    case "sortBy": {
      const k = b.getAttribute("data-v");
      if (ui.sortKey === k) ui.sortDir = -ui.sortDir;
      else {
        ui.sortKey = k;
        ui.sortDir = k === "name" || k === "pct" ? 1 : -1;
      }
      render();
      break;
    }
    case "sortDir":
      ui.sortDir = -ui.sortDir;
      saveView();
      render();
      break;
    case "magicNew":
      ui.mf = null;
      // From a Workers row: only the items that work on that worker.
      magicForm(
        lane ? { forLane: lane, item: LANE_ITEMS[lane][0], lane: lane } : null,
      );
      break;
    case "magicSave":
      magicSave();
      break;
    case "magicDel":
      v.magic = v.magic.filter(function (m) {
        return m.id !== id;
      });
      save();
      render();
      break;
    case "magicClearOld": {
      const ts = derive().state.ts;
      v.magic = v.magic.filter(function (m) {
        return m.at >= ts;
      });
      save();
      render();
      break;
    }
    case "magicGo":
      ui.sub.plan = "magic";
      go("plan");
      break;
    case "openItem":
      openItem(id);
      break;
    case "closeSheet":
      closeSheet();
      break;
    case "tlVil":
    case "tlWork":
      ui[act] = b.getAttribute("data-v");
      ui.showAll = false;
      ui.tlType = "all";
      saveView();
      render();
      break;
    case "showAll":
      ui.showAll = !ui.showAll;
      render();
      break;
    case "prioMove":
      editPrio(function (p) {
        const L = p[lane];
        const x = L.splice(i, 1)[0];
        const to = b.getAttribute("data-to");
        const j =
          to === "top"
            ? 0
            : to === "up"
              ? Math.max(0, i - 1)
              : Math.min(L.length, i + 1);
        L.splice(j, 0, x);
      });
      break;
    case "prioRemove":
      editPrio(function (p) {
        const x = p[lane].splice(i, 1)[0];
        p.removed = p.removed || {};
        p.removed[lane] = (p.removed[lane] || []).concat([x.id]);
      });
      break;
    case "prioAdd": {
      const sel = document.getElementById("prio-add");
      if (!sel || !sel.value) break;
      const nid = sel.value;
      editPrio(function (p) {
        p[lane] = p[lane] || [];
        p[lane].push({ id: nid, target: 0 });
        if (p.removed && p.removed[lane])
          p.removed[lane] = p.removed[lane].filter(function (x) {
            return x !== nid;
          });
      });
      break;
    }
    case "prioTop":
      editPrio(function (p) {
        p[lane] = p[lane] || [];
        p[lane] = p[lane].filter(function (x) {
          return x.id !== id;
        });
        p[lane].unshift({ id: id, target: 0 });
        if (p.removed && p.removed[lane])
          p.removed[lane] = p.removed[lane].filter(function (x) {
            return x !== id;
          });
      });
      closeSheet();
      toast("Moved to the top of the queue");
      break;
    case "qEdit":
      ui.qEdit = b.getAttribute("data-v") === "1";
      render();
      break;
    case "resetPrio":
      editPrio(function (p) {
        const d = derive();
        p[lane] = deepClone(d.defs[lane] || []);
        if (p.removed) p.removed[lane] = [];
      });
      break;
    case "calMove": {
      const d0 = new Date(
        ui.calMonth[0],
        ui.calMonth[1] + +b.getAttribute("data-v"),
        1,
      );
      ui.calMonth = [d0.getFullYear(), d0.getMonth()];
      render();
      break;
    }
    case "calOpts":
      calOptsSheet();
      break;
    case "calToday":
      ui.calMonth = null;
      ui.calSel = null;
      render();
      break;
    case "calSel":
      ui.calSel = b.getAttribute("data-v");
      render();
      break;
    case "ics": {
      const d = derive();
      const t = d.sch.tasks
        .filter(function (x) {
          return x.end > Date.now() && ui.calLanes[x.lane];
        })
        .slice(0, 150)
        .map(function (x) {
          return Object.assign({}, x, { next: nextOf(d, x) });
        });
      saveFile(
        slug(v.name) + "-upgrades.ics",
        CP.ics(t, v.name),
        "text/calendar",
      );
      break;
    }
    case "remNew":
      remForm(null);
      break;
    case "remEdit":
      remForm(
        APP.reminders.find(function (x) {
          return x.id === id;
        }),
      );
      break;
    case "remSave": {
      const title = document.getElementById("rf-title").value.trim();
      const atv = document.getElementById("rf-at").value;
      if (!title || !atv) {
        toast("Add what and when.");
        break;
      }
      const rec = {
        id: id || "r" + Date.now(),
        vid: document.getElementById("rf-vid").value,
        title: title,
        at: new Date(atv).getTime(),
        repeat: document.getElementById("rf-rep").value,
        notes: document.getElementById("rf-notes").value.trim(),
        done: false,
      };
      const i2 = APP.reminders.findIndex(function (x) {
        return x.id === rec.id;
      });
      if (i2 >= 0) APP.reminders[i2] = rec;
      else APP.reminders.push(rec);
      save();
      closeSheet();
      render();
      toast("Reminder saved");
      break;
    }
    case "remDelete":
      APP.reminders = APP.reminders.filter(function (x) {
        return x.id !== id;
      });
      save();
      closeSheet();
      render();
      toast("Reminder deleted");
      break;
    case "remDone": {
      const msg = remToggle(id);
      if (!msg) break;
      save();
      render();
      toast(msg);
      break;
    }
    case "chgMore":
      ui.chgN = (ui.chgN || CHG_PAGE) + CHG_PAGE;
      render();
      break;
    case "remAnyTime":
      ui.remW = "all";
      saveView();
      render();
      break;
    case "remAllDone": {
      const now = Date.now();
      const due = filteredReminders().filter(function (r) {
        return !r.done && r.at <= now;
      });
      due.forEach(function (r) {
        remToggle(r.id);
      });
      save();
      render();
      toast(due.length + " marked done");
      break;
    }
    case "remIcs": {
      const r = allReminders().find(function (x) {
        return x.id === id;
      });
      if (r)
        saveFile("reminder.ics", CP.icsEvents([remEvent(r)]), "text/calendar");
      break;
    }
    case "remIcsAll": {
      const list = filteredReminders()
        .filter(function (r) {
          return !r.done && r.at > Date.now();
        })
        .slice(0, 200);
      if (!list.length) {
        toast("Nothing upcoming to add.");
        break;
      }
      saveFile(
        "clash-reminders.ics",
        CP.icsEvents(list.map(remEvent)),
        "text/calendar",
      );
      break;
    }
    case "notifyOn":
      Notification.requestPermission().then(function (p) {
        if (p === "granted") {
          APP.prefs.notify = true;
          save();
          render();
          toast(
            "You'll get a notification when something is due while the app is open.",
          );
          notifyCheck();
        } else
          toast(
            "Notifications are blocked. Allow them in your browser settings.",
          );
      });
      break;
    case "notifyOff":
      APP.prefs.notify = false;
      save();
      render();
      break;
    case "dbView":
      closeSheet();
      ui.dbView = b.getAttribute("data-v");
      ui.sub.database = ui.dbView;
      go("database");
      break;
    case "mapF":
      ui.mapF = b.getAttribute("data-v");
      render();
      break;
    case "mapV":
      ui.mapV = b.getAttribute("data-v");
      render();
      break;
    case "unName":
      delete APP.ov.names[id];
      save();
      render();
      toast("Name removed");
      break;
    case "editDb":
      closeSheet();
      editDb(id);
      break;
    case "saveDb":
      saveDb(id);
      break;
    case "addLevel": {
      const d = derive();
      const e = d.db.ent(id);
      const nl = e.L.length ? e.L[e.L.length - 1][0] + 1 : 1;
      APP.ov.lv[id] = APP.ov.lv[id] || {};
      APP.ov.lv[id][nl] = {
        cost: null,
        res: e.L.length ? e.L[e.L.length - 1][2] : "",
        secs: null,
        t: d.state ? d.state.th + 1 : null,
      };
      save();
      render();
      editDb(id);
      break;
    }
    case "resetDb":
      delete APP.ov.lv[id];
      save();
      render();
      editDb(id);
      toast("Back to built-in values");
      break;
    case "saveName": {
      const k = String(id).replace(/\W/g, "");
      const n = document.getElementById("nm-" + k).value.trim();
      const c = document.getElementById("nc-" + k).value;
      if (n)
        APP.ov.names[id] = {
          n: n,
          c: c,
          v: /2$/.test(b.getAttribute("data-sec") || "") ? "b" : "h",
        };
      else delete APP.ov.names[id];
      save();
      render();
      toast(n ? "Saved name" : "Name cleared");
      break;
    }
    case "saveManual": {
      const lvl = document.getElementById("man-lvl").value;
      const cnt = document.getElementById("man-cnt").value;
      if (lvl === "") delete v.manual[id];
      else v.manual[id] = { lvl: +lvl, cnt: cnt ? +cnt : 1 };
      save();
      closeSheet();
      render();
      toast("Saved");
      break;
    }
    case "clearManual":
      delete v.manual[id];
      save();
      closeSheet();
      render();
      break;
    case "importExport":
      importExportText(document.getElementById("imp-text").value);
      break;
    case "pasteClip":
      if (b.closest(".vsheet")) vsheetOpen(false);
      pasteClip(false);
      break;
    case "exportApp":
      saveFile(
        "clash-planner-backup-" +
          new Date().toISOString().slice(0, 10) +
          ".json",
        JSON.stringify(APP),
        "application/json",
      );
      break;
    case "errCopy": {
      // In a sheet as well as on the clipboard: the clipboard is not always allowed (framed, older browsers).
      const text = window.CPErr ? CPErr.format() : "";
      sheet(
        '<header><h2>Error details</h2><button class="btn sm" data-act="closeSheet">Close</button></header>' +
          '<textarea id="err-text" readonly aria-label="Error details" style="min-height:220px">' +
          esc(text) +
          '</textarea><div class="row"><button class="btn primary" id="copy-err">Copy</button></div>',
      );
      document.getElementById("copy-err").onclick = function () {
        document.getElementById("err-text").select();
        copyText(text);
      };
      break;
    }
    case "errClear":
      if (window.CPErr) CPErr.clear();
      toast("Error log cleared");
      render();
      break;
    case "copyApp":
      copyText(JSON.stringify(APP));
      break;
    case "restoreText": {
      let j;
      try {
        j = JSON.parse(document.getElementById("restore-text").value);
      } catch (e) {
        toast("That is not valid JSON.");
        break;
      }
      restore(j);
      break;
    }
    case "resetAll":
      confirmBox(
        Object.keys(SEED.villages || {}).length
          ? "This replaces everything in this browser with the example villages. Save a backup first if you need it."
          : "This deletes all villages, plans and edits in this app. Save a backup first if you need it.",
        function () {
          APP = deepClone(SEED);
          normalize();
          save();
          render();
        },
      );
      break;
    case "delSnap":
      if (v.snaps.length <= 1) {
        toast(
          "A village needs at least one export. Delete the village instead.",
        );
        break;
      }
      confirmBox(
        "Delete the export from " + when(v.snaps[i].ts) + "?",
        function () {
          v.snaps.splice(i, 1);
          save();
          render();
        },
      );
      break;
    case "delVillage":
      confirmBox(
        "Delete " + v.name + " and all its history and plans?",
        function () {
          delete APP.villages[v.id];
          APP.cur = Object.keys(APP.villages)[0] || null;
          if (APP.prefs.startVid === v.id) {
            delete APP.prefs.startVid;
            if (APP.prefs.startMode === "pick") APP.prefs.startMode = "last";
          }
          save();
          render();
        },
      );
      break;
  }
});
function saveDb(id) {
  const d = derive();
  const e = d.db.ent(id);
  const o = APP.ov.lv[id] || {};
  const base = BASE.e[id];
  e.L.forEach(function (r) {
    const k = r[0];
    const ci = document.getElementById("ed-c-" + k),
      ti = document.getElementById("ed-t-" + k),
      hi = document.getElementById("ed-th-" + k);
    const brow = base
      ? base.L.find(function (x) {
          return x[0] === k;
        })
      : null;
    const x = Object.assign({}, o[k] || {});
    if (ci) {
      const c = CP.parseNum(ci.value);
      if (c !== null && (!brow || brow[1] !== c)) x.cost = c;
      else delete x.cost;
    }
    if (ti) {
      const t = CP.parseDur(ti.value);
      if (t !== null && (!brow || brow[3] !== t)) x.secs = t;
      else delete x.secs;
    }
    if (hi && hi.value !== "") {
      const t = +hi.value;
      const bt =
        brow && brow[4]
          ? brow[4].t !== undefined
            ? brow[4].t
            : brow[4].b
          : undefined;
      if (t !== bt) x[e.v === "b" ? "b" : "t"] = t;
    }
    if (
      Object.keys(x).filter(function (kk) {
        return kk !== "res";
      }).length ||
      (!brow && o[k])
    )
      o[k] = Object.assign(x, { res: x.res !== undefined ? x.res : r[2] });
    else delete o[k];
  });
  if (Object.keys(o).length) APP.ov.lv[id] = o;
  else delete APP.ov.lv[id];
  save();
  render();
  closeSheet();
  toast("Database updated — plans recalculated");
}
document.addEventListener("change", function (ev) {
  const t = ev.target;
  const k = t.getAttribute("data-change");
  const v = V();
  curAct = t.hasAttribute("data-setting")
    ? "setting"
    : "input:" +
      (k ||
        t.getAttribute("data-vfield") ||
        t.getAttribute("data-mi") ||
        t.getAttribute("data-ore") ||
        "field");
  if (t.hasAttribute("data-callane")) {
    ui.calLanes[t.getAttribute("data-callane")] = t.checked;
    saveView();
    render();
    return;
  }
  if (t.hasAttribute("data-setting")) {
    v.settings[t.getAttribute("data-setting")] = t.value;
    save();
    render();
    return;
  }
  if (t.hasAttribute("data-ore")) {
    v.profile.ore.income[+t.getAttribute("data-ore")] = +t.value || 0;
    save();
    render();
    return;
  }
  if (t.hasAttribute("data-mfx")) {
    const item = t.getAttribute("data-mfx"),
      f = t.getAttribute("data-k");
    const o = Object.assign({}, APP.ov.magic[item]);
    if (+t.value > 0) o[f] = +t.value;
    else delete o[f];
    if (Object.keys(o).length) APP.ov.magic[item] = o;
    else delete APP.ov.magic[item];
    curAct = "potionFx";
    save();
    render();
    return;
  }
  if (t.hasAttribute("data-mi")) {
    v.profile.items[t.getAttribute("data-mi")] = +t.value || 0;
    save();
    // Only Recommended use (and the total) follow the counts. A full render() here would replace the box the
    // player is tapping into next, so they'd have to tap twice.
    const reco = document.getElementById("magic-reco");
    if (reco) reco.outerHTML = magicRecoHtml(derive(), v);
    const tot = document.getElementById("inv-total");
    if (tot) tot.textContent = invTotalText(v);
    return;
  }
  if (t.hasAttribute("data-vfield")) {
    const f = t.getAttribute("data-vfield");
    if (f === "name") v.name = t.value.trim() || v.name;
    else v.profile[f] = t.value;
    save();
    render();
    return;
  }
  switch (k) {
    case "progT":
      ui.progT = ui.progT || {};
      ui.progT[APP.cur + ":" + t.getAttribute("data-vil")] = +t.value;
      render();
      break;
    case "village":
      APP.cur = t.value;
      ui.diffA = ui.diffB = null;
      save();
      render();
      break;
    case "startVid":
      APP.prefs.startVid = t.value;
      save();
      render();
      break;
    case "calDays":
      ui.calDays = +t.value || 60;
      saveView();
      render();
      break;
    case "planLane":
      ui.planLane = t.value;
      ui.qEdit = false;
      ui.showAll = false;
      ui.tlType = "all";
      saveView();
      render();
      break;
    case "tlType":
      ui.tlType = t.value;
      render();
      break;
    case "status":
    case "itemsCat":
    case "itemsBy":
      ui[k] = t.value;
      saveView();
      render();
      break;
    case "mfItem": {
      const mf = magicRead();
      magicForm({ item: mf.item, at: mf.at, forLane: mf.forLane });
      break;
    }
    case "autoHelpers":
      v.settings.autoHelpers = t.checked ? "" : "off";
      save();
      render();
      break;
    case "eqTh":
      ui.eqTh = t.value;
      render();
      break;
    case "remV":
    case "remW":
    case "remWk":
      ui[k] = t.value;
      saveView();
      render();
      break;
    case "remDone":
      ui.remDone = t.checked;
      saveView();
      render();
      break;
    case "remPlanned":
      ui.remPlanned = t.checked;
      saveView();
      render();
      break;
    case "sortKey":
      ui.sortKey = t.value;
      ui.sortDir =
        t.value === "name" ||
        t.value === "pct" ||
        t.value === "prio" ||
        t.value === "game"
          ? 1
          : -1;
      saveView();
      render();
      break;
    case "calBB":
      ui.calBB = t.checked;
      render();
      break;
    case "prioTarget": {
      const lane = t.getAttribute("data-lane"),
        i = +t.getAttribute("data-i");
      editPrio(function (p) {
        p[lane][i].target = +t.value;
      });
      break;
    }
    case "diffA":
      ui.diffA = +t.value;
      render();
      break;
    case "diffB":
      ui.diffB = +t.value;
      render();
      break;
    case "importFile":
    case "restoreFile": {
      const f = t.files && t.files[0];
      if (!f) break;
      f.text().then(function (txt) {
        if (k === "importFile") importExportText(txt);
        else {
          try {
            restore(JSON.parse(txt));
          } catch (e) {
            toast("That file is not a backup.");
          }
        }
      });
      break;
    }
  }
});
let qTimer = null;
document.addEventListener("input", function (ev) {
  const t = ev.target;
  const k = t.getAttribute("data-input");
  if (!k) return;
  clearTimeout(qTimer);
  qTimer = setTimeout(function () {
    const pos = t.selectionStart;
    const idn = t.id;
    if (k === "itemsQ") ui.q = t.value;
    if (k === "dbQ") ui.dbQ = t.value;
    if (k === "tlQ") ui.tlQ = t.value;
    if (k === "mapQ") ui.mapQ = t.value;
    render();
    const el = document.getElementById(idn);
    if (el) {
      el.focus();
      try {
        el.setSelectionRange(pos, pos);
      } catch (e) {}
    }
  }, 250);
});
