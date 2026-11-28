# Clash Planner

A Clash of Clans upgrade planner that runs entirely in your browser. Paste your in-game village export and it decodes your levels, compares them with your Town Hall's max levels, plans your builders, Laboratory, Pet House and Ore, and puts every finish time on a calendar.

**Open it:** https://rahil316.github.io/ClashPlanner/

No account, no server, no tracking. Your data stays on your device.

## Features

- **Import by paste.** Copy your village data in the game and tap **Paste export**. The app reads the player tag inside the export, so each export lands in the right village. A new tag creates a new village.
- **Several villages.** Keep your own and friends' villages side by side, each with its full export history.
- **Upgrades.** Every building, trap, wall, hero, pet, troop, spell, siege machine, equipment piece and helper, with current levels, the max for your Town Hall, levels behind, and cost and time left. Sort and filter by category, status, cost, time or % done.
- **Plan.** Ordered queues for builders (heroes and buildings), Laboratory, Pet House, Builder Base, Star Lab and Ore. The scheduler simulates every queue and gives a start and finish date for each upgrade. Rules include the number of builders, how many heroes may upgrade at once (to keep a war team), and time and cost discounts such as Gold Pass.
- **Calendar.** Month view of finish times by lane, plus export to your phone's calendar (`.ics`).
- **Reminders.** Every village's reminders in one list, grouped into due now, today, tomorrow, this week and later. Upgrade reminders are created automatically from each village's running and planned upgrades ("builder free, next: …"); add your own too (Gold Pass ends, raid weekend), with daily or weekly repeats. Filter by village, add any or all to your phone's calendar, and get notifications while the app is open.
- **Tools.** Where to use a Book (Building, Fighting, Spells, Heroes, Everything), wall calculator (storage refills and Wall Rings), progress report between any two exports, crafted defense modules, helpers, and a magic item inventory.
- **Database.** Data health (missing keys, gaps, warnings), a key map from export IDs to entities, and an editor to correct costs, times and Town Hall requirements. Your corrections are stored separately and never overwritten by updates.
- **Backup.** Save or copy one backup file with everything, and restore it on any device.
- **Installable.** Works offline and installs as an app.

## Install on your phone

1. Open https://rahil316.github.io/ClashPlanner/ in Chrome on Android.
2. Tap ⋮ → **Install app** (or **Add to Home screen**).

On iPhone, open it in Safari and use Share → **Add to Home Screen**.

## Getting your village export

In Clash of Clans: **Settings → More Settings → copy village data**. Then in the app tap **Paste export**, or paste it into **Data → Import a village export**.

When you open the app (installed or as a file), it checks the clipboard. If it finds an export newer than the one stored for that village, or a new village, it offers to import it. Under **Data → Settings** you can make it import automatically or turn the check off.

Tap the village avatar at the top left to switch villages, add one, back up, or change the theme. Each page has tabs along the top.

## Your data

Everything is kept in your browser's storage on this device. Nothing is uploaded. Use **Data → Save backup file** regularly. Clearing browser data or uninstalling the app deletes it.

## Accuracy

Upgrade costs and times come from the open-source [clash-of-clans-data](https://github.com/chiefpansancolt/clash-of-clans-data) project (5 Nov 2026), with fixes for the 16 Nov 2026 Town Hall 19 update that are listed in the app under **Database → Edit entries → What was corrected already**. Many Town Hall 16–18 times were shortened in that update, and most Town Hall 19 levels are not in the data yet. **Database → Data health** lists every known gap; fix entries in the app when your in-game timers differ.

## Development

The app is a single static page with no dependencies or build tools beyond Python 3 and Node (for tests).

```
index.html          built app (served by GitHub Pages) — do not edit by hand
manifest.json       web app manifest (name, icons, colours)
sw.js               service worker (offline cache, updates)
icon-*.png          app icons
src/core.js         game logic: database, export parsing, caps, scheduler, tools (no DOM)
src/ui.js           interface: rendering, events, storage, import/export
src/style.css       styles (light and dark themes)
src/index.tpl.html  page template the build fills in
data/db.json        upgrade database (generated, then corrected)
tools/build.py      builds index.html from src/ and data/
tools/build_db.py   regenerates data/db.json from a clash-of-clans-data checkout
tests/              core logic smoke test and an anonymised example export
```

Build and test:

```sh
node tests/test_core.js          # core logic smoke test
python3 tools/build.py --bump    # rebuild index.html and bump the service worker version
```

Commit `index.html` and `sw.js` together; installed apps pick up the new version the next time they open.

To regenerate the database from upstream data:

```sh
git clone --depth 1 https://github.com/chiefpansancolt/clash-of-clans-data /tmp/ccd
python3 tools/build_db.py /tmp/ccd/data data/db.json
```

`build_db.py` also applies the November 2026 corrections; review them before regenerating after a game update.

## Credits

Upgrade data: [clash-of-clans-data](https://github.com/chiefpansancolt/clash-of-clans-data) by chiefpansancolt. Some corrections from Supercell's release notes and community references noted in the app.

This is a fan-made tool. It is not affiliated with, endorsed, sponsored or approved by Supercell. Clash of Clans is a trademark of Supercell.

Made a mistake? Every change shows an **Undo** button for a few seconds, and the menu (village avatar) keeps Undo and Redo for the rest of the session.
