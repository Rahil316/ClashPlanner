# Hand-kept data

Most upgrade data comes from the game's own files, through ClashKing (see `data/source.json`). These tables hold what ClashKing doesn't have, plus our corrections. Open them in any spreadsheet app (Numbers, Excel, Google Sheets) or a text editor. Save as CSV, then run:

```sh
python3 tools/build_db.py   # rebuilds data/db.json and lists what changed in data/db-changes.txt
python3 tools/build.py      # rebuilds the app
node tests/test_core.js     # checks everything
```

The build stops and lists every problem if something doesn't make sense: a name it can't find, a time it can't read, a column it doesn't know. Nothing is written until it is all fixed. The tests fail if you edit a table here and forget to rebuild.

## Writing values

- **Amounts:** `0`, `2500`, `500K`, `18.5M`. Use `?` when unknown.
- **Times:** `0`, `45m`, `8h`, `4d 12h`, `10.5d`. Use `?` when unknown.
- **Resources:** Gold, Elixir, Dark Elixir, Gold or Elixir, Builder Gold, Builder Elixir, Builder Gold or Builder Elixir, Gems, Ore, Season Challenge Points.
- **Village:** `home` (or empty) or `builder`.
- **Names:** exactly as in the app, for example `Archer Queen` or `B.O.B's Hut`.
- A row that starts with `#` is a comment. Empty rows are skipped.
- A value that contains a comma needs quotes around it (spreadsheet apps do this for you).

## The tables

| File             | What it holds                                                                                                                                                                                                                                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixes.csv`      | Corrections to a level: cost, resource, time, or what it needs (town hall, lab, hero hall, pet house, blacksmith, builder hall, star lab). Leave a cell empty to keep the game data's value. Put `-` in a requirement to remove it. A level that doesn't exist yet is added. Always say why in `note`; notes show in the app under About. |
| `counts.csv`     | How many of a building you can have at a Town Hall (or Builder Hall) level, where the game data is wrong.                                                                                                                                                                                                                                 |
| `crafted.csv`    | Crafted defenses (the Crafting Station): each module's levels, cost and sparky stones.                                                                                                                                                                                                                                                    |
| `capacity.csv`   | Storage capacity per level: Gold, Elixir and Dark Elixir Storage, and the Town Hall's own storage.                                                                                                                                                                                                                                        |
| `wall-rings.csv` | Wall rings needed per wall level.                                                                                                                                                                                                                                                                                                         |

When the game data catches up with one of your fixes, the build says "the fix can go". Delete that row then.

## Your in-game timers win

If the game shows a different time or cost than the app, the game is right. Add a row to `fixes.csv` with what the game shows and where you saw it. For a quick fix on your own device only, use Database → Edit in the app instead.

## After a game update

```sh
python3 tools/build_db.py --update   # pins ClashKing's newest data and rebuilds
```

Then read `data/db-changes.txt` before committing. A big unexpected change, such as every level of something moving by one or costs dropping to zero, means something went wrong. Don't commit it.
