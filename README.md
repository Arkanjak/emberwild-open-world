# Make the best open world game

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Arkanjak/emberwild-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Arkanjak/emberwild-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# AURELIA VALE — Open World Courier

A complete offline 2D open-world game in a single canvas. Explore a 4200×3000
valley — Port Aurelia, Clocktower Square, Pinewood Camp, Mirror Lake,
Frostpeak Shrine, Sunfield Farm, Ember Dunes Oasis and Lighthouse Point —
on foot or by car, delivering eight courier parcels between the landmarks.

## Play

Open `game/index.html` in any browser. No network, no assets: every building,
tree, road, boat and bird is drawn in code.

- **WASD / arrows** — walk (or throttle & steer while driving)
- **Shift** — sprint · **E** — drive / park a nearby car
- **Click** — set a waypoint · **Wheel** — zoom
- **N** — drift time forward · **M** — mute

A full day passes every four minutes, with rain and mist rolling in, traffic
on the roads, townsfolk on the streets, boats on the lake and lamps that glow
at night. Roads are fast, fields are slow, and the lake is for boats. Follow
the golden beacon and the minimap route to finish all eight deliveries.

Screenshot poses: `game/index.html?shot=start|play|map|end`.

## Build the entry output

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Copies `game/` and `screenshots/` into the output directory and writes a
deterministic `dossier.json` via `vendor/makefun-game.ts`.
