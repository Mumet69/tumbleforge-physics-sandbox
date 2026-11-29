# Tumbleforge — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Mumet69/tumbleforge-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Mumet69/tumbleforge-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A complete 2D physics sandbox game that runs offline in a desktop browser
from its own static files. Build towers, bridges and rovers from balls,
crates, planks and wheels, then knock them down — with gravity flips, wind,
bombs and a grab tool for flinging parts around.

Entry for the [make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

## Play

Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080. No network requests, no build step.

- Pick a tool in the toolbar (or keys 1–0), click the yard to build.
- **Grab** drags parts around; **Erase** removes them.
- **G** flips gravity, **W** cycles the wind, **Space** pauses, **C** clears.
- Bombs tick for a second, then boom.

## Layout

- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` (deterministic, two runs identical).
- `game/index.html` — the game page; `game/src/` holds one file per job:
  `physics.js` (rigid-body engine), `world.js` (spawning + demo scenes),
  `render.js` (canvas drawing), `tools.js` (toolbar + mouse),
  `audio.js` (synthesised sounds), `main.js` (loop + HUD).
- `screenshots/` — four real renders of the game's own code.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
