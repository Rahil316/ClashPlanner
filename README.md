# Clash Planner

A Clash of Clans upgrade planner that runs entirely in your browser. Paste your in-game village export and it decodes your levels, shows how far you are from max, plans your builders, Laboratory, Pet House and Ore, and reminds you when things finish.

**Open it:** https://rahil316.github.io/ClashPlanner/

No account, no server, no tracking. Your data stays on your device.

## Features

- **Import by paste.** Copy your village data in the game and tap **Paste**. The app reads the player tag inside the export, so each export lands in the right village; a new tag creates a new village. When you open the app it also checks the clipboard and offers to import a newer export.
- **Several villages.** Keep your own and friends' villages side by side, each with its full export history. Switch from the avatar at the top left.
- **Home.**
  - *Overview:* finish dates and what to start next.
  - *Running:* everything upgrading or researching, grouped by Builders, Laboratory, Pet House, Builder Base and Star Lab, with an icon for each job, a time bar, and a warning when a builder or the lab is free.
  - *Progress:* how far you are toward any Town Hall or Builder Hall. Tap a category for each item's levels.
  - *Changes:* what finished and started since your last export.
- **Progress by upgrade time.** Progress is the upgrade time you've done out of the total needed to max for the hall you pick. Unbuilt buildings and locked troops, spells, heroes and pets count as nothing done. Walls and hero equipment take no upgrade time, so they're shown on their own, by levels.
- **Upgrades.** Every building, trap, wall, hero, pet, troop, spell, siege machine, equipment piece and helper, with levels, max, % done, levels behind, and cost and time left. Sort and filter by category, status, cost, time or % done. Hero equipment you haven't unlocked (level 1 in the export) is marked "not unlocked".
- **Plan.** Ordered queues for builders (heroes and buildings), Laboratory, Pet House, Builder Base, Star Lab and Ore. The scheduler gives a start and finish date for every upgrade. Rules cover the number of builders, how many heroes may upgrade at once (to keep a war team ready), and time and cost discounts such as the Gold Pass.
- **Calendar.** A month view and a 60-day agenda of finish times, plus export to your phone's calendar (`.ics`).
- **Reminders.** Every village's reminders in one list, sorted into due now, today, tomorrow, this week and later.
  - Upgrade reminders are made for you from each village's running and planned upgrades ("Builder free, next: …").
  - Add your own (Gold Pass ends, raid weekend) with daily or weekly repeats.
  - Add any or all to your phone's calendar, and get notifications while the app is open.
- **Tools.** Where to use a Book (Building, Fighting, Spells, Heroes, Everything), a wall calculator (storage refills and Wall Rings), a progress report between any two exports, crafted defense modules, helpers, and a magic item list.
- **Database.** Data health (unknown IDs, gaps, warnings), a map from export IDs to in-game names, and an editor to correct costs, times and Town Hall requirements. Your corrections are stored separately and survive app updates.
- **Undo.** Every change shows an **Undo** button for a few seconds. The menu keeps Undo and Redo for the session, and Ctrl/Cmd+Z works too.
- **Backup.** Save or copy one backup file with everything, and restore it on any device.
- **Installable.** Works offline and installs as an app, with light and dark themes.

## Install on your phone

1. Open https://rahil316.github.io/ClashPlanner/ in Chrome on Android.
2. Tap ⋮ → **Install app** (or **Add to Home screen**).

On iPhone, open it in Safari and use Share → **Add to Home Screen**.

The app updates itself the next time you open it while online. If it looks out of date, close it and open it again.

## Getting your village export

In Clash of Clans: **Settings → More Settings → copy village data**. Then open the app. It offers to import the export from your clipboard, or you can tap **Paste**, or paste it into **Data → Import**.

Under **Data → Settings** you can make the clipboard import automatic, or turn it off.

## Your data

Everything is kept in your browser's storage on this device. Nothing is uploaded. Clearing browser data or uninstalling the app deletes it, so save a backup regularly: open the menu (village avatar) and tap **Save backup file**.

The browser gives the app about 5 MB, and each export takes about 11 KB. If storage ever fills up, the app warns you and offers to thin out old exports. It keeps everything from the last 60 days and one export a week before that.

## Accuracy

Upgrade costs and times come from the open-source [clash-of-clans-data](https://github.com/chiefpansancolt/clash-of-clans-data) project (5 Nov 2026), with fixes for the 16 Nov 2026 Town Hall 19 update. The fixes are listed in the app under **Database**.

That update shortened many Town Hall 16–18 times, and most Town Hall 19 levels aren't in the data yet. So time left can read a little long, and a TH19 target is only a rough guide. **Database → Data health** lists every known gap; correct entries in the app when your in-game timers differ.

## Development

The app is a single static page with no dependencies. Building it needs Python 3; the tests need Node.

```
index.html          built app (served by GitHub Pages) — do not edit by hand
manifest.json       web app manifest (name, icons, colours)
sw.js               service worker (offline cache, updates)
icon-*.png          app icons
src/core.js         game logic: database, export parsing, caps, progress, scheduler, tools (no DOM)
src/ui.js           interface: rendering, events, storage, undo, import/export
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

`build_db.py` also applies the November 2026 corrections; review them before regenerating after a game update. See [CLAUDE.md](CLAUDE.md) for the data model and conventions.

## Credits

Upgrade data: [clash-of-clans-data](https://github.com/chiefpansancolt/clash-of-clans-data) by chiefpansancolt. Some corrections come from Supercell's release notes and community references, noted in the app. Fonts: Lilita One and Nunito (Google Fonts).

This is a fan-made tool. It is not affiliated with, endorsed, sponsored or approved by Supercell. Clash of Clans is a trademark of Supercell.
