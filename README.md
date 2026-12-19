# best-flight-game-20261219-1200

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/masoplek1011/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/masoplek1011/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Monsoon Freight — 1 floatplane, 3 island chains, 10 missions in 4 types, 7 systems: fuel transfer, engine heat, swell landings, cargo CG, radio nav, hull leaks, stall**

Fly the MF-1 Petrel, a single-engine floatplane running mail, serum and
survey film between 12 harbours in 3 island chains (Lagoon, Volcanic
Ridge, Storm Belt) at golden hour. Ten contracts: 4 mail runs, 3 medical
drops, 2 photo surveys and 1 storm rescue. Every system is real in the
code: full throttle cooks the engine, the engine drinks from the left
tank until you hand-pump the right one across, heavy cargo pulls the
centre of gravity aft, hard arrivals spring hull leaks, the wing stalls
below its weight-adjusted speed, water landings are graded 0–100 on
sink, speed, bank and swell crest, and a radio direction finder needle
points at the destination beacon. Pure canvas 2D, procedural terrain,
synthesised WebAudio, no assets and no network — it plays offline.

## Run it

```sh
node serve.ts
# then open the served game/ page in desktop Chrome (port 8080)
```

Hand in / check the dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

| Key | Action |
|---|---|
| W / S or ↑ / ↓ | pitch the nose |
| A / D or ← / → | bank and turn |
| Shift / Ctrl or R / F, mouse wheel | throttle |
| Mouse | look around; click = drop crate / take photo |
| Space | drop crate · take photo |
| T | transfer fuel between tanks |
| C | cockpit / chase camera |
| B | mission board |
| P | pause |
| M | mute |
| Enter | start the selected contract |

## Layout

- `game/` — the static game (12 files, one job each: flight model,
  island world, terrain render, cockpit panel, HUD tapes, missions,
  input, camera, loop, audio synth, shell, styles)
- `main.ts` — copies `game/` + `screenshots/` to the output directory
  and writes `dossier.json` with the vendored make.fun library
- `screenshots/` — four real renders (cover, touchdown, storm, board),
  staged deterministically with `?shot=<state>&seed=20261219`
- `shots.json` — the staging query for each screenshot

---

<sub>Entered on [make.fun](https://make.fun/?ref=joedsor&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
