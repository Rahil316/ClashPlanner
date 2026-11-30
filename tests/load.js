// Node loader for the split sources. tools/build.py joins src/core/*.js and src/ui/*.js the same way (file-name order,
// inside one function) for index.html; keep the two in step.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "../src");
function joined(folder) {
  if (fs.existsSync(path.join(SRC, folder + ".js")))
    throw new Error(
      "src/" +
        folder +
        ".js exists next to src/" +
        folder +
        "/: move its changes into the folder and delete it.",
    );
  const dir = path.join(SRC, folder);
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".js"))
    .sort()
    .map((f) => fs.readFileSync(path.join(dir, f), "utf8"))
    .join("");
}

// The core as a module: same text as in index.html, run with a `module` so it exports CP instead of setting window.CP.
function core() {
  const src =
    "(function (root) {\n  'use strict';\n" +
    joined("core") +
    "})(typeof window !== 'undefined' ? window : this);\n";
  const mod = { exports: {} };
  vm.runInThisContext("(function (module) {\n" + src + "\n})", {
    filename: "src/core (assembled)",
  })(mod);
  return mod.exports;
}

// The UI only runs inside the built page (it reads the embedded data from the DOM); here it is only compiled.
function compileUi() {
  new vm.Script(
    "(function () {\n  'use strict';\n" + joined("ui") + "})();\n",
    { filename: "src/ui (assembled)" },
  );
}

// The error log (src/errors.js) run against a fake window `win`; tools/build.py puts the version in the same way.
function errors(win) {
  const src = fs
    .readFileSync(path.join(SRC, "errors.js"), "utf8")
    .replace("__CP_VERSION__", "0.0.0-test");
  win.window = win;
  vm.runInNewContext(src, win, { filename: "src/errors.js" });
  return win.CPErr;
}

module.exports = { core, compileUi, errors };
