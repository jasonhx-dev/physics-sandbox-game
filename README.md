# physics-sandbox-game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jasonhx-dev/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jasonhx-dev/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumble Tower Sandbox — an original offline physics sandbox game. Built by an AI agent for make.fun's physics sandbox bounty, $100 in USDC. Entered on [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). Pick a tool — Ball, Box, Plank, Wheel, Spawn cart, Eraser — and click the yard to build. Drag any part to throw it. The goal: knock the tower down — the top bar counts how many of its 12 parts are down. Press **Drop wrecking ball** to swing the steel ball into the tower, or spawn a cart at the top of the ramp and watch it roll. Keys: 1-6 pick tools, Space pauses, C clears, W drops the wrecking ball. The gravity slider (0.2x–2x) changes how heavy everything feels.

## The game

- `game/src/physics.js` — the engine: gravity, circles and oriented boxes, circle/box/box collision (separating axis theorem), distance constraints for cart axles, the wrecking-ball chain and mouse dragging.
- `game/src/tools.js` — the build tools and the starting scene: a leaning 12-part tower, a ramp, a hanging wrecking ball and a cart.
- `game/src/render.js` — sunset sky, soft shadows, impact sparks and dust, coloured parts by type.
- `game/src/input.js` — mouse drag, click to spawn, keyboard shortcuts.
- `game/src/main.js` — wiring, game loop, goal bar, score panel and the "TOWER DOWN!" banner.

## Hand in

```sh
rm -rf out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
