# FRUIT PATH

A fruit puzzle: place the fruits in alphabetical order along one path.

Play: https://noamz90.github.io/fruit-path/

A static site with no build step. Player accounts live on Supabase (`js/online.js`).

Before publishing any change, run `python3 tools/stamp.py`. It stamps every file in `sw.js`, so players download only what changed.

## Levels

`node tools/new_levels.js 151 175` makes new levels and prints the lines for `js/levels.js`. From level 101 on every level has Linked Fruits: pairs that must stand on tiles sharing an edge. `Engine.linkCount` sets how many pairs a level gets. `tools/stamp.py` runs `tools/check_levels.js` first and stops if any level is broken or lacks its pairs. After adding levels, raise `game_rules.levels` in the database.
