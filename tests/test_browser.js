// Browser round: the built index.html in headless Chrome, driven over the DevTools protocol (no dependencies).
// Loads the app, imports the example export through the UI, opens every page and sub-tab at phone and desktop width
// (no errors, no sideways scroll), then checks the error log, Data health and the start-up error screen.
// Run: node tests/test_browser.js   (after python3 tools/build.py; skipped when Chrome isn't found; CHROME=path overrides)
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const REPO = path.join(__dirname, "..");
const CHROME =
  process.env.CHROME ||
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => fs.existsSync(p));
if (!CHROME) {
  console.log(
    "skipped — browser round: Chrome not found (set CHROME=/path/to/chrome)",
  );
  process.exit(0);
}
const SCRATCH = fs.mkdtempSync(path.join(os.tmpdir(), "cp-browser-"));
const PROFILE = path.join(SCRATCH, "chrome-profile");
const PORT = +(process.env.PORT || 8765);
const DEBUG_PORT = PORT + 1;
const URL0 = "http://localhost:" + PORT + "/"; // localhost, so the service worker registers as it does online
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log(
    (ok ? "PASS " : "FAIL ") + name + (detail && !ok ? " — " + detail : ""),
  );
}
const procs = [];
function cleanup() {
  procs.forEach((p) => p.kill());
  fs.rmSync(SCRATCH, { recursive: true, force: true });
}
setTimeout(() => {
  console.error("FAIL browser round timed out");
  cleanup();
  process.exit(1);
}, 240000).unref();

(async () => {
  const server = spawn(
    "python3",
    ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"],
    { cwd: REPO, stdio: "ignore" },
  );
  procs.push(server);
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(URL0)).ok) break;
    } catch (e) {
      await sleep(200);
    }
  }
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--remote-debugging-port=" + DEBUG_PORT,
      "--user-data-dir=" + PROFILE,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  procs.push(chrome);
  let list;
  for (let i = 0; i < 50 && !list; i++) {
    try {
      list = await (
        await fetch("http://127.0.0.1:" + DEBUG_PORT + "/json/list")
      ).json();
    } catch (e) {
      await sleep(200);
    }
  }
  const page = list.find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let seq = 0;
  const pending = {};
  const events = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending[d.id]) {
      pending[d.id](d);
      delete pending[d.id];
    } else events.push(d);
  };
  const send = (method, params = {}) =>
    new Promise((res) => {
      const i = ++seq;
      pending[i] = res;
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const ev = async (expr) => {
    const r = await send("Runtime.evaluate", {
      expression: expr,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.result && r.result.exceptionDetails)
      throw new Error(
        expr.slice(0, 60) +
          ": " +
          JSON.stringify(
            r.result.exceptionDetails.exception &&
              r.result.exceptionDetails.exception.description,
          ),
      );
    return r.result.result.value;
  };
  const jsErrors = () =>
    events
      .filter((e) => e.method === "Runtime.exceptionThrown")
      .map((e) =>
        e.params.exceptionDetails.exception
          ? e.params.exceptionDetails.exception.description.split("\n")[0]
          : e.params.exceptionDetails.text,
      );
  const consoleErrors = () =>
    events
      .filter(
        (e) =>
          e.method === "Runtime.consoleAPICalled" && e.params.type === "error",
      )
      .map((e) => e.params.args.map((a) => a.value || a.description).join(" "));
  const netErrors = () =>
    events
      .filter(
        (e) =>
          e.method === "Log.entryAdded" && e.params.entry.level === "error",
      )
      .map((e) => e.params.entry.text + " " + (e.params.entry.url || ""));
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Log.enable");
  const go = async (url) => {
    const loaded = new Promise((r) => {
      const t = setInterval(() => {
        if (
          events.some(
            (e) =>
              e.method === "Page.loadEventFired" && !e.seen && (e.seen = 1),
          )
        ) {
          clearInterval(t);
          r();
        }
      }, 50);
    });
    await send("Page.navigate", { url });
    await loaded;
    await sleep(600);
  };
  const phone = () =>
    send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
  const desktop = () =>
    send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
  const errCount = () => ev("window.CPErr ? CPErr.list().length : -1");
  const text = () => ev("document.getElementById('app').innerText");

  // 1. Fresh start, no village.
  await phone();
  await go(URL0);
  check("app starts (no village)", await ev("window.CP_READY === true"));
  check(
    "error log loaded first",
    await ev("typeof CPErr === 'object' && CPErr.list().length === 0"),
  );
  // The app version is VERSION in sw.js; the build writes it into the error log script.
  const ver = fs
    .readFileSync(path.join(__dirname, "../sw.js"), "utf8")
    .match(/VERSION = ["']([^"']+)["']/)[1];
  check(
    "version " + ver + " in error log",
    await ev(
      "CPErr.record.toString().length > 0 && document.documentElement.outerHTML.includes('var VERSION = \"" +
        ver +
        "\"')",
    ),
  );
  check(
    "no JS errors on first load",
    jsErrors().length === 0,
    jsErrors().join(" | "),
  );

  // 2. Import the example export through the UI.
  const exp = fs.readFileSync(
    path.join(REPO, "tests/example-export.json"),
    "utf8",
  );
  await ev("location.hash = '#files/import'");
  await sleep(400);
  await ev(
    "document.getElementById('imp-text').value = " +
      JSON.stringify(exp) +
      "; document.querySelector('[data-act=importExport]').click(); true",
  );
  await sleep(1500);
  const vill = await ev(
    "JSON.parse(localStorage.getItem('clashPlanner.v1')||'{}').villages",
  );
  check("example village imported", vill && Object.keys(vill).length === 1);
  check(
    "no errors after import",
    (await errCount()) === 0 && jsErrors().length === 0,
    jsErrors().join(" | "),
  );

  // 3. Every page and sub-tab, phone then desktop.
  const PAGES = [
    "home",
    "items",
    "plan",
    "calendar",
    "reminders",
    "tools",
    "database",
    "files",
    "settings",
  ];
  const TOOLS = ["equip", "report", "walls", "helpers", "crafted"];
  for (const [label, size] of [
    ["phone", phone],
    ["desktop", desktop],
  ]) {
    await size();
    const before = jsErrors().length;
    const visited = [],
      bad = [],
      wide = [];
    for (const p of PAGES) {
      await ev("location.hash = '#" + p + "'");
      await sleep(250);
      let subs = await ev(
        "[...document.querySelectorAll('[data-act=sub][data-page=" +
          p +
          "]')].map(b => b.dataset.v)",
      );
      if (p === "tools") subs = TOOLS;
      if (!subs.length) subs = [null];
      for (const s of subs) {
        await ev("location.hash = '#" + p + (s ? "/" + s : "") + "'");
        await sleep(350);
        const t = await text();
        const name = p + (s ? "/" + s : "");
        visited.push(name);
        if (!t || t.length < 40 || /could not start/i.test(t))
          bad.push(name + " (empty or failed)");
        const over = await ev(
          "document.documentElement.scrollWidth - window.innerWidth",
        );
        if (over > 1) wide.push(name + " +" + over + "px");
      }
    }
    const errs = jsErrors().slice(before);
    check(
      label + ": " + visited.length + " views render",
      bad.length === 0,
      bad.join(", "),
    );
    check(
      label + ": no JS errors on any view",
      errs.length === 0 && (await errCount()) === 0,
      errs.join(" | "),
    );
    check(label + ": no sideways scroll", wide.length === 0, wide.join(", "));
  }
  await phone();

  // Village sheet: each card says whether the village needs a look.
  await ev("document.querySelector('[data-act=vsheet]').click(); true");
  await sleep(300);
  const vatt = await ev(
    "[...document.querySelectorAll('#vsheet-bg .vrow .vatt')].map(e => e.className + ': ' + e.textContent)",
  );
  check(
    "village card shows attention status",
    vatt.length === 1 &&
      /^vatt (warn|good): (\d+ due|Nothing due|All workers busy)/.test(vatt[0]),
    JSON.stringify(vatt),
  );
  await ev("document.querySelector('[data-act=vsheet]').click(); true");
  await sleep(200);

  // Magic items: with potions, books and a hammer counted, Recommended use names each of them.
  await ev("location.hash = '#plan/magic'");
  await sleep(400);
  const ITEMS = [
    "Builder Potion",
    "Research Potion",
    "Book of Heroes",
    "Book of Everything",
    "Hammer of Building",
  ];
  await ev(
    JSON.stringify(ITEMS) +
      ".forEach(n => { const i = document.querySelector('[data-mi=\"' + n + '\"]'); if (!i) return; i.value = 1; i.dispatchEvent(new Event('change', { bubbles: true })); }); true",
  );
  await sleep(300);
  const reco = await ev(
    "(document.getElementById('magic-reco') || {}).innerText || ''",
  );
  check(
    "Recommended use covers potions, books and hammers",
    ITEMS.every((n) => reco.includes(n)) && /Saves/.test(reco),
    reco.slice(0, 600),
  );
  check(
    "no errors on Recommended use",
    jsErrors().length === 0 && (await errCount()) === 0,
    jsErrors().join(" | "),
  );
  if (process.env.SHOW_RECO) console.log(reco);

  // 4. Data after the switch: the right equipment piece, new TH19 items, sources.
  await ev("location.hash = '#tools/equip'");
  await sleep(500);
  const eqText = await text();
  check("equipment page names Electro Fangs", /Electro Fangs/.test(eqText));
  await ev("location.hash = '#settings/about'");
  await sleep(400);
  const about = await text();
  check(
    "About credits ClashKing",
    /ClashKing/.test(about) && !/clash-of-clans-data/.test(about),
  );
  check(
    "About shows empty error log",
    /Error log/.test(about) && /No errors so far/.test(about),
  );
  await ev("location.hash = '#database/health'");
  await sleep(500);
  const health = await text();
  check(
    "Data health: no broken entries",
    !/not an amount|unknown resource|forbidden key|not a number of seconds/.test(
      health,
    ),
  );

  // 5. Error log end to end: an error and a rejected promise after start.
  const nBefore = jsErrors().length;
  await ev(
    "setTimeout(() => { throw new Error('browser test boom'); }, 0); Promise.reject(new Error('browser test promise')); true",
  );
  await sleep(800);
  check(
    "thrown error reaches the page as a real error",
    jsErrors().length > nBefore,
  );
  const log = await ev("CPErr.list().map(e => e.kind + ':' + e.msg)");
  check(
    "error log has both",
    log.includes("error:browser test boom") &&
      log.includes("promise:browser test promise"),
    JSON.stringify(log),
  );
  check(
    "toast points to the log",
    /Error log/.test(
      await ev("(document.querySelector('.toast')||{}).innerText||''"),
    ),
  );
  await ev("location.hash = '#settings/about'");
  await sleep(400);
  const about2 = await text();
  check(
    "About lists the errors",
    /browser test boom/.test(about2) && /2 errors/.test(about2),
  );
  await ev("document.querySelector('[data-act=errCopy]').click(); true");
  await sleep(300);
  check(
    "Copy details sheet shows the text",
    /browser test boom/.test(
      await ev("(document.getElementById('err-text')||{}).value||''"),
    ),
  );
  await ev(
    "document.querySelector('#sheet [data-act=closeSheet]').click(); true",
  );
  await sleep(200);
  await ev("document.querySelector('[data-act=errClear]').click(); true");
  await sleep(400);
  check(
    "Clear empties the log",
    (await errCount()) === 0 && /No errors so far/.test(await text()),
  );
  // An escaped message: the log entry must not become markup in About.
  await ev(
    "CPErr.record(new Error('<img src=x id=xss>')); location.hash = '#home'; true",
  );
  await sleep(400);
  await ev("location.hash = '#settings/about'; true");
  await sleep(500);
  check(
    "error text is escaped in About",
    await ev(
      "!document.getElementById('xss') && document.getElementById('app').innerText.includes('<img src=x id=xss>')",
    ),
  );
  await ev("CPErr.clear(); true");

  // 6. A broken Database edit shows in Data health.
  await ev(
    "(() => { const s = JSON.parse(localStorage.getItem('clashPlanner.v1')); s.ov.lv['4000000'] = {'3': {secs: -5}}; localStorage.setItem('clashPlanner.v1', JSON.stringify(s)); return true; })()",
  );
  await ev("location.hash = '#database/health'; true");
  await sleep(200);
  const reloaded = new Promise((r) => {
    const t = setInterval(() => {
      if (
        events.some(
          (e) => e.method === "Page.loadEventFired" && !e.seen && (e.seen = 1),
        )
      ) {
        clearInterval(t);
        r();
      }
    }, 50);
  });
  await send("Page.reload");
  await reloaded;
  await sleep(800);
  check(
    "Data health flags a broken edit",
    /Barbarian/.test(await text()) &&
      /time is not a number of seconds/.test(await text()),
  );
  await ev(
    "(() => { const s = JSON.parse(localStorage.getItem('clashPlanner.v1')); delete s.ov.lv['4000000']; localStorage.setItem('clashPlanner.v1', JSON.stringify(s)); return true; })()",
  );

  // 7. Start-up failure: a copy of the page with a broken database.
  const brokenDir = path.join(SCRATCH, "broken");
  fs.mkdirSync(brokenDir, { recursive: true });
  const html = fs
    .readFileSync(path.join(REPO, "index.html"), "utf8")
    .replace(
      /(<script type="application\/json" id="db-json">)[\s\S]*?(<\/script>)/,
      "$1{broken$2",
    );
  fs.writeFileSync(path.join(brokenDir, "index.html"), html);
  await go("file://" + path.join(brokenDir, "index.html"));
  const bt = await text();
  check(
    "start-up error screen instead of Loading…",
    /could not start/i.test(bt) && !/Loading Clash Planner/.test(bt),
    bt.slice(0, 120),
  );
  check(
    "start-up screen has Reload and Copy",
    await ev(
      "[...document.querySelectorAll('#app button')].map(b=>b.textContent).join('|') === 'Reload|Copy details'",
    ),
  );
  check(
    "start-up error is logged",
    (await ev("CPErr.list()[0].msg")).includes("JSON"),
    await ev("JSON.stringify(CPErr.list())"),
  );

  const net = netErrors().filter(
    (t) => !/fonts\.(googleapis|gstatic)|\/broken\//.test(t),
  );
  check("no failed requests (fonts aside)", net.length === 0, net.join(" | "));
  const ce = consoleErrors();
  console.log(
    "\nconsole.error lines: " + (ce.length ? ce.join(" | ") : "none"),
  );
  const failed = results.filter((r) => !r.ok).length;
  console.log(
    "\n" + (results.length - failed) + " of " + results.length + " passed",
  );
  console.log(failed ? "" : "ok — browser round");
  ws.close();
  cleanup();
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error("RUNNER ERROR", e);
  cleanup();
  process.exit(2);
});
