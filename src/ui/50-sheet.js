// ---------- sheet / toast ----------
function sheet(html) {
  closeSheet();
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.id = "sheet";
  bg.innerHTML =
    '<div class="sheet" role="dialog" aria-modal="true">' + html + "</div>";
  bg.addEventListener("click", function (ev) {
    if (ev.target === bg) closeSheet();
  });
  document.body.appendChild(bg);
}
function closeSheet() {
  const s = document.getElementById("sheet");
  if (s) s.remove();
}
// A toast right after a data change carries an Undo button.
function toast(msg) {
  if (freshUndo) {
    freshUndo = null;
    toastAct(msg, "undo", "Undo");
    return;
  }
  toastAct(msg);
}
function toastAct(msg, act, label) {
  document.querySelectorAll(".toast").forEach(function (x) {
    x.remove();
  });
  const t = document.createElement("div");
  t.className = "toast" + (act ? " has-act" : "");
  t.setAttribute("role", "status");
  const sp = document.createElement("span");
  sp.className = "tmsg";
  sp.textContent = msg;
  t.appendChild(sp);
  if (act) {
    const b = document.createElement("button");
    b.className = "tact";
    b.setAttribute("data-act", act);
    b.textContent = label;
    t.appendChild(b);
  }
  const x = document.createElement("button");
  x.className = "tx";
  x.setAttribute("aria-label", "Dismiss");
  x.innerHTML = icon('<path d="M6 6l12 12M18 6L6 18"/>');
  x.onclick = function () {
    t.remove();
  };
  t.appendChild(x);
  document.body.appendChild(t);
  // Stays while hovered or focused (time to reach Undo), then goes after a short delay.
  let timer = 0;
  const arm = function (ms) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      t.remove();
    }, ms);
  };
  t.addEventListener("mouseenter", function () {
    clearTimeout(timer);
  });
  t.addEventListener("focusin", function () {
    clearTimeout(timer);
  });
  t.addEventListener("mouseleave", function () {
    if (!t.contains(document.activeElement)) arm(2000);
  });
  t.addEventListener("focusout", function (ev) {
    if (!t.contains(ev.relatedTarget)) arm(2000);
  });
  arm(act ? 7000 : 2600);
}
function confirmBox(msg, onYes) {
  sheet(
    "<header><h2>Are you sure?</h2></header><p>" +
      esc(msg) +
      '</p><div class="row"><button class="btn danger" id="yes-btn">Yes</button><button class="btn" data-act="closeSheet">Cancel</button></div>',
  );
  document.getElementById("yes-btn").onclick = function () {
    closeSheet();
    onYes();
  };
}

async function saveFile(name, text, mime) {
  try {
    if (window.claude && window.claude.use) {
      const dl = await window.claude.use("downloads");
      if (dl) {
        await dl.save({ filename: name, data: text });
        toast("Saved " + name);
        return;
      }
    }
  } catch (e) {
    /* fall through */
  }
  try {
    const blob = new Blob([text], { type: mime || "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 4000);
    let framed = true;
    try {
      framed = window.top !== window.self;
    } catch (e) {}
    if (!framed) {
      toast("Saved " + name);
      return;
    }
  } catch (e) {}
  showText(name, text);
}
function showText(name, text) {
  sheet(
    "<header><h2>" +
      esc(name) +
      '</h2><button class="btn sm" data-act="closeSheet">Close</button></header><p class="small muted">If no file was saved, copy this text and keep it in a file named ' +
      esc(name) +
      '.</p><textarea id="out-text" readonly style="min-height:220px">' +
      esc(text) +
      '</textarea><div class="row"><button class="btn primary" id="copy-out">Copy</button></div>',
  );
  document.getElementById("copy-out").onclick = function () {
    copyText(text);
  };
}
function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(text).then(
      function () {
        toast("Copied");
      },
      function () {
        toast("Copy failed — select the text and copy it");
      },
    );
  else toast("Select the text and copy it");
}
