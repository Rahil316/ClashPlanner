# Changelog

What changed in each version of Clash Planner, newest first. The version is shown in **Settings → About** and at the bottom of the ☰ menu.

## 0.2.5 — 6 Dec 2026

**Villages**

- Each village in the **Villages** sheet now says whether it needs a look: how many reminders are due and how many workers are free, or "All workers busy". Marking the reminders done clears it.

**Plan → Magic items → Recommended use**

- **Potions** wait for a moment when every worker they speed up is busy and **no upgrade finishes during the boost**, so you never have to start something while it runs. Moments with heroes, guardians or key defenses upgrading come first. If now isn't the best time, it says why.
- **Books** count the time left on an upgrade from now, not from when you copied the export, and no longer suggest an upgrade that has already finished.
- Books only look at upgrades running now or starting in the next 30 days, so you aren't told to hold one for months.
- **Book of Heroes, Fighting and Everything** go to the kind of upgrade that finishes last (for example heroes before pets when heroes finish later), even if another saves a little more.
- A running upgrade is suggested only when it saves at least half as much as the best upgrade still to start.
- **Book and Hammer of Fighting** also work on siege machines and guardians, and **Book of Building** on crafted defenses.

**Fixed**

- A Crafting Station upgrade now counts as a busy builder, so the plan no longer says a builder is free while it runs.

## 0.2.4 — 30 Nov 2026

**Upgrade data from the game itself**

- Costs and times now come from the game's own data files (through ClashKing) instead of a wiki copy. They include the 16 Nov Town Hall 19 update: every TH19 level, the November time cuts (Druid 4→5 is 8d 12h, as in game), the new squads, Spiky Tower, Firecracker Tower, Guardian Shrine and B.O.T.O's Shack. Plans finish sooner as a result.
- Fixed: **Electro Fangs** and **Monolith Arrow** were mixed up, so equipment advice could say you owned the wrong one.
- Fixed: Builder Base walls from level 7 show their Builder Gold or Builder Elixir cost properly.
- Spells now unlock at the Town Hall their Spell Factory level needs (the Heroic Spell at TH17).

**When something goes wrong**

- New **Error log** in Settings → About: if the app runs into an error, it is noted there on your device (never sent anywhere), with a button to copy the details into a problem report.
- If the app can't start, you now get a message with Reload and Copy details instead of a page stuck on "Loading…". Your villages stay saved.
- **Database → Data health** also lists entries that don't make sense, for example a level edited to a time that isn't a time. Its note no longer says Town Hall 19 is missing.

## 0.2.3 — 30 Nov 2026

**Home**

- **Overview** is lighter: a one-line export note with Paste, then Workers, Next 24 hours and Start next.
- **Workers** rows show the potions and helpers working on them (helpers only while their upgrade is running), and a **+** button to log one used on that worker.
- The finish dates moved to **Progress** ("When it's done"), with the next Town Hall, Builder Base and Star Lab added.

**Plan → Magic items** (was Items used)

- Three parts: **Inventory** (count what you own; moved from Tools), **In effect** (potions and helpers counted in the plan, and how much sooner each queue finishes) and **Recommended use** (where each potion, book or hammer you own saves the most time, and whether now is a good moment). The Tools pages "Magic items" and "Where to use a book" moved here.
- Books and hammers are no longer logged as used: they finish an upgrade outright, and your next export shows it.
- Fixed: logging an item in a village you had just added failed until the app was reopened.

**Calendar**

- The worker checkboxes and the export button moved behind a **filter button** that opens a sheet from the bottom, so the calendar gets the room. The sheet also sets how far ahead the agenda goes (14, 30, 60 or 90 days). Your choices are remembered.
- Month: days show small category icons (crown for heroes, shield for defenses…) in each worker's colour instead of dots.
- Agenda: day headings say **Today** and **Tomorrow**, then dates.

**Everywhere**

- Times say **today**, **tomorrow** or **yesterday** instead of the date when they fall on those days ("done today, 11:28 PM").

## 0.2.2 — 30 Nov 2026

**Fix**

- When two upgrades finish at almost the same time (like two Inferno Towers a minute apart), each now says its own "then start …". Before, both could name the same next upgrade, such as one hero twice. The "then start" suggestions are the same upgrades, in the same order, as Start next.

## 0.2.1 — 29 Nov 2026

**Plan → Queue**

- The queue is a clean list now: each upgrade with its levels and when the plan starts and finishes it. Tap one to see its details.
- Tap **Edit** to change target levels, move or remove upgrades, add one or reset to the suggested order; **Done** (or the back button) leaves edit mode.

## 0.2.0 — 29 Nov 2026

**Fixes and polish**

- Plan → Timeline: Builder Base no longer shows an empty "Other" button.
- Home → Overview: "Max TH17" is when everything at this Town Hall is done, without the next Town Hall upgrade. Long dates in the boxes wrap instead of being cut off.
- The "IDs the database doesn't know" note shows only on Overview, not on every Home tab.
- Start next: the same upgrade on two copies shows once with "×2".
- Builder Base progress says "builder and Star Lab time" (no Pet House there).
- Upgrades: the Sort option is just "Priority", so it fits.
- Items used: dropped a confusing line shown when nothing was logged.
- Database: "finished since the export" notes no longer have a Fix button (nothing to fix).
- Button rows (like the clipboard choices in Settings) wrap onto a second line instead of running off the screen.

## 0.1.10 — 29 Nov 2026

**Plan**

- The next Town Hall is now planned as the last builder job, started so it finishes about when your last builder upgrade at this Town Hall does (Builder Hall too, when there is a next level). You can turn it off in Rules → Workers.
- Timeline has two sets of buttons instead of the lane dropdown: Home village / Builder Base / All, and All / Builders / Research / Other. Other is the Pet House and hero equipment (dated by your monthly ore income).
- "Ore" is now called Hero equipment. Its ore plan is under Queue → Hero equipment.

**Home**

- New **Next 24 hours** panel on Overview: upgrades finishing (and what to start after), planned starts and your own reminders, grouped Today and Tomorrow. It replaces the short reminders panel.

**Look**

- Timeline, Start next, Running and agenda rows show a category icon instead of a coloured dot.

## 0.1.9 — 29 Nov 2026

**Back button**

- The phone's back button now steps back through the pages and tabs you opened, and closes an open sheet, village list or menu first, instead of leaving the app.
- With nothing left to go back to, it goes to Home. In the installed app, back on Home asks you to press back again to exit.

**Upgrades**

- Sorted by upgrade priority by default: running upgrades first, then in the order your Plan queues start them. Game order is still in the Sort list.
- Town Hall and Builder Hall are no longer listed: they set the caps rather than being something to max.
- Heroes and guardians share one category, and so do traps and walls.

## 0.1.8 — 29 Nov 2026

**Home → Changes**

- _Finished_ now covers your whole export history, not just the last two exports: one heading per export, newest first, 10 at a time with **Show older**.
- Shows when each upgrade finished, when the older export had its timer running ("in between" when it was started and finished between exports).
- Buildings with several copies show only the copy that changed ("L8 → L9" instead of "L8, L9, L10 → 2×L9, L10").

**Upgrades**

- Search, then one row of dropdowns: Category, Show, Group by and Sort (with a ↑/↓ button). The long row of category buttons is gone.
- Each item is a card: name and count, % done or "max", levels with "→ max N", then category, levels behind, cost and time. No more table cut off on phones.
- Group by builder and lab, by category, or not at all. Cleaner group headers with maxed count, jobs running, % done, work left, queue end and cost.
- Filters, sort and closed groups are remembered.

**Plan**

- Shorter tabs: Queue, Timeline, Items used, Rules.
- The queue to show is picked from a dropdown, with when each queue finishes, and is remembered.
- Queue rows give the name its own line; move buttons that can't do anything are greyed out.
- Timeline: Find and Show side by side, shorter dates.
- Rules: a list of when each queue finishes (tap to open it), and settings split into Workers, Speed, Discount and Missing data. Form fields line up.
- "Items in effect" is now called **Items used** everywhere, to match its tab.

**About**

- **Settings → About → What's new** opens this changelog.

## 0.1.7 — 29 Nov 2026

**Reminders**

- Tabs are now **All**, **Home village**, **Builder Base** and **Mine**. The old _Upgrades_ tab was just All without your own reminders.
- Village, time window and a new **Workers** filter (Builders or Labs) sit in one row of dropdowns.

## 0.1.6 — 29 Nov 2026

**Village switcher**

- Tap your village name at the top (now with a ▾) to open the village list under the header: switch, edit, **Paste** a new export or **Add village**.
- A ☰ button opens the menu, which now holds only pages, Undo/Redo and About.
- "Always ask" for the village on open shows the village list.

**Reminders**

- Fixed: tabs needed a second tap before the list changed.
- Fixed: the time window reset every time the app was reopened. All filters are now remembered.
- Each tab shows how many reminders are due.
- **Mark all done** on _Due now_, and an **Undo** after marking one done.
- Free-builder reminders say **Started** instead of Done.
- Clearer empty lists, with a way to widen the time window or add a reminder.

## 0.1.5 — 29 Nov 2026

The first numbered version (shown as "beta").

- **Workers** checklist at the top of Home → Overview: one row per builder, lab, Pet House and Builder Base worker, ticked when busy, with what to start when one is free.
- **Suggested upgrade order by Town Hall** from community guides (buildings, heroes, lab and pets), with sources in Settings → About. Your own queue order is kept; **Reset to suggested** applies it.
- Running Longshot, Smasher and Logger upgrades (Town Hall 18 guardians) now count as busy builders.
- Logging a potion asks only for the item and time; potion speeds can be changed in Tools → Magic items.
- Calendar and Reminders moved to icons in the header on phones; the bottom bar has Home, Upgrades, Plan and Tools.
- New **Settings → About**: version, how your data stays on the device, data sources and the Supercell fan content notice.
- Toasts fit their text and can be dismissed with × or Escape.
- New home screen icon on Android.

## Before version numbers — 28 Nov 2026

The first day of the app.

- Installable web app: paste your village export and see your levels, what's left to max, and costs and times.
- Several villages side by side, each with its full export history; the clipboard is checked for a newer export when you open the app.
- **Progress** measured in upgrade time toward any Town Hall or Builder Hall, with walls and hero equipment shown on their own. Hero equipment at level 1 counts as not unlocked.
- **Running** grouped by builders and labs, with icons and time bars.
- **Upgrades** grouped by who does the work: Builders, Laboratory, Pet House, Blacksmith and Helpers.
- **Plan**: ordered queues, a scheduler with a start and finish date for every upgrade, the heroes-at-once rule for war, and Gold Pass and discount settings.
- **Start next** suggestions wherever a builder or lab is free.
- **Items in effect** (now Items used): potions, books, hammers and helpers move your dates.
- **Calendar** with month and agenda views and phone calendar export.
- **Reminders** for every village in one list, with your own reminders, calendar export and in-app notifications.
- **Tools**: hero equipment advice from community tier lists, Book advice, wall calculator, progress report between exports.
- **Database** health, ID map and corrections that survive updates.
- Undo and redo for every change, kept scroll positions, short amounts with resource icons.
- Backup and restore, and a warning with a fix when browser storage fills up.
