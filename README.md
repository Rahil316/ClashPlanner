# Clash Planner

A Clash of Clans upgrade planner that runs entirely in your browser. Paste your in-game village export and it decodes your levels, shows how far you are from max, plans your builders, Laboratory, Pet House and Ore, and reminds you when things finish.

**Open it:** https://rahil316.github.io/ClashPlanner/

No account, no server, no tracking. Your data stays on your device.

What's new in each version: [CHANGELOG.md](CHANGELOG.md).

## Features

- **Import by paste.** Copy your village data in the game, tap your village name at the top and tap **Paste**. The app reads the player tag inside the export, so each export lands in the right village; a new tag creates a new village. When you open the app it also checks the clipboard and offers to import a newer export.
- **Several villages.** Keep your own and friends' villages side by side, each with its full export history. Tap the village name at the top to switch, add or edit one.
- **Home.**
  - _Overview:_ when your last export was, a Workers checklist (which builders and labs are busy or free, the potions and helpers working on each, and a + to log one), the next 24 hours, and what to start next.
  - _Running:_ everything upgrading or researching, grouped by Builders, Laboratory, Pet House, Builder Base and Star Lab, with an icon for each job, a time bar, and what to start next whenever a builder or lab is free (taken from your Plan order).
  - _Progress:_ when it's done (this Town Hall maxed, the next Town Hall, Laboratory, Pet House, Builder Base, Star Lab), then how far you are toward any Town Hall or Builder Hall. Tap a category for each item's levels.
  - _Changes:_ what started since your last export, and everything that finished across your whole export history, export by export, with finish times where the export showed the timer.
- **Progress by upgrade time.** Progress is the upgrade time you've done out of the total needed to max for the hall you pick. Unbuilt buildings and locked troops, spells, heroes and pets count as nothing done. Walls and hero equipment take no upgrade time, so they're shown on their own, by levels.
- **Upgrades.** Every building, trap, wall, hero, pet, troop, spell, siege machine, equipment piece and helper as a card with levels, max, % done, levels behind, and cost and time left, sorted by upgrade priority (your Plan order) by default. Grouped by who does the work (Builders, Laboratory, Pet House, Blacksmith, Helpers), each with its % done, time left, when its queue finishes and cost left; or group by category (heroes with guardians, traps with walls), or not at all. Search, and filter and sort from dropdowns (category, status, priority, game order, name, levels behind, cost, time or % done); your choices are remembered. The Town Hall and Builder Hall aren't listed: they set the caps. Hero equipment you haven't unlocked (level 1 in the export) is marked "not unlocked".
- **Plan.**
  - _Queue:_ ordered queues for builders (heroes and buildings), Laboratory, Pet House, Builder Base, Star Lab and Hero equipment, picked from a dropdown. A clean list shows when each upgrade starts and finishes; tap **Edit** to reorder, set target levels, add or remove. The suggested order follows community upgrade guides for your Town Hall.
  - _Timeline:_ a start and finish date for every upgrade, filtered by village (Home, Builder Base, All) and worker (Builders, Research, Other). The next Town Hall is planned as the last builder job, so it finishes about when everything else at your Town Hall does.
  - _Magic items:_ count what you own (potions, books, hammers, Wall Rings; the export doesn't include them), see the potions and helpers the plan counts and how much sooner each queue finishes, and get advice on where each item saves the most time and whether now is a good moment. Builder's Apprentice and Lab Assistant assigned in game are read from the export. Books and hammers aren't logged: they finish an upgrade, and the next export shows it.
  - _Rules:_ when each queue finishes, the number of builders, how many heroes may upgrade at once (to keep a war team ready), the next Town Hall, and time and cost discounts such as the Gold Pass.
- **Calendar.** A month view (with an icon for each finish) and an agenda of finish times (14 to 90 days), each saying what to start in the freed slot, and a _Free now_ list of what you can start today. Dates near now read today, tomorrow or yesterday. Filters, agenda length and export to your phone's calendar (`.ics`) sit behind the filter button.
- **Reminders.** Every village's reminders in one list, sorted into due now, today, tomorrow, this week and later. Tabs for Home village, Builder Base and your own reminders, and dropdowns for village, time window and workers (builders or labs). **Mark all done** clears everything due at once.
  - Upgrade reminders are made for you from each village's running and planned upgrades ("Builder free, next: …"), plus a "Start …" reminder for any builder or lab that's free right now.
  - Add your own (Gold Pass ends, raid weekend) with daily or weekly repeats.
  - Add any or all to your phone's calendar, and get notifications while the app is open.
- **Tools.** Hero equipment advice: the best pair you own for each hero, what to spend ore on, what to unlock or buy next, and a ranking for any Town Hall, from recent community tier lists (sources listed in the app). A wall calculator (storage refills and Wall Rings), a progress report between any two exports, crafted defense modules and helpers.
- **Database.** Data health (unknown IDs, gaps, warnings), a map from export IDs to in-game names, and an editor to correct costs, times and Town Hall requirements. Your corrections are stored separately and survive app updates.
- **Undo.** Every change shows an **Undo** button for a few seconds. The menu keeps Undo and Redo for the session, and Ctrl/Cmd+Z works too.
- **Backup.** Save or copy one backup file with everything, and restore it on any device (**Settings → Backup**).
- **Installable.** Works offline and installs as an app, with light and dark themes. The phone's back button steps back through the pages you opened and closes sheets first; in the installed app, back on Home asks for a second press before closing.

## Install on your phone

1. Open https://rahil316.github.io/ClashPlanner/ in Chrome on Android.
2. Tap ⋮ → **Install app** (or **Add to Home screen**).

On iPhone, open it in Safari and use Share → **Add to Home Screen**.

The app updates itself the next time you open it while online. If it looks out of date, close it and open it again.

## Getting your village export

In Clash of Clans: **Settings → More Settings → copy village data**. Then open the app. It offers to import the export from your clipboard, or you can tap your village name at the top and tap **Paste** (next to **Add village**), or paste it into **Data → Import**.

Under **Settings** (in the ☰ menu) you can make the clipboard import automatic or turn it off, and choose which village opens: the last one you viewed, a default village, or ask every time.

## Your data

Everything is kept in your browser's storage on this device. Nothing is uploaded. Clearing browser data or uninstalling the app deletes it, so save a backup regularly: open the ☰ menu → **Settings → Backup** → **Save backup file**.

The browser gives the app about 5 MB, and each export takes about 11 KB. If storage ever fills up, the app warns you and offers to thin out old exports. It keeps everything from the last 60 days and one export a week before that.

## Accuracy

Upgrade costs and times come from the game's own data files, through [ClashKing](https://github.com/ClashKingInc/ClashKingAssets) (24 Nov 2026), so they include the 16 Nov 2026 Town Hall 19 update. Crafted defenses, storage capacities and wall rings aren't in that data and are kept by hand. Town Hall 19 storage capacities are still missing.

If your in-game timer differs, the game is right: correct the level in **Database**. **Database → Data health** lists every known gap and any entry that doesn't make sense.

If the app runs into an error, it is noted in **Settings → About → Error log** on your device only. Copy it from there into a problem report.

## Development

The app is a single static page with no dependencies. Building it needs Python 3; the tests need Node.

```
index.html          built app (served by GitHub Pages) — do not edit by hand
manifest.json       web app manifest (name, icons, colours)
sw.js               service worker (offline cache, updates)
icon-*.png          app icons
src/core/           game logic, one file per concern: database, export parsing, caps, progress, scheduler, tools (no DOM)
src/ui/             interface, one file per concern (joined into one script by the build)
src/style.css       styles (light and dark themes)
src/index.tpl.html  page template the build fills in
data/db.json        upgrade database (generated by tools/build_db.py — do not edit by hand)
data/manual/        hand-kept data as spreadsheets (CSV): fixes, crafted defenses, capacities, wall rings
data/source.json    the pinned ClashKing data version and file hashes
data/equipment.json hero equipment rankings and how to get each piece (hand-curated, sourced)
data/priorities.json suggested upgrade order by Town Hall (hand-curated, sourced)
tools/build.py      builds index.html from src/ and data/
tools/build_db.py   builds data/db.json from ClashKing's game data plus data/manual/
src/errors.js       error log (runs first, keeps errors on the device)
tests/              smoke test, data checks, error log and converter tests, anonymised example export
```

Build and test:

```sh
node tests/test_core.js          # smoke test, data checks and error log tests
python3 tests/test_build_db.py   # database converter tests
node tests/test_browser.js       # the built app in headless Chrome (skipped without Chrome)
python3 tools/build.py --bump        # rebuild and bump the patch version (0.1.4 -> 0.1.5)
python3 tools/build.py --bump:0.2.0  # rebuild with an exact version
```

Commit `index.html` and `sw.js` together; installed apps pick up the new version the next time they open. Add what changed to [CHANGELOG.md](CHANGELOG.md) under the new version. Docs-only changes don't get a version.

The upgrade database:

```sh
python3 tools/build_db.py            # rebuild after editing data/manual/*.csv
python3 tools/build_db.py --update   # after a game update: pin ClashKing's newest data and rebuild
```

Each run that changes the data writes what changed to `data/db-changes.txt`; read it before committing. Bad or tampered input stops the build with a list of problems. How to edit the hand-kept tables: [data/manual/README.md](data/manual/README.md). See [CLAUDE.md](CLAUDE.md) for the data model and conventions.

## Credits

Upgrade data: [ClashKing](https://github.com/ClashKingInc/ClashKingAssets) static data (GPL-3.0), generated from the game's files. Earlier versions used [clash-of-clans-data](https://github.com/chiefpansancolt/clash-of-clans-data) by chiefpansancolt. Hand corrections are noted in the app. Fonts: Lilita One and Nunito (Google Fonts).

This is a fan-made tool. It is not affiliated with, endorsed, sponsored or approved by Supercell. Clash of Clans is a trademark of Supercell.
