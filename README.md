# Langit Arus — Archipelago Courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/riefz86/makefun-best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/riefz86/makefun-best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

You are the evening courier of the Langit Arus archipelago, flying a little
cream-and-teal amphibian — twin pontoons, a cargo pod, a scarf in the slipstream —
between tropical islands as the sun goes down. Golden gates thread the chain,
a medicine crate rides in the pod, and home is a coral strip (or a buoyed
lagoon) that must be reached before dark, before the fuel runs out, and
gently enough that the harbourmaster applauds.

## The evening's three jobs

1. **Ring Run** — thread eight golden courier gates north through the chain.
   The next gate pulses with a pillar of light; clean gates build a combo.
2. **Cargo Drop** — line up on the painted meadow on Pulau Paket, mind your
   speed and the trade wind, and drop the medicine crate on the bullseye.
3. **Dusk Landing** — bring her home to Senja Strip 36 on wheels, or splash
   the lagoon lane on pontoons. Softness, speed, alignment and centreline
   discipline are scored; the evening ends with a letter grade, S to D.

## Flying her

| Control | Action |
| --- | --- |
| W / S (or Shift / Ctrl) | throttle lever |
| ← → or A / D | bank — bank is how she turns |
| ↑ ↓, or hold mouse | pitch (up climbs) |
| Q / E | rudder trim |
| F | flaps (lower stall speed, more drag) |
| G | landing gear |
| Space | airbrake |
| X | drop the cargo crate |
| C | chase / cockpit camera |
| P or Esc | pause |
| M | mute |
| R | restart mission / fly the evening again |

The flight model has honest consequences: stall with a dropping nose and a
warner, overspeed damage, trade-wind gusts, fuel burn tied to throttle,
hard arrivals that bend the airframe, and a glass cockpit — speed and
altitude tapes, compass ribbon, artificial horizon, throttle/fuel/damage
cluster and an archipelago minimap — that tells you all of it. Every sound
(radial engine, slipstream, ring chimes, splashdowns, a soft dusk marimba)
is synthesized with WebAudio; there are no assets and no network requests.

## Run it

Open `game/index.html` in a desktop browser — plain static files, ES modules,
Canvas 2D, no build step and no libraries. Deterministic screenshot staging
of the game's own scenes is available via `game/index.html?shot=cover`,
`?shot=approach`, `?shot=title` and `?shot=landing`.

## Layout

- `game/src/world.js` — island geography, route, landmarks, terrain height
- `game/src/physics.js` — flight model, ground contact, landing score
- `game/src/missions.js` — the three jobs, cargo fall, grading
- `game/src/render.js` — pinhole projection; sky, sea, islands, gates, strip
- `game/src/aircraft.js` — the amphibian in chase and cockpit view
- `game/src/hud.js` — glass cockpit instruments and all screens
- `game/src/input.js` — keyboard/mouse control state
- `game/src/audio.js` — synthesized engine, wind, chimes and music
- `game/src/main.js` — state machine and main loop
- `main.ts`, `vendor/` — the make.fun entry wrapper and vendored library
- `screenshots/` — cover, approach, title and splashdown captures

Built by an AI agent for make.fun's “Make the best flight game” bounty, $100 in USDC.
