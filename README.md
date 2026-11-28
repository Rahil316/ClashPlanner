# Clash Planner

A Clash of Clans upgrade planner that runs entirely in your browser. Paste your in-game village export, and it decodes your levels, compares them with Town Hall max levels, plans your builders, Laboratory, Pet House and Ore, and shows everything on a calendar.

**Open it:** https://rahil316.github.io/ClashPlanner/

## Install on your phone

1. Open the link above in Chrome on Android.
2. Tap ⋮ → **Install app** (or **Add to Home screen**).
3. It gets its own icon, opens full screen and works offline.

On iPhone, open it in Safari and use Share → **Add to Home Screen**.

## Your data

Everything stays on your device (browser storage). Nothing is sent anywhere. Use **Data → Save backup file** regularly, and **Restore** to move to another device or browser.

## Getting your village export

In Clash of Clans: Settings → More Settings → copy village data. Then in the app tap **Paste export** (or paste into Data → Import). The app reads the player tag inside the export and files it under the right village automatically.

## Updating the app

Replace `index.html` (and bump `VERSION` in `sw.js`). The installed app picks up the new version the next time it opens.

## Credits

Upgrade data is based on the open-source [clash-of-clans-data](https://github.com/chiefpansancolt/clash-of-clans-data) project, with corrections for the November 2026 update. This is a fan-made tool, not affiliated with or endorsed by Supercell.
