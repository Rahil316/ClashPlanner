/* Clash Planner error log. Runs first, before the data and the app, so it catches errors anywhere in the page,
   including the app failing to start. Keeps the last 30 in this browser (localStorage "clashPlanner.errors"); nothing
   is sent anywhere. The app shows them in Settings -> About -> Error log. window.CPErr is the API. */
(function (root) {
  "use strict";
  var KEY = "clashPlanner.errors";
  var MAX = 30;
  var VERSION = "__CP_VERSION__";
  var mem = []; // the log as last written; what we read while storage is blocked or full
  var memOnly = false; // the last save failed, so storage is behind mem
  var busy = false;
  var shown = false;

  function clip(s, n) {
    s = String(s === undefined || s === null ? "" : s);
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }
  function message(err) {
    if (err && typeof err === "object" && typeof err.message === "string") {
      var nm = typeof err.name === "string" ? err.name : "";
      return nm && nm !== "Error" && err.message.indexOf(nm) !== 0
        ? nm + ": " + err.message
        : err.message || nm || "Error";
    }
    if (typeof err === "string") return err;
    try {
      return JSON.stringify(err);
    } catch (e) {
      return String(err);
    }
  }
  // One log entry from an error (or anything thrown) and where it happened.
  function entry(err, ctx, now) {
    ctx = ctx || {};
    var stack =
      err && typeof err === "object" && typeof err.stack === "string"
        ? err.stack
        : "";
    var where = "";
    if (ctx.src)
      where =
        String(ctx.src).split("/").pop() +
        (ctx.line ? ":" + ctx.line + (ctx.col ? ":" + ctx.col : "") : "");
    else {
      var m = /(?:at |@)([^\s()]*:\d+:\d+)/.exec(stack);
      if (m) where = m[1].split("/").pop();
    }
    return {
      at: now,
      kind: ctx.kind === "promise" ? "promise" : "error",
      msg: clip(message(err), 300),
      where: clip(where, 200),
      stack: clip(stack, 2000),
      ver: VERSION,
      view: clip(ctx.view || "", 80),
      n: 1,
    };
  }
  function valid(x) {
    return (
      !!x &&
      typeof x === "object" &&
      typeof x.msg === "string" &&
      typeof x.at === "number"
    );
  }
  // Add an entry to a list: the same error again (message, place, version) counts up instead of repeating.
  function add(list, e, max) {
    list = Array.isArray(list) ? list.filter(valid) : [];
    var same = null;
    for (var i = 0; i < list.length; i++)
      if (
        list[i].msg === e.msg &&
        list[i].where === e.where &&
        list[i].ver === e.ver
      )
        same = list[i];
    if (same) {
      list = list.filter(function (x) {
        return x !== same;
      });
      e = Object.assign({}, same, {
        at: e.at,
        view: e.view,
        n: (+same.n || 1) + 1,
      });
    }
    return list.concat([e]).slice(-(max || MAX));
  }
  function store() {
    try {
      return root.localStorage || null;
    } catch (e) {
      return null;
    }
  }
  function read() {
    var s = store();
    if (!s || memOnly) return mem.slice();
    try {
      var a = JSON.parse(s.getItem(KEY) || "[]");
      return Array.isArray(a) ? a.filter(valid) : [];
    } catch (e) {
      return mem.slice();
    }
  }
  function write(list) {
    mem = list;
    var s = store();
    try {
      if (!s) throw new Error("no storage");
      s.setItem(KEY, JSON.stringify(list));
      memOnly = false;
      return true;
    } catch (e) {
      memOnly = true;
      return false;
    }
  }
  function format(list) {
    return (list || read())
      .slice()
      .reverse()
      .map(function (e) {
        return [
          new Date(e.at).toISOString() +
            " · v" +
            e.ver +
            (e.n > 1 ? " · " + e.n + " times" : "") +
            (e.view ? " · " + e.view : ""),
          e.msg + (e.where ? " (" + e.where + ")" : ""),
          e.stack,
        ]
          .filter(Boolean)
          .join("\n");
      })
      .join("\n\n");
  }
  function record(err, ctx) {
    if (busy) return null; // an error while logging must not loop
    busy = true;
    try {
      ctx = ctx || {};
      if (!ctx.view && root.location) ctx.view = root.location.hash || "";
      var e = entry(err, ctx, Date.now());
      var list = add(read(), e, MAX);
      write(list);
      try {
        if (typeof root.CustomEvent === "function" && root.dispatchEvent)
          root.dispatchEvent(
            new root.CustomEvent("cp-error", { detail: list[list.length - 1] }),
          );
      } catch (x) {}
      if (!root.CP_READY) bootError(list);
      return list[list.length - 1];
    } catch (x) {
      return null;
    } finally {
      busy = false;
    }
  }
  // The app did not start: say so instead of leaving "Loading…" up, with the details to copy. Plain DOM and
  // textContent only, so nothing in an error message can become markup.
  function bootError(list) {
    if (shown || typeof document === "undefined") return;
    var app = document.getElementById("app");
    if (!app) return;
    shown = true;
    var text = format(list);
    app.textContent = "";
    var box = document.createElement("section");
    box.className = "panel";
    box.setAttribute("role", "alert");
    box.style.margin = "16px";
    var h = document.createElement("h2");
    h.textContent = "Clash Planner could not start";
    var p = document.createElement("p");
    p.className = "small";
    p.textContent =
      "Your villages are still saved in this browser. Reload to try again. If it keeps happening, copy the details and report the problem.";
    var ta = document.createElement("textarea");
    ta.readOnly = true;
    ta.setAttribute("aria-label", "Error details");
    ta.style.width = "100%";
    ta.style.minHeight = "160px";
    ta.value = text;
    var row = document.createElement("div");
    row.className = "row";
    var reload = document.createElement("button");
    reload.className = "btn primary";
    reload.textContent = "Reload";
    reload.onclick = function () {
      root.location.reload();
    };
    var copy = document.createElement("button");
    copy.className = "btn";
    copy.textContent = "Copy details";
    copy.onclick = function () {
      ta.select();
      if (
        root.navigator &&
        navigator.clipboard &&
        navigator.clipboard.writeText
      )
        navigator.clipboard.writeText(text).then(
          function () {
            copy.textContent = "Copied";
          },
          function () {},
        );
    };
    var rep = document.createElement("a");
    rep.href = "https://github.com/Rahil316/ClashPlanner/issues";
    rep.target = "_blank";
    rep.rel = "noopener noreferrer";
    rep.textContent = "Report a problem";
    row.appendChild(reload);
    row.appendChild(copy);
    row.appendChild(rep);
    box.appendChild(h);
    box.appendChild(p);
    box.appendChild(ta);
    box.appendChild(row);
    app.appendChild(box);
  }

  root.CPErr = {
    KEY: KEY,
    MAX: MAX,
    record: record,
    list: read,
    clear: function () {
      write([]);
    },
    format: format,
    entry: entry,
    add: add,
  };
  if (root.addEventListener) {
    root.addEventListener("error", function (ev) {
      if (ev && ev.target && ev.target !== root) return; // a failed image or font, not a script error
      record(ev && (ev.error || ev.message || "Unknown error"), {
        src: ev && ev.filename,
        line: ev && ev.lineno,
        col: ev && ev.colno,
      });
    });
    root.addEventListener("unhandledrejection", function (ev) {
      record(ev && ev.reason !== undefined ? ev.reason : "Promise rejected", {
        kind: "promise",
      });
    });
  }
})(typeof window !== "undefined" ? window : this);
