# Harbour Kestrel — Ring-Runner Flight

![make.fun competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/hklkalok/harbour-kestrel-flight/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/hklkalok/harbour-kestrel-flight/reward.svg)

Entered in the [best flight game bounty on make.fun](https://make.fun/c/best-flight-game-20261219-1200).

A small prop plane, one island, three sorties. Take off from the strip,
thread the harbour rings, mind your fuel and damage, and land her home.

## Sorties

1. **Ring Run** — ten rings around the island, then land.
2. **Harbour Delivery** — low gates over the town with the mail.
3. **Sunset Patrol** — high checkpoints as the light goes.

## Controls

- **Shift / Ctrl** — throttle up / down
- **Arrows or WASD** — fly (pull back, Down / S, to climb, like a stick)
- **Space** — brake · **C** — cockpit view · **P** — pause
- **R** — restart the sortie · **M** — mute · mouse drag steers too

Speed bleeds in climbs and hard turns, the stall warning is real, and a
rough arrival bends the airframe. The HUD carries a compass tape, speed
and altitude tapes, an attitude ball, and throttle / fuel / damage gauges.

## Run it

Serve `game/` with any static server, or `node serve.ts` here and open
http://localhost:8080. No build step, no network requests, no libraries:
the terrain, town, rings and aircraft are all drawn by the game's own code.

`node main.ts` hands the entry in: it copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.
