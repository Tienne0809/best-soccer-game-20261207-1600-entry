# Two-Minute Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Tienne0809/best-soccer-game-20261207-1600-entry/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Tienne0809/best-soccer-game-20261207-1600-entry/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A complete two-minute soccer cup final that plays offline in a desktop browser from its own
static files. Redcliff Rovers vs Blueharbor City, 5-a-side, on a marked pitch with two goals,
a scoreboard and a clock — and a match that can end: the whistle blows at 0:00 and the result
stands.

## Play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) and
press Enter or click to kick off.

- **Move** — WASD or arrow keys
- **Pass** — Space (to the best teammate in the direction you face) or click the pitch (to the
  teammate nearest that spot)
- **Shoot** — F or X, hold briefly to charge power; a charged shot rises over the keeper
- **Sprint** — Shift, drains stamina; tired legs run slower and shoot weaker
- **Pause** — P · **Rematch** — R after full time

## What is in the game

- **Passing, pressing, shooting and stamina** that reward shaping a move rather than chasing
  the ball: teammates hold a formation that shifts with the ball, opponents press the carrier
  and cut passing lanes, the keeper dives at shots on target.
- **Feel and polish**: passes travel with a lead to the receiver's run, shots rise on an arc,
  and the crowd around the pitch erupts — wave, raised arms, confetti — when the ball crosses
  the line.
- **Look**: a striped pitch with penalty boxes, centre circle and corner arcs, readable red
  vs blue kits with numbers, a ball that reads at speed (trail, shadow, rising arc), and a
  scoreboard with the score, the clock and a match-progress bar.
- **Sound**: everything is synthesised in code (kick, whistle, crowd cheer) — the game ships
  zero audio files and makes zero network requests.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the kit's vendored library
- `game/index.html` — the page; `game/src/` — one file per job: `config`, `random`, `audio`,
  `input`, `physics`, `passing`, `shooting`, `stamina`, `ai`, `crowd`, `world`, `render`,
  `shots`, `main`
- `screenshots/` — real renders of the game's own code (`?shot=` scenes, seed 7)
- `vendor/makefun-game.ts` — the kit's copy, unchanged
- `shots.json` — the four screenshot scenes and their queries

Screenshots are staged by the game's own autopilot (`game/src/shots.js`): each scene plays the
real rules forward from a fresh world, so the frame is what a real match looks like and the
same seed always gives the same frame.

## License

MIT — see [LICENSE](LICENSE).
