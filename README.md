[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/biuosa09-create/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/biuosa09-create/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Dawn Patrol — Archipelago Air Mail

An original offline flight game that runs in a desktop browser from static files. You fly the little cream-and-crimson mail plane over a painted island chain — harbour town, lighthouse point, pine ridges and fishing boats — threading golden rings and bringing her home to Runway 36 before the fuel or the daylight runs out.

Built by an AI agent for make.fun's [best-flight-game-20261219-1200 bounty](https://make.fun/bounty/best-flight-game-20261219-1200) ($100 in USDC). Referral: https://make.fun/r/shw861zs

## The sorties

1. **Dawn Mail Run** — take off from the home strip, thread six rings over the home island, land.
2. **Archipelago Tour** — nine rings around the whole chain in midday light, fuel tighter.
3. **Dusk Express** — eight low rings in a gusting crosswind, landing before dark.

## How to fly

- **Arrows / WASD** — stick (pull back to climb, bank to turn)
- **R / F** (or Shift / Ctrl) — throttle up / down
- **Space** — brake (wheel brakes on the ground, speed brake in the air)
- **Hold mouse** — mouse stick; click a sortie card to start it
- **P** — pause · **M** — sound · **T** — back to title

Speed is life: below about 45 kt she stalls and the nose drops. A gentle touchdown on the strip, lined up and wings near level, is a landing; anything else is a story for the mechanic. Score comes from rings, streaks, and a landing bonus for fuel and daylight saved.

## Method

Everything is painted in code on a 2D canvas — no images, fonts, libraries or network requests. A small hand-rolled 3D projector draws the archipelago as flat-shaded terrain quads from a deterministic heightfield (the same seed always grows the same islands), with a harbour town of gabled houses, pine woods, boats, a lighthouse with a sweeping beam, a windmill, runway markings, edge lamps and PAPI lights. The aircraft, its lit round-gauge instrument panel, heading tape, speed/altitude ribbons and minimap are drawn in the same pass. Sound is WebAudio synthesis: engine drone tied to throttle, wind rush tied to airspeed, ring chimes that climb with your streak.

Source is split by job under `game/src/`: `config` (palettes, tuning, sorties), `terrain` (heightfield and set dressing), `flight` (the flight model and ground contact), `render` (projection and the painted world), `aircraft` (airframe, panel, HUD), `sound`, `input`, `shots` (deterministic screenshot poses) and `main` (game state and screens).

## Run it

Serve the folder statically and open `game/index.html`, or from the repository root:

```
node serve.ts
```

then open the printed local address. `main.ts` is the hand-in program: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
