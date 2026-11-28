# CLAUDE.md

Guidance for Claude working in this repository.

## What this is

Clash Planner: a single-page, backend-free Clash of Clans upgrade planner, served by GitHub Pages at https://rahil316.github.io/ClashPlanner/ and installable as a PWA. Users paste the in-game village export (JSON); the app decodes it against an upgrade database, shows progress against Town Hall caps, schedules upgrade queues, and keeps all state in the browser (localStorage) with file/text backup and restore.

The owner plays a Town Hall 17 village and tracks a friend's village in the same app. They are active in clan wars, so plans must respect a "max heroes upgrading at once" rule (default 2 of 6, keeping 4 for attacks).

## Layout

- `index.html` — **generated**. Never edit by hand; run `python3 tools/build.py`.
- `src/core.js` — pure logic, no DOM; works in Node and the browser (exports `module.exports` or `window.CP`).
- `src/ui.js` — all rendering and events. HTML is built from strings; every value inserted must go through `esc()`. Event handling is delegated via `data-act`, `data-change`, `data-input`, `data-tab`, `data-setting` attributes (an element with both `data-tab` and `data-act` is handled as `data-act`).
  Layout: header with the village avatar (opens the side drawer: switch village, add village, go to, backup, theme), page tabs (bottom bar on phones, side rail at ≥900px; Database and Data only in the drawer on phones), and sub-tabs at the top of each page via `subtabs(page, items)`, remembered in `ui.sub[page]`. The open page and sub-tab survive refreshes and reopening: URL hash `#tab/sub` plus localStorage key `clashPlanner.view`.
  Undo: every `save()` that changes data (not display prefs like theme, or the current village) keeps the previous state; the next toast gets an Undo button, the drawer lists Undo/Redo, Ctrl/Cmd+Z works. Up to 25 steps, kept in sessionStorage (`clashPlanner.undo`) so they survive a refresh but not closing the app. Give a new action a label in `ACT_LABEL`. Destructive actions still ask first.
  Wording: builder jobs are "upgrading"; Laboratory, Pet House and Star Lab jobs are "researching" (`jobWord()`).
- `src/style.css` — tokens in `:root`, dark theme under `prefers-color-scheme` and `[data-theme="dark"]`. Mobile first: bottom tab bar, side rail at ≥900px.
- `src/index.tpl.html` — template with `/*CSS*/ /*DB*/ /*SEED*/ /*CORE*/ /*UI*/` placeholders.
- `data/db.json` — upgrade database (see below).
- `tools/build.py` — assembles `index.html`; `--bump` updates `VERSION` in `sw.js`.
- `tools/build_db.py` — regenerates `data/db.json` from a clash-of-clans-data checkout and applies hand corrections.
- `tests/test_core.js` + `tests/example-export.json` — smoke test with an anonymised export.

## Commands

```sh
node tests/test_core.js          # must pass before committing
python3 tools/build.py --bump    # rebuild index.html and bump the service worker cache
```

Always commit `index.html` and `sw.js` together with source changes, otherwise installed apps keep the old version.

## Data model

### Database (`data/db.json`)

`{ version, source, notes[], e: { [key]: entity } }`. Key = the export's `data` ID as a string; Builder Base duplicates of a home ID get a `:b` suffix (resolved in `parseExport`).

Entity: `{ id, n: name, v: 'h'|'b', c: category, L: [[level, cost, res, seconds, req]], cnt: {th: count}, cntm: {th: countAfterMerges}, sc: supercharge levels, unv: 1 if unverified, ... }`.

- `res`: `G` gold, `E` elixir, `D` dark elixir, `GE` gold or elixir (walls), `BG`/`BE` builder gold/elixir, `GM` gems, `O` ore. Equipment cost is `[shiny, glowy, starry]`.
- `req`: `t` Town Hall, `l` Laboratory, `h` Hero Hall, `p` Pet House, `s` Blacksmith, `b` Builder Hall, `sl` Star Lab.
- `null` cost or time means unknown. The scheduler then uses the "Unknown time" setting and marks the task as guessed.
- `progressDetail(state, db, manual, 'h'|'b', targetHall, unknownSecs)` powers Home → Progress. Progress is **upgrade time**: time spent on levels you have (plus the done part of running upgrades) ÷ time for every level from 1 to the target cap, across all copies. Unbuilt copies and locked troops, spells, heroes and pets count as nothing done. Walls and hero equipment have no upgrade time: they are not part of the TH/BH progress and show in their own section, measured by levels. Missing times use the village's "Unknown time" setting and are flagged as guessed.
- Caps are computed in `capOf()`: buildings by `t`; troops, spells and sieges by `t` and the Lab level allowed at that Town Hall; heroes by Hero Hall; pets by Pet House; Builder Base by BH and Star Lab.

### User overrides (stored in app state, never in db.json)

`APP.ov = { lv: {id: {level: {cost, res, secs, t, ...}}}, names: {id: {n, c, v}}, ents: {} }`, merged at runtime by `makeDB(base, ov)`. Do not change this shape without a migration in `normalize()`: users have backups in this format.

### App state (localStorage key `clashPlanner.v1`, also the backup file format)

`{ v: 1, cur, prefs, reminders, villages: { id: { id, name, tag, snaps: [{ts, raw}], profile, settings, manual, prio } }, ov }`. `raw` is the untouched export JSON. Villages are matched by `tag` on import; duplicate timestamps are skipped.

- `prefs`: `clipMode` (`offer` default: on open/focus, a newer export on the clipboard shows an Import banner; `auto` imports it; `off`), `clipSkip` (`tag|ts` of the export the user said "Not now" to), `theme` (`system`|`light`|`dark`), `notify` (in-app notifications on), `ack` (`{reminderId: ts}` for dismissed upgrade reminders), `notified` (`{reminderId: ts}`, capped at 500).
- `reminders`: custom reminders `[{id, vid | 'all', title, at (ms), repeat: 'none'|'daily'|'weekly', notes, done}]`. Marking a repeating reminder done moves `at` to the next future occurrence.
- Upgrade reminders are not stored: `allReminders()` in `ui.js` derives them for every village from each schedule (running upgrades, plus planned ones in the next 14 days). Their id is `vid|lane|name|toLevel|endMinute`, so a new export with different timers creates new ids.

## Known data facts and corrections

The base data is clash-of-clans-data from 5 Nov 2026, before the 16 Nov 2026 Town Hall 19 ("Clash of Titans") update. `build_db.py` applies these, and they are listed in `notes`:

- Royal Champion levels 46–50 and Barbarian King / Archer Queen 96–100: 7 days (confirmed in game).
- Spell Factory level 10 at TH17: 18.5M Elixir, 10d 12h; unlocks Heroic Spell (ID 26000153).
- TH17 Inferno Artillery is a single level.
- Town Hall 19 added (27M Gold, 13 days). Most TH19 levels are still missing.
- Squad Barracks (1000106), Barch Squad (4000195), Giant Wizard Squad (4000196) added with unknown costs.
- Helper IDs: 93000002 = Alchemist, 93000003 = Prospector (the source labels them differently).
- The November update shortened many TH16–18 times (e.g. Druid 4→5 shows 8.5 days in game vs 12 in data). Prefer in-game timers the user reports over db.json.

- The export lists every piece of hero equipment, owned or not; unowned pieces show as level 1. `parseExport` treats L1 equipment as not unlocked (`state.lockedEq`): it is left out of costs, plans and progress, and shows as "not unlocked" in Upgrades (All).

Unknown IDs seen in exports: 90000062 and 90000063 (equipment, level 1), 1000047 (Builder Base building, level 1).

## Constraints

- Storage: everything lives in localStorage (~5 MB); each export is ~11 KB and all are kept. When a save fails, `storageBar()` shows a warning with Save backup and "Thin old exports" (keeps the last 60 days plus one export per week, and always the first and latest).
- Notifications only fire while the app is open (checked every minute and on load, via the service worker's `showNotification` when available). Reliable alerts with the app closed go through the calendar export (`.ics` with an alarm at the finish time). Real push would need a server or a service such as ntfy; not built.
- No backend, no external requests except Google Fonts. The official Clash of Clans API needs an IP-restricted developer key and lacks building and timer data, so the export stays the source of truth.
- Do not automate the game client or read game memory or traffic: it is against Supercell's terms. The clipboard import only reads text the user copied.
- Keep personal exports out of the repo. `tests/example-export.json` has its tag replaced; do the same for any new fixture.
- The page must also work as a claude.ai artifact (sandboxed iframe): no `alert`/`confirm`/`prompt`, downloads go through the `downloads` capability with a copy-text fallback, and clipboard reading is hidden when framed (`FRAMED`).
- Accessibility: every control has a label or `aria-label`; keyboard focus stays visible.
- Copy is short, plain and written from the player's side; name things by their in-game names. Where space is tight, show amounts as short numbers with a resource icon (`amt(n, res)` / `costStr(cost)` in `ui.js`; icons have accessible names) instead of resource words.

## Git

Default branch `main`, deployed directly by GitHub Pages (Settings → Pages → Deploy from branch `main`, root). There is no CI.
