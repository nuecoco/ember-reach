[![make.fun · space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/nuecoco/ember-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/nuecoco/ember-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Ember Reach

Ember Reach is an original deep-space survey game. You pilot a survey ship across a seeded star map with eight sites to visit, 100 fuel and 18 mission days to spend, and one far beacon — the Ember Gate — that only opens once you have found the Ancient Relay on Silent Choir.

Every hop is a decision: a burn costs fuel by distance and a day of the mission, so a long detour to a rich planet can leave you short for the next one. Scanning a planet pays credits and writes to the discovery log — and some finds change the trip itself. Ice on Tidepool refuels you by 30, a derelict freighter on Hollow Moon halves your thrust burn, and the relay unlocks the gate. Survey the Ember Gate to complete the mission; run dry and you are stranded, and day 18 recalls the ship home.

## How to play

- **Click a planet** to burn for it (the hop's fuel cost is quoted up front).
- **WASD / arrow keys** to fly free — thrust drifts, so plan your stop.
- **Space** (or the SCAN button) to scan a planet in range.
- **Enter** to launch, **R** to start a new survey.

## Running it

Open `game/index.html` in desktop Chrome — keyboard and mouse, fully offline, no network requests, no sound. The map is seeded (seed 1), so the same chart, planets and discoveries appear every run; `?shot=start|play|scan|end` loads deterministic scenes used for the screenshots.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` via the vendored `makefun-game.ts` library, so the entry is produced deterministically from this repo.

## License

MIT — see [LICENSE](LICENSE).
