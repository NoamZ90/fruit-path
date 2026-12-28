# FRUIT PATH

A fruit puzzle: place the fruits in alphabetical order along one path.

Play: https://noamz90.github.io/fruit-path/

A static site with no build step. Player accounts live on Supabase (`js/online.js`).

Before publishing any change, run `python3 tools/stamp.py`. It stamps every file in `sw.js`, so players download only what changed.
