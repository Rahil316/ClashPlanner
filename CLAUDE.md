# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Clash Planner: a single-page, backend-free Clash of Clans upgrade planner, served by GitHub Pages at https://rahil316.github.io/ClashPlanner/ and installable as a PWA. Users paste the in-game village export (JSON); the app decodes it against an upgrade database, shows progress toward Town Hall caps, schedules upgrade queues, derives reminders, and keeps all state in the browser (localStorage) with file/text backup and restore.

The owner plays a Town Hall 17 village and tracks a friend's village ("Rohan") in the same app. They are active in clan wars, so plans must respect a "max heroes upgrading at once" rule (default 2 of 6, keeping 4 for attacks).

## Layout

- `index.html` — **generated**. Never edit by hand; run `python3 tools/build.py`.
- `src/core/NN-name.js` — pure logic, no DOM, split by concern (base constants, db, caps, parse, summary, priorities, schedule, diff, magic, books, walls, equipment, ore, health, ics, format, api). Same one-closure rule as the UI below; `99-api.js` lists what is exported (`module.exports` in Node, `window.CP` in the browser), so add new functions there.
- `src/ui/NN-name.js` — the UI, split by concern (state and undo, derive, format, shell, start-next suggestions, one file per page, sheet, import, events, view, boot). The parts are **one closure**: `build.py` joins them in file-name order inside a single `(function () { 'use strict'; … })()`, so they share every top-level name and none has its own scope. Function declarations hoist across parts; a top-level `const`/`let` is only usable once its part has run, so code that runs at load time (not inside a function called later) must come after what it uses. Pick the prefix number to set the order.
- `src/style.css` — tokens in `:root`, dark theme under `prefers-color-scheme` and `[data-theme="dark"]`. Mobile first: bottom tab bar, side rail at ≥900px. Fonts: Lilita One (`--font-display`: headings, dates, big numbers, avatar) and Nunito (`--font-body`). Lilita One has one weight, so keep `font-weight: 400` wherever it is used.
- `src/index.tpl.html` — template with `/*CSS*/ /*DB*/ /*EQ*/ /*PRIO*/ /*SEED*/ /*CORE*/ /*UI*/` placeholders.
- `data/db.json` — upgrade database (see below).
- `data/equipment.json` — hand-curated hero equipment rankings and how each piece is obtained (see "Hero equipment rankings" below). Not generated; `build_db.py` never touches it.
- `data/priorities.json` — hand-curated upgrade order by Town Hall for buildings, heroes, lab and pets (see "Upgrade order by Town Hall" below). Not generated.
- `tools/build.py` — assembles `index.html`. `VERSION` in `sw.js` is the app version (semver, e.g. `0.1.4`): it names the service worker cache and the build writes it into the UI's `"__CP_VERSION__"` placeholder (`APP_VERSION` in `00-state.js`; `APP_STAGE` there adds "beta"; shown in Settings → About and the side menu footer). `--bump` adds 1 to the last number, `--bump:x.y.z` sets it exactly; either updates `sw.js` before building, so the page only changes version on a bump.
- `tools/build_db.py` — regenerates `data/db.json` from a clash-of-clans-data checkout and applies hand corrections.
- `tests/test_core.js` + `tests/example-export.json` — smoke test with an anonymised export. `tests/load.js` joins `src/core/` the same way the build does and loads it as a module (and compiles `src/ui/`); keep its join in step with `tools/build.py`.
- `build.py` and `tests/load.js` stop if `src/core.js` or `src/ui.js` exists next to its folder: an edit to the old single file would otherwise be silently ignored.
- `manifest.json`, `sw.js` (network-first for the page, cache-first for assets and Google Fonts), `icon-*.png`, `.nojekyll`.

## Commands

```sh
node tests/test_core.js          # must pass before committing
python3 tools/build.py           # rebuild index.html only (local iteration)
python3 tools/build.py --bump        # release: bump the patch version (0.1.4 -> 0.1.5) and rebuild
python3 tools/build.py --bump:0.2.0  # release with an exact version
python3 -m http.server 8000      # preview at http://localhost:8000 (the service worker registers only on https or localhost)
```

Formatting: Prettier with its defaults (no config file; VS Code formats on save with it). Run `npx prettier --write .`; `.prettierignore` keeps out the generated `index.html` and `data/db.json` and the raw test export. Python files are not formatted. `build.py --bump` accepts either quote style for `VERSION` in `sw.js`.

No `package.json`, dependencies, linter or CI. The smoke test is one plain `assert` script with no runner: it stops at the first failing assertion, so there is no way to run one check alone. It also compiles the assembled `src/ui/` parts (no UI behaviour is tested).

The UI reads the database and seed state from the `#db-json` and `#seed-json` script tags that the build fills in, so it runs only inside the built `index.html`. Rebuild before checking a UI change in the browser.

Always commit `index.html` and `sw.js` together with source changes, otherwise installed apps keep the old version.

`CHANGELOG.md` lists what changed in each version, newest first, written for players (no code names). When you bump the version, add a section for it with the date. Don't bump for changes that only touch docs (README, CLAUDE.md, CHANGELOG.md): they don't change the app; small app tweaks that go out with them can join the current version's section.

The smoke test covers: TH17 gates and caps, the scheduler's 2-heroes-at-once rule, duration and number parsing, L1 equipment counted as not unlocked, the diff for newly unlocked equipment and its finish time from the older export's timer, and time-based progress (range, target, walls and equipment kept out), the start-next suggestions (`startNow`, `nextAfter`), magic items (potion, book, items before the export, helpers from the export), equipment advice (ranking covers every database piece, per-TH availability, Ore queue default) Builder Base heroes not waiting on home heroes, an edited potion value replacing the game value, the researched upgrade order (every name in the database, nearest-TH fallback, heroes and lab follow it), a running guardian upgrade (TH18 `guardians` section) holding a builder, the next Town Hall planned last (and left out with `nextHall: false`), and one follow-up per job (`nextAfter`, including two copies finishing 20 s apart). Add a check there when you change core logic.

## UI conventions (`src/ui/`)

- HTML is built from strings; every value inserted must go through `esc()`. Helpers that return markup (`amt`, `costStr`, `resIcon`, `catIcon`, `levelsStr`) are already safe; never pass their output through `esc()` again (it shows the raw markup).
- Events are delegated via `data-act`, `data-change`, `data-input`, `data-tab`, `data-setting` attributes. An element with both `data-tab` and `data-act` is handled as `data-act`.
- Shell: header with a menu button (opens the side drawer), then the village switcher (avatar, name with a chevron, TH and tag; `data-act="vsheet"`), and on phones Calendar and Reminders as icon buttons on the right (`top: 1` in `TABS`, `topActs()`; Reminders carries the due badge). Those two are left out of the bottom bar on phones and sit in the side rail at ≥900px, where the header icons are hidden. Village sheet (`vsheetOpen()`/`vsheetHtml()`, `ui.vsheet`): drops down under the header (the header stays visible, the chevron flips, tapping the name again closes it; also the backdrop or Escape): "Villages" with Paste (clipboard import, hidden when framed) and Add village (Data → Import) on the right, one card per village (tap to switch, tick on the current one; the avatar with a pencil badge is its edit button, `editV`, which switches to it and opens Data → This village). The village-on-open "Always ask" choice opens this sheet. The drawer is the menu only: go to any page, undo/redo, About; a round close button floats outside it on its right (the drawer is `100vw - 56px` at most to leave room). Page tabs: bottom bar on phones, side rail at ≥900px; Database and Data only in the drawer on phones; tabs with `menu: 1` (Settings) only in the drawer. Sub-tabs at the top of each page via `subtabs(page, items)`, remembered in `ui.sub[page]`.
- Pages and sub-tabs: Home (overview, running, progress, changes), Upgrades (home village, Builder Base), Plan (queue, timeline, items used, rules), Calendar (month, agenda; controls live in a bottom sheet, see Filter sheets), Reminders (all, home village, builder base, mine; then Village, Within and Workers dropdowns, Workers = Builders / Labs via `REM_LANES`; Mark all done on Due now), Tools (a list of cards, not sub-tabs: equipment, books, report, walls, items, helpers, crafted; each tool has a back bar, `TOOLS` in `45-tools.js`, and `ui.sub.tools = ""` or `#tools` is the list), Database (health, map, edit), Data (import, village), Settings (general: clipboard check, village on open, theme; backup: save, restore, start over; about: version, data and privacy, sources, Supercell fan content notice). The side menu footer links to About. Old `#files/settings` and `#files/backup` views are mapped to Settings (`oldView()` in `80-view.js`).
- Dates: `when(ms)` and `sdt(ms)` say "today, 23:28" / "tomorrow, …" / "yesterday, …" (`relDay()`) and the full date otherwise; `dayLabel(ms)` gives "Today" / "Tomorrow" / "Yesterday" / the date for day headings (Agenda, the selected day in Month, Next 24 hours). Month cells show up to 6 category icons per day (`CAT_ICON`, tinted by `--lane`), names beside them only on wide screens.
- Filter sheets: keep a page's content first. Filters and options go behind a filter icon button (`filterBtn(act, n)` in `43-calendar.js`, `n` = a count shown on it) that opens a bottom sheet (`sheet()`), with option rows (`.optrow`: icon, label, control) and Done. Controls in the sheet act at once (`render()` redraws the page under it). Slim page titles use `.pagebar` (title, note, actions on the right). Calendar: `calOptsSheet()` with the worker checkboxes (`ui.calLanes`), agenda length (`ui.calDays`: 14/30/60/90) and Export to phone calendar; both kept in `clashPlanner.view` as `cal: {lanes, days}`.
- The open page and sub-tab survive refreshes and reopening: URL hash `#tab/sub` plus localStorage key `clashPlanner.view` (`saveView()`).
- Back button (`80-view.js`): `saveView()` records each change of page/sub-tab in `NAV` (sessionStorage `clashPlanner.nav`; returning to a page already in the path cuts the loop). A spare history entry (`{cp:"top"}` over `{cp:"base"}`) catches the phone's back: `popstate` on base runs `navBack()` (close sheet → village sheet → drawer, else pop `NAV`, else Home) and re-arms. At Home with nothing behind, the installed app (`IS_APP`, display-mode standalone) shows "Press back again to exit" and stays unarmed for 2 s so the next back closes it; a browser tab just leaves. Armed on the first pointerdown/keydown (browsers skip entries added without a user gesture); never when `FRAMED`. `saveView()` keeps `history.state` when it replaces the URL, and `showView()` sets `navBacking` so a step back isn't recorded as a new step.
- `render()` replaces the whole page, so it saves and restores scroll positions for `KEEP_SCROLL` (main, sub-tab bars, chip rows, tables, nav, drawer). Switching sub-tab or page scrolls the content to the top on purpose.
- Undo: every `save()` that changes data (not display prefs like theme or clipboard mode, and not the current village) keeps the previous state. The next toast gets an Undo button (toasts, `toastAct()` in `50-sheet.js`: × or Escape dismisses, hover or focus keeps them up; Undo ones last 7 s, others 2.6 s), the drawer lists Undo/Redo, and Ctrl/Cmd+Z works. Up to 25 steps, kept in sessionStorage (`clashPlanner.undo`), so they survive a refresh but not closing the app. Give a new action a label in `ACT_LABEL`. Destructive actions still ask first (`confirmBox`).
- Storage full: there is no "Saved" badge; when `localStorage.setItem` fails, `storageBar()` shows a warning with Save backup and "Thin old exports" (`thinSnaps()`: keeps the last 60 days plus one export per week, and always the first and latest).
- Clipboard: `checkClip()` runs on load, focus and visibility change (not when `FRAMED`). A newer export for a known tag, or a new tag, shows the offer banner (`prefs.clipMode` `offer`), imports directly (`auto`), or does nothing (`off`).
- Start next (`35-suggest.js`): `freeNow(d)` wraps `CP.startNow` for the village's lanes (`laneOn`). It shows on Running (a Start next block under each lane with free slots, or why the slot stays free and a link to that Plan queue), Overview (free-now tasks first, marked "start now"), Calendar (a Free now panel on the agenda and on today; finish rows and the phone calendar export say "then start …" via `CP.nextAfter`) and Reminders. Start next rows merge the same upgrade on several copies into one row with ×n (`sameJobs()`). `staleNote(d)` says the suggestion is based on the export, since upgrades started in game after it can't be seen.
- Upgrades: search, then one row of dropdowns (`selField()` in `41-upgrades.js`): Category, Show, Group by (`ui.itemsBy`: `worker` default, `cat`, `none`) and Sort with a direction button. Sort defaults to `prio` (`prioRank()`: earliest task start in the schedule, running first; unscheduled items such as equipment by their queue position); `game` is Game order (saved `default` is read as `prio`). The Town Hall/Builder Hall (`UPG_HIDE`) is left out, also from the group stats. Category filter and Group by → Category merge guardians into heroes and walls into traps (`UPG_CAT_MERGE`, `upgCat()`); rows keep their own category label. Each item is a card (`itemRow()`, a button that opens the item sheet): name and count, % done or max, levels, then category · behind · cost · time. Grouped by who does the work (`UPG_GROUPS`/`upgGroup()`): home village Builders (buildings, traps, walls, heroes), Laboratory, Pet House, Blacksmith (equipment), Helpers, Other; Builder Base builders, Star Laboratory, Other. Group headers (`grpHtml()`) show maxed count, jobs running and % done from Home → Progress (`progressDetail` at the current hall), and when open a line with work left, queue end and cost. Collapsed groups (`ui.itemsShut`) and all the filters are kept in `clashPlanner.view` (`items`).
- Plan: sub-tabs Queue, Timeline, Items used, Rules. Queue picks its lane from a dropdown (`ui.planLane`, kept in `clashPlanner.view` as `plan.lane`; the `ore` lane is labelled "Hero equipment" and shows the Ore plan under its queue). Queue shows a clean list by default (`queueView()`: number, icon, name, levels, "starts …/done …" from the schedule; tap opens the item sheet). Edit (`ui.qEdit`, not saved; left on page/sub-tab/lane change and by the back button) shows the guide note, Reset to suggested, Done, and rows with the name on its own line, then the target level and move buttons (disabled at the ends), plus Add to queue. Timeline (`scheduleHtml()`) has two chip sets, village (`ui.tlVil`: `h`, `b`, `all`) and workers (`ui.tlWork`: `all`, `build`, `research`, `other`; lanes via `TL_LANES`/`tlLanes()`, kept as `plan.tlv`/`plan.tlw`). Other = Pet House plus hero equipment from `CP.orePlan`, dated by months of ore income (`oreTasks()`, no timer). Then Find and a Show dropdown (Builders: heroes & guardians, buildings, traps; Research: troops, spells, sieges), short dates (`sday`/`sdt` in `20-format.js`). Rows lead with `catIcon(t.cat)` tinted by lane (`.lane-*` sets `--lane`), not a dot; `LANE_ICO` gives a lane its icon (Running headers). Rules lists when each queue finishes (tap to open that queue), then the settings in Workers, Speed, Discount and Missing data panels.
- Equipment (`48-equipment.js`, Tools → Equipment): best owned pair per hero, what to spend ore on ("Use as equipment queue" writes it to `prio.ore`), what to unlock or buy next and how, and the full ranking for any Town Hall or overall, with the sources. `tierPill(id)` also marks equipment rows in Upgrades and the Plan queue.
- Items used (`42-magic.js`, Plan → Items used): log of magic items used since the export (`v.magic`). The add form asks only for the item, time and target; speed and minutes are asked only for "Other boost". Potion values come from `MAGIC`, or the user's edits in Tools → Magic items → Potion effects (`APP.ov.magic`, folded away; `CP.boostOf`). It also shows helpers read from the export, and how much sooner each queue finishes (against a schedule without effects). Upgrades an item changed carry `t.fx` (item names), shown as pills on Running and the Timeline. Logging an item takes one off the Tools → Magic items inventory if it has any.
- Next 24 hours (Home → Overview, second panel, `dayAgendaHtml()` in `40-home.js`): this village's finishes (with `thenStart`), planned starts that don't follow a finish in the same lane, and custom reminders (overdue ones too), sorted and grouped Today / Tomorrow.
- Workers (Home → Overview, first panel, `workersHtml()` in `40-home.js`): a checklist with one row per lane the village has (`RUN_LANES` filtered by `freeNow`). Ticked when every slot is busy, with when the next one frees; a dashed box when a slot is free, with what to start (the first `ready` task). The header pill counts idle slots. Tapping a row opens Running.
- Changes (Home): Started since the previous export, then Finished across the whole export history (`changeLog(d)`: one `diff` per pair of exports in a row, parsed once and kept on the derived object), newest export first, 10 exports at a time (`ui.chgN`, Show older). Rows show only the copies that changed (`lvDelta`) and the finish time when known.
- Running (Home): grouped by lane (`RUN_LANES`), category icons from `CAT_ICON` via `catIcon()`, time bar from the database level time.
- Wording: builder jobs are "upgrading"; Laboratory, Pet House and Star Lab jobs are "researching" (`jobWord()`).
- Resources: where space is tight, show short numbers with a resource icon (`amt(n, res)`, `costStr(cost)`) instead of resource words. Icons are drawn for the app (not game art) and have accessible names.

## Data model

### Database (`data/db.json`)

`{ version, source, notes[], e: { [key]: entity } }`. Key = the export's `data` ID as a string; Builder Base duplicates of a home ID get a `:b` suffix (resolved in `parseExport`).

Entity: `{ id, n: name, v: 'h'|'b', c: category, L: [[level, cost, res, seconds, req]], cnt: {th: count}, cntm: {th: countAfterMerges}, sc: supercharge levels, unv: 1 if unverified, ... }`.

- `res`: `G` gold, `E` elixir, `D` dark elixir, `GE` gold or elixir (walls), `BG`/`BE` builder gold/elixir, `GM` gems, `O` ore. Equipment cost is `[shiny, glowy, starry]`.
- `req`: `t` Town Hall, `l` Laboratory, `h` Hero Hall, `p` Pet House, `s` Blacksmith, `b` Builder Hall, `sl` Star Lab.
- `null` cost or time means unknown. The scheduler then uses the "Unknown time" setting and marks the task as guessed.
- Walls and hero equipment have 0 upgrade time at every level.

### Core functions (`src/core/`)

- `parseExport(raw, db)` → state `{ tag, ts, th, bh, items, unknown, lockedEq, crafting, boosts, misc }`. The export lists every piece of hero equipment, owned or not; unowned pieces show as level 1, so L1 equipment goes to `lockedEq` and not `items`.
- `summarize(state, db, manual)` → `{ gates, rows }`: per-item levels, cap, behind, cost and time left. Adds rows for unbuilt buildings (`missing`) and locked equipment (`missing`, `locked`).
- Caps are computed in `capOf()`: buildings by `t`; troops, spells and sieges by `t` and the Lab level allowed at that Town Hall; heroes by Hero Hall; pets by Pet House; equipment by Blacksmith; Builder Base by BH and Star Lab.
- `progressDetail(state, db, manual, 'h'|'b', targetHall, unknownSecs)` powers Home → Progress. Progress is **upgrade time**: time spent on levels you have (plus the done part of running upgrades) ÷ time for every level from 1 to the target cap, across all copies the target hall allows. Unbuilt copies and locked troops, spells, heroes and pets count as nothing done. Walls and hero equipment have no upgrade time: they are not part of the TH/BH progress and show in their own section, measured by levels. Missing times use the village's "Unknown time" setting and are flagged as guessed.
- `schedule(state, db, prio, settings, sum)` → `{ tasks, laneEnd, builders }`. It simulates the lanes `builder`, `lab`, `pet`, `bb` and `bblab`, starting from the export time. Running timers occupy lanes, heroes and guardians take builders and home heroes are capped by `maxHeroes` (Builder Base heroes aren't), each hero upgrades one level at a time, and unbuilt copies are built from level 0. Unless `settings.nextHall` is false (village setting `nextHall: "off"`, Rules → Workers), the next Town Hall / Builder Hall level is added to the `builder`/`bb` lane as a task with `hall: true`: placed on the first free builder once the other builders can finish the rest (and the hero chains) in about its time, so it ends roughly with the last job at this hall; skipped when the hall is upgrading or has no next level in the database. `laneEnd` includes it; `capEnd` is the same per lane without it (when this hall is maxed). `defaultPriorities(sum, { eqOrder, order, th })` builds the starting queues: with `order` (data/priorities.json) and the Town Hall, `prioFor(order, th)` lists come first in each lane, then the app's own order (`DEFAULT_BUILD_ORDER` for buildings, most upgrade time left for heroes, most levels behind for lab and pets). `mergePrio()` in `src/ui/10-derive.js` merges the user's order with them.
- `magicEffects(state, log, {autoHelpers})` → `{ windows, finish, used, auto }` for `settings.effects`. `MAGIC` is the item catalogue: potions are speed-up windows on a lane (Builder 10×, Research and Pet 24× for 60 min; Clock Tower 10× for 30 min on both Builder Base lanes), books and hammers finish one upgrade, and Builder's Apprentice / Lab Assistant work 1 h a day at (level+1)× on their upgrade. Only uses at or after the export count. Helpers assigned in the export (`helper_recurrent` on a running entry; first help at export time + `helper_cooldown`) are added unless a logged helper of that kind replaces them. Upgrade keys: `r:id|level|timer` (running in the export), `p:id|toLevel` (not running). The scheduler runs work through the windows (`finishAt`, overlapping windows don't stack), finishes keyed upgrades at the use time, and returns `applied` (keys it matched) so the UI can flag logged items it couldn't place.
- `startNow(sch, now)` → `{ [lane]: { slots, busy, free, ready, next } }`. A slot is free when no running timer from the export holds it at `now`; `ready` is the planned tasks the schedule already started there (`start <= now`), up to the free count; `next` is the first one that can't start yet. `schedule()` returns `slots` (lane sizes) for this. `nextAfter(sch, t)` is the planned task that takes over the slot `t` frees: `schedule()` links them as it places tasks (`slot.last`, `onSlot()` sets `prev.then` when the new task starts within a minute of the previous end; `sch.linked`), so two copies finishing together each name their own follow-up. The Overview's Next 24 hours treats a task that is some task's `then` as a follow-up, not a separate start.
- `diff(a, b, db)` → `{ done, started, days }` between two exports (equipment unlocked in between starts from level 1). Each `done` entry has `at`: when the older export's timer for it ran out (the latest if several), or null if it was started and finished in between.
- `eqAdvice(state, sum, db, eq, th?)` → `{ ranked, owned, upgrade, unlock, loadout, items }` for `data/equipment.json`. Availability (hero unlocked at that TH, Blacksmith level allowed) comes from the database; the order comes from the data: `eqRankFor(eq, th)` uses `byTH[nearest TH at or below]`, else `overall`. `upgrade` follows `eq.upgrade` then the ranking; `unlock` follows `eq.unlock` then the ranking, each with a `step` (`buy`, `blacksmith`, `hero`, `level1`, `later-th`). `defaultPriorities(sum, { eqOrder })` uses `upgrade` for the Ore queue.
- Tools: `bookOptions`, `wallCalc`, `storageCap`, `orePlan`, `ics`/`icsEvents`, `dbGaps`, `villageWarnings`, `keyMap`.

### User overrides (stored in app state, never in db.json)

`APP.ov = { lv: {id: {level: {cost, res, secs, t, ...}}}, names: {id: {n, c, v}}, ents: {}, magic: {item: {x, mins}} }`, merged at runtime by `makeDB(base, ov)` (`magic`: edited potion effects, passed to `magicEffects` as `boosts`; `normalize()` adds it to older backups). Do not change this shape without a migration in `normalize()`: users have backups in this format.

### App state (localStorage key `clashPlanner.v1`, also the backup file format)

`{ v: 1, cur, prefs, reminders, villages: { id: { id, name, tag, snaps: [{ts, raw}], profile, settings, manual, prio, magic } }, ov }`. `raw` is the untouched export JSON. Villages are matched by `tag` on import; duplicate timestamps are skipped.

- `prefs`: `clipMode` (`offer` default, `auto`, `off`; the old `autoClip` is migrated in `normalize()`), `clipSkip` (`tag|ts` of the export the user said "Not now" to), `theme` (`system`|`light`|`dark`), `startMode` (village on open: `last` default keeps `cur`, `pick` opens `startVid`, `ask` opens the village sheet when there are 2+ villages; applied by `startVillage()` in `90-boot.js` once per session, not on refresh; deleting the `startVid` village resets it to `last`), `notify` (in-app notifications on), `ack` (`{reminderId: ts}` for dismissed upgrade reminders), `notified` (`{reminderId: ts}`, capped at 500).
- `magic` (per village): items used `[{id, item: MAGIC key, at (ms), target?: upgrade key, name?, lvl? (helper), x?, mins?, lane? (boosts)}]`. Entries from before the latest export stay in the log but aren't counted (Plan → Items used → Clear these).
- `settings` (per village): `nextHall` (`off` leaves the next Town Hall out of the plan), `builders` (0 = count from the export), `autoHelpers` (`off` stops counting helpers from the export), `maxHeroes`, `builderPct`/`labPct`/`petPct` (time %), `costPct` + `discountUntil`, `bbBuilders`, `unknownDays`, `wallPct`.
- `reminders`: custom reminders `[{id, vid | 'all', title, at (ms), repeat: 'none'|'daily'|'weekly', notes, done}]`. Marking a repeating reminder done moves `at` to the next future occurrence.
- Upgrade reminders are not stored: `allReminders()` in `src/ui/44-reminders.js` derives them for every village from each schedule (running upgrades, plus planned ones in the next 14 days). Their id is `vid|lane|name|toLevel|endMinute`, so a new export with different timers creates new ids.
- The Reminders list reads its sub-tab with `sub("reminders", REM_KINDS)` at filter time (never a copy in `ui`, which lagged one tap behind). `allReminders()` is cached for the length of one `render()` (`remCache`, cleared in `render()`), since badges, sub-tab counts and the list all ask for it.
- Free-slot reminders (kind `free`, "Start X") are derived too: one per `startNow` ready task, except where a finished timer's reminder already names that task as next. Id `vid|start|lane|name|toLevel|startMinute`.

Other storage keys: `clashPlanner.view` (open page and sub-tabs, plus the Reminders filters `rem: {v, w, wk, planned, done}`, the Upgrades filters `items: {cat, status, by, sort, dir, shut}` `plan: {lane, tlv, tlw}` and `cal: {lanes, days}`, localStorage), `clashPlanner.undo` (undo/redo stacks, sessionStorage) and `clashPlanner.opened` (sessionStorage flag so the village-on-open choice applies only when the app is opened).

## Hero equipment rankings (`data/equipment.json`)

Community opinion, not game data, researched on 28 Nov 2026. Each piece has `tier` (S–D, null if unranked), `get`/`how` (how it is obtained), `uses` (what it does, only where well known), `why` (which tier lists put it where) and `src` (ids into `sources`).

- Tiers are the majority of three tier lists (Skycoach Nov 2026, LDPlayer Jul 2026, Playhub Mar 2026); the newest wins when they split. `overall` is tier first, then Skycoach's order within a tier. `upgrade` merges the Playhub and LDPlayer ore priority lists. `pairs` come from the top tiers per hero plus one unverified snippet.
- No source ranks equipment by Town Hall or ranks what to buy first, so `byTH` and `unlock` are empty and the code falls back to `overall`. Fill them only from a real source.
- Not known: Trader gem prices per piece (`gems` is unused), tiers for Portal Pendant and Revenge Deck (too new), ids 90000062/90000063 (possibly the Legendary Blizzard Axe announced 17 Nov 2026).
- When equipment is added to `db.json`, add it to `overall` too: the test checks that the ranking covers every database piece exactly once.

## Upgrade order by Town Hall (`data/priorities.json`)

Community guides, not game data, researched on 29 Nov 2026. `builder`, `heroes`, `lab` and `pet` each map a Town Hall to an ordered list of names (names, not IDs, so the file stays readable; the test checks each one is in the database). A Town Hall without its own list uses the nearest one below (`prioFor`). `sources` and `src` say where each section comes from; `mapping` records how the guides' group words ("army buildings", "other defenses", "X or Y") became names. Shown in Plan → Queue (a line under each lane) and Settings → About.

- Buildings TH2–TH18: Playhub's order by Town Hall; TH17 and TH18 details from Base Drop; Longshot before Smasher from MuMu. Walls, the Town Hall and anything unlisted keep the app's order.
- Heroes TH7–TH18: GameBoost. Dragon Duke isn't ranked.
- Lab TH7–TH16: cocmap. No source for TH17–18, so they use TH16's list.
- Pets TH14–TH18: LDShop (each Town Hall's new pets first, then earlier picks; Mighty Yak and L.A.S.S.I left out as "skip").
- A user's saved queue order is kept (`mergePrio`); new defaults show in lanes they never reordered and on "Reset to suggested". Fill in a missing Town Hall only from a real source.

## Known data facts and corrections

The base data is clash-of-clans-data from 5 Nov 2026, before the 16 Nov 2026 Town Hall 19 ("Clash of Titans") update. `build_db.py` applies these, and they are listed in `notes`:

- Royal Champion levels 46–50 and Barbarian King / Archer Queen 96–100: 7 days (confirmed in game).
- Spell Factory level 10 at TH17: 18.5M Elixir, 10d 12h; unlocks Heroic Spell (ID 26000153).
- TH17 Inferno Artillery is a single level.
- Town Hall 19 added (27M Gold, 13 days). Most TH19 levels are still missing.
- Squad Barracks (1000106), Barch Squad (4000195), Giant Wizard Squad (4000196) added with unknown costs.
- Helper IDs: 93000002 = Alchemist, 93000003 = Prospector (the source labels them differently).
- The November update shortened many TH16–18 times (e.g. Druid 4→5 shows 8.5 days in game vs 12 in data). Prefer in-game timers the user reports over db.json.

Unknown IDs seen in exports: 90000062 and 90000063 (equipment, level 1, so not unlocked), 1000047 (Builder Base building, level 1).

Known limits: equipment unlocked but never upgraded is also L1, so it counts as not unlocked until upgraded once.

## Constraints

- Storage: everything lives in localStorage (~5 MB); each export is ~11 KB and all are kept (see "Storage full" above).
- Notifications only fire while the app is open (checked every minute and on load, via the service worker's `showNotification` when available). Reliable alerts with the app closed go through the calendar export (`.ics` with an alarm at the finish time). Real push would need a server or a service such as ntfy; not built.
- No backend, no external requests except Google Fonts. The official Clash of Clans API needs an IP-restricted developer key and lacks building and timer data, so the export stays the source of truth.
- Do not automate the game client or read game memory or traffic: it is against Supercell's terms. The clipboard import only reads text the user copied.
- Do not use Supercell's art or fonts: icons are drawn for the app and the display font is a free look-alike.
- Keep personal exports out of the repo. `tests/example-export.json` has its tag replaced; do the same for any new fixture.
- The page must also work as a claude.ai artifact (sandboxed iframe): no `alert`/`confirm`/`prompt`, downloads go through the `downloads` capability with a copy-text fallback, and clipboard reading is hidden when framed (`FRAMED`).
- Accessibility: every control has a label or `aria-label`; keyboard focus stays visible; icons that carry meaning have an accessible name.
- Copy is short, plain and written from the player's side; name things by their in-game names.

## Git

Default branch `main`, deployed directly by GitHub Pages (Settings → Pages → Deploy from branch `main`, root). There is no CI. Commit as `Rahil316 <Rahil316@users.noreply.github.com>`.
