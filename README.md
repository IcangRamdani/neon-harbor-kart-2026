# neon-harbor-kart-2026

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/IcangRamdani/neon-harbor-kart-2026/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/IcangRamdani/neon-harbor-kart-2026/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Neon Harbor Kart: 8 racers, 12 item rows, 3 laps** — a pseudo-3D kart
racer on a wet harbor circuit at night. Start 8th on the grid and fight
through seven named rivals over three laps: drift for mini-turbo, tuck
into a slipstream, and let the item boxes hand you a comeback — rockets
that spin a rival exactly once, slicks, an aegis shield, turbo and the
comet star. Live standings, a minimap with all 8 karts, lap/best times
and a speedometer keep the race readable at a glance.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

WASD/arrows drive (or hold the mouse to steer), SHIFT drifts, SPACE or
click fires the item, 1/2/3 pick Cruise/Regatta/Tempest, P pauses,
R restarts, M mutes. No build step, no network: plain canvas + WebAudio.

## Structure

- `game/src/config.js` — constants, racer roster, item table
- `game/src/track.js` — harbor circuit segments, item rows, minimap
- `game/src/racers.js` — physics, AI, drift, slipstream, items
- `game/src/render.js` — pseudo-3D road, scenery, karts
- `game/src/hud.js` — standings, minimap, speedometer, screens
- `game/src/input.js`, `game/src/sound.js`, `game/src/main.js`

Screenshots are real renders of the game at 1280×800 (`?shot=cover|grid|items|finish`
stages the same race state for the camera).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
