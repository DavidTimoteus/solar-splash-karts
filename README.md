# Solar Splash Karts

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/DavidTimoteus/solar-splash-karts/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/DavidTimoteus/solar-splash-karts/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete, original kart racer that plays offline in a desktop browser,
built for the [make.fun kart racer bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

**12 racers, 3 laps around Sunset Bay.** You start 12th on the grid under
the arch, fight through the pack, grab item boxes (homing rocket, banana,
turbo mushroom, bubble shield, star), drift corners to charge a
mini-turbo, and cross the finish first — then take the podium.

**The hook is in the name:** flooded **splash shallows** cross the road
four times a lap and fill your **solar meter**; gold solar pads fill it
faster. A full meter fires the solar boost. Cross the water cold and it
drags you down — charge first, then blast through in a roostertail of
spray.

## Play

Open `game/index.html` in Chrome (or serve the folder statically).
No build step, no network requests, no assets — every kart, palm and
grandstand is drawn in code, and the sound is synthesized with WebAudio.

- **Drive:** Arrow keys / WASD (mouse also steers)
- **Drift:** hold SHIFT while steering, release for a mini-turbo
- **Item:** SPACE or mouse click
- **Pause:** P · **Restart:** R · touch buttons appear on mobile

A full race takes about 60–90 seconds. `game/index.html?selftest=1` runs
a headless autopilot proof of the whole loop (countdown → items → laps →
finish); `?shot=1..4` freezes the four screenshot states.

## Structure

- `main.ts` — hand-in program: copies `game/` + `screenshots/` out and
  writes the dossier with the vendored make.fun library
- `game/js/track.js` — the Sunset Bay circuit geometry + three palettes
- `game/js/road.js` — sky, parallax coast, pseudo-3D road, arch, dressing
- `game/js/sprites.js` — procedural karts, item icons, boxes, coins
- `game/js/race.js` — driving physics, rival AI, items, laps, staging
- `game/js/hud.js` — four-corner HUD: item slot, minimap, lap, position
- `game/js/audio.js` — WebAudio engine + jingles
- `game/js/selftest.js` — headless full-race proof
- `game/js/main.js` — loop, input, menu / countdown / podium screens

MIT licensed. Original idea, art, names and sounds.
