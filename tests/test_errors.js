// The error log (src/errors.js) against a fake window: records, counts repeats, caps the list, survives broken or
// full storage, never loops, and shows a start-up error as plain text. Run: node tests/test_errors.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const load = require("./load.js");
// Arrays made inside the logger's own context have another Array prototype: compare plain copies.
const plain = (x) => JSON.parse(JSON.stringify(x));

function storage(opts) {
  opts = opts || {};
  const data = {};
  return {
    data: data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      if (opts.full) throw new Error("QuotaExceededError");
      data[k] = String(v);
    },
  };
}
// A tiny DOM: enough for the start-up error screen.
function el(tag) {
  return {
    tag: tag,
    children: [],
    style: {},
    attrs: {},
    textContent: "",
    value: "",
    appendChild(c) {
      this.children.push(c);
      return c;
    },
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
    select() {},
  };
}
function win(opts) {
  opts = opts || {};
  const L = {};
  const w = {
    location: { hash: "#plan/queue", reload() {} },
    addEventListener(t, f) {
      (L[t] = L[t] || []).push(f);
    },
    dispatchEvent(ev) {
      (L[ev.type] || []).forEach((f) => f(ev));
      return true;
    },
    CustomEvent: function (type, o) {
      this.type = type;
      this.detail = o && o.detail;
    },
    fire(type, ev) {
      ev.type = type;
      (L[type] || []).forEach((f) => f(ev));
    },
  };
  if (opts.blocked)
    Object.defineProperty(w, "localStorage", {
      get() {
        throw new Error("SecurityError");
      },
    });
  else w.localStorage = opts.storage || storage();
  if (opts.dom) {
    const app = el("div");
    app.textContent = "Loading Clash Planner…";
    w.document = {
      getElementById: (id) => (id === "app" ? app : null),
      createElement: el,
    };
    w.app = app;
  }
  return w;
}

// Records an error with its message, version and page; the same error again counts up.
let w = win();
let E = load.errors(w);
w.CP_READY = true;
const e1 = E.record(new TypeError("x is undefined"));
assert.strictEqual(e1.msg, "TypeError: x is undefined");
assert.strictEqual(e1.ver, "0.0.0-test");
assert.strictEqual(e1.view, "#plan/queue");
E.record(new TypeError("x is undefined"));
assert.strictEqual(E.list().length, 1, "repeat is counted, not added");
assert.strictEqual(E.list()[0].n, 2, "repeat count");
assert.ok(
  JSON.parse(w.localStorage.data[E.KEY]).length === 1,
  "kept in localStorage",
);

// Keeps only the newest MAX.
for (let i = 0; i < E.MAX + 10; i++) E.record(new Error("e" + i));
assert.strictEqual(E.list().length, E.MAX, "capped");
assert.strictEqual(E.list()[E.MAX - 1].msg, "e" + (E.MAX + 9), "newest kept");
E.clear();
assert.deepStrictEqual(plain(E.list()), [], "clear");

// Long messages and stacks are cut; odd things thrown still give a message.
const big = new Error("m".repeat(1000));
big.stack = "s".repeat(5000);
const eb = E.record(big);
assert.ok(eb.msg.length <= 300 && eb.stack.length <= 2000, "clipped");
assert.strictEqual(E.record({ code: 7 }).msg, '{"code":7}');
assert.strictEqual(E.record("plain text").msg, "plain text");

// Window events: script errors and rejected promises are caught.
E.clear();
w.fire("error", {
  error: new Error("boom"),
  filename: "https://x/ClashPlanner/index.html",
  lineno: 12,
  colno: 5,
});
w.fire("unhandledrejection", { reason: { why: "no" } });
let log = E.list();
assert.strictEqual(log[0].where, "index.html:12:5", "where from the event");
assert.deepStrictEqual([log[1].kind, log[1].msg], ["promise", '{"why":"no"}']);
w.fire("error", { message: "img failed", target: {} });
assert.strictEqual(E.list().length, 2, "a failed image is not a script error");

// An error inside a cp-error listener does not loop.
let calls = 0;
w.addEventListener("cp-error", function () {
  calls++;
  E.record(new Error("from the listener"));
});
E.record(new Error("first"));
assert.strictEqual(calls, 1, "listener ran once");
assert.ok(
  !E.list().some((x) => x.msg === "from the listener"),
  "no logging while logging",
);

// Broken, full or blocked storage: the log keeps working in memory.
const bad = storage();
bad.data["clashPlanner.errors"] = "not json";
w = win({ storage: bad });
E = load.errors(w);
w.CP_READY = true;
assert.deepStrictEqual(plain(E.list()), [], "unreadable log reads as empty");
E.record(new Error("after"));
assert.strictEqual(E.list().length, 1, "and is replaced");
bad.data["clashPlanner.errors"] =
  '[{"msg":1},{"msg":"ok","at":5,"__proto__":{"x":1}}]';
assert.deepStrictEqual(
  plain(E.list().map((x) => x.msg)),
  ["ok"],
  "invalid entries dropped",
);
assert.strictEqual({}.x, undefined, "no prototype pollution");
for (const opts of [{ storage: storage({ full: true }) }, { blocked: true }]) {
  w = win(opts);
  E = load.errors(w);
  w.CP_READY = true;
  assert.ok(
    E.record(new Error("kept")),
    "records with storage " + Object.keys(opts)[0],
  );
  assert.strictEqual(E.list()[0].msg, "kept", "read back from memory");
}

// Start-up failure: the "Loading…" text is replaced by the error screen, built with textContent only.
w = win({ dom: true });
E = load.errors(w);
E.record(new Error('<img src=x onerror="alert(1)">'));
const box = w.app.children[0];
assert.ok(box && box.attrs.role === "alert", "error screen shown");
assert.strictEqual(w.app.textContent, "", "Loading… text removed");
const ta = box.children.find((c) => c.tag === "textarea");
assert.ok(
  ta.value.includes('<img src=x onerror="alert(1)">'),
  "details shown as plain text",
);
E.record(new Error("second"));
assert.strictEqual(w.app.children.length, 1, "screen shown once");
w = win({ dom: true });
E = load.errors(w);
w.CP_READY = true;
E.record(new Error("after start"));
assert.strictEqual(
  w.app.children.length,
  0,
  "no screen once the app is running",
);
const src = fs.readFileSync(path.join(__dirname, "../src/errors.js"), "utf8");
assert.ok(
  !/innerHTML|insertAdjacentHTML|eval\(|new Function/.test(src),
  "no markup or eval in the logger",
);

// Copy text: newest first, with version and place.
w = win();
E = load.errors(w);
w.CP_READY = true;
E.record(new Error("older"));
E.record(new Error("newer"));
const txt = E.format();
assert.ok(
  txt.indexOf("newer") < txt.indexOf("older") && txt.includes("v0.0.0-test"),
  "format",
);

console.log("ok — error log");
