// ---------- Equipment (Tools) ----------
// Rankings come from data/equipment.json (community tier lists, dated and sourced); CP.eqAdvice applies them to this village.
function tierPill(id) {
  const x = (EQ.eq || {})[id];
  return x && x.tier
    ? ' <span class="pill tier tier-' +
        esc(x.tier) +
        '" title="Tier ' +
        esc(x.tier) +
        ' in community rankings">' +
        esc(x.tier) +
        "</span>"
    : "";
}
function eqName(x) {
  return (
    esc(x.name) +
    tierPill(x.id) +
    ' <span class="muted tiny">' +
    esc(x.heroName) +
    "</span>"
  );
}
const EQ_STEP = {
  "later-th": function () {
    return "Not available at this Town Hall yet.";
  },
  hero: function (x) {
    return "Unlock the " + esc(x.heroName) + " first.";
  },
  blacksmith: function (x) {
    return "Free when the Blacksmith reaches level " + x.bsNeed + ".";
  },
  level1: function () {
    return "Free from your Blacksmith. Pieces still at level 1 count as not unlocked here, so upgrade it once.";
  },
  buy: function (x) {
    return (
      esc(x.how || "From events, and later from the Trader.") +
      (x.gems ? " " + amt(x.gems, "GM") : "")
    );
  },
};
function equipHtml(d, v) {
  const st = d.state;
  const maxTh = CP.maxHall(d.db, "h");
  const sel = ui.eqTh || "now";
  const th = sel === "now" ? st.th : sel === "overall" ? "overall" : +sel;
  const A =
    th === st.th
      ? d.eq
      : CP.eqAdvice(st, d.sum, d.db, EQ, th === "overall" ? maxTh : th);
  const list =
    th === "overall"
      ? CP.eqRankFor(EQ, "overall")
          .map(function (id) {
            return A.items.find(function (x) {
              return x.id === id;
            });
          })
          .filter(Boolean)
      : A.ranked;
  let opts =
    '<option value="now"' +
    (sel === "now" ? " selected" : "") +
    ">Your TH" +
    st.th +
    '</option><option value="overall"' +
    (sel === "overall" ? " selected" : "") +
    ">Overall</option>";
  for (let t = 8; t <= maxTh; t++)
    if (t !== st.th)
      opts +=
        '<option value="' +
        t +
        '"' +
        (sel === String(t) ? " selected" : "") +
        ">TH" +
        t +
        "</option>";
  let h = '<div class="grid2">';
  // Loadouts and ore: always about your village now.
  const lo = Object.keys(d.eq.loadout).map(function (k) {
    return d.eq.loadout[k];
  });
  h +=
    '<section class="panel"><header><h2>Equip now</h2><span class="sub">your best pair per hero</span></header><div class="list">' +
    (lo.length
      ? lo
          .map(function (l) {
            const miss =
              l.best && !l.recommended
                ? l.best
                    .filter(function (id) {
                      return !l.pick.some(function (x) {
                        return x.id === id;
                      });
                    })
                    .map(function (id) {
                      const it = d.eq.items.find(function (x) {
                        return x.id === id;
                      });
                      return it ? it.name : id;
                    })
                : [];
            return (
              '<div class="li eq"><div><div class="t">' +
              esc(l.hero) +
              '</div><div class="s">' +
              (l.pick.length
                ? l.pick
                    .map(function (x) {
                      return esc(x.name) + " L" + x.lvl + tierPill(x.id);
                    })
                    .join(" + ")
                : "no equipment yet") +
              "</div>" +
              (miss.length
                ? '<div class="s">Best pair also needs ' +
                  esc(miss.join(" and ")) +
                  ".</div>"
                : "") +
              '</div><div class="r">' +
              (l.recommended ? '<span class="pill max">top pair</span>' : "") +
              "</div></div>"
            );
          })
          .join("")
      : '<p class="muted">No heroes in this export.</p>') +
    "</div></section>";
  const up = d.eq.upgrade.slice(0, 8);
  h +=
    '<section class="panel"><header><h2>Spend ore on</h2><button class="btn sm" data-act="eqOreQueue">Use as equipment queue</button></header><div class="list">' +
    (up.length
      ? up
          .map(function (x, i) {
            return (
              '<div class="li eq"><span class="idx">' +
              (i + 1) +
              '</span><div><div class="t">' +
              eqName(x) +
              '</div><div class="s">L' +
              x.lvl +
              " → " +
              x.cap +
              (x.uses || x.why ? " · " + esc(x.uses || x.why) : "") +
              '</div></div><div class="r"></div></div>'
            );
          })
          .join("")
      : '<p class="muted">Every piece you own is maxed for your Blacksmith.</p>') +
    '</div><p class="tiny muted">Ore costs and months are in Plan → Queue → Hero equipment.</p></section>';
  const un = d.eq.unlock
    .filter(function (x) {
      return x.step !== "later-th";
    })
    .slice(0, 10);
  h +=
    '<section class="panel"><header><h2>Get next</h2><span class="sub">unlock or buy, best first</span></header><div class="list">' +
    (un.length
      ? un
          .map(function (x) {
            return (
              '<div class="li eq"><div><div class="t">' +
              eqName(x) +
              '</div><div class="s">' +
              EQ_STEP[x.step](x) +
              "</div>" +
              (x.uses || x.why
                ? '<div class="s">' + esc(x.uses || x.why) + "</div>"
                : "") +
              '</div><div class="r"></div></div>'
            );
          })
          .join("")
      : '<p class="muted">You have every piece this Town Hall allows.</p>') +
    "</div></section>";
  h += "</div>";
  // Full ranking for any Town Hall, or overall.
  h +=
    '<section class="panel"><header><div><h2>Ranking</h2><div class="sub">' +
    (th === "overall"
      ? "every piece, at max Town Hall"
      : "what TH" + th + " can use, best first") +
    "</div></div>" +
    '<label class="f inline"><span>For</span><select data-change="eqTh" aria-label="Ranking for Town Hall">' +
    opts +
    "</select></label></header>" +
    '<div class="tablewrap"><table><thead><tr><th class="n">#</th><th>Equipment</th><th>Hero</th><th>You</th><th>Good for</th></tr></thead><tbody>' +
    list
      .map(function (x, i) {
        return (
          '<tr><td class="n">' +
          (i + 1) +
          "</td><td>" +
          esc(x.name) +
          tierPill(x.id) +
          (x.epic ? ' <span class="muted tiny">epic</span>' : "") +
          '</td><td class="small">' +
          esc(x.heroName) +
          '</td><td class="small">' +
          (x.owned
            ? "L" +
              x.lvl +
              (x.behind ? "" : ' <span class="pill max">max</span>')
            : '<span class="muted">not owned</span>') +
          '</td><td class="small">' +
          esc(x.uses || x.why) +
          "</td></tr>"
        );
      })
      .join("") +
    "</tbody></table></div></section>";
  h +=
    '<section class="panel"><header><h2>Where this comes from</h2><span class="sub">as of ' +
    esc(EQ.asOf || "?") +
    '</span></header><p class="small muted">' +
    esc(EQ.note || "") +
    '</p><ul class="small">' +
    (EQ.sources || [])
      .map(function (s) {
        return (
          '<li><a href="' +
          esc(s.url) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(s.title) +
          "</a>" +
          (s.date ? ' <span class="muted">(' + esc(s.date) + ")</span>" : "") +
          "</li>"
        );
      })
      .join("") +
    "</ul></section>";
  return h;
}
