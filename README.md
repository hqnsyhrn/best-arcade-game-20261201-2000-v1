# COURT CLASH — Streetball Arcade 3D

![Bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)
![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/hqnsyhrn/best-arcade-game-20261201-2000-v1/rank.svg)
![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/hqnsyhrn/best-arcade-game-20261201-2000-v1/reward.svg)

Entry for [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000#feed) — a complete, original 3D streetball arcade game that runs offline in a desktop browser from static files.

## The game

Sun's out, court is hot. You are **RICO #23**, a streetballer on a walled neighbourhood court at midday. Dribble past the defenders, beat the 24-second shot clock, and drop buckets. Three lives. Every quarter the defence gets faster and tighter.

- **Move:** WASD / arrow keys (or click the court to shoot)
- **Shoot:** SPACE — 2 pts inside the arc, 3 pts beyond it; contested shots miss more
- **Risk pays:** consecutive makes build a combo (bonus points), a HOT BALL pickup doubles your next shot, an ENERGY pickup is +50
- **Lose a life:** get stripped by a defender glued to you, get your shot blocked, or let the shot clock hit zero
- **Quarters:** 75 seconds each; more defenders and faster close-outs as quarters pass
- **Restart:** R — instant, no waiting

## What you see

- A real 3D street court: painted asphalt, two hoops with nets, chain-link fences, bleachers with a colourful crowd that jumps when you score, a live scoreboard, brick buildings and a clock tower around the park, benches, trees, light poles, drifting clouds — bright daylight, real sun shadows
- Human 3D players (not circles): RICO in red, defenders BRUNO, MACK and VIC in blue/teal/purple, with run, dribble, guard and jump-shot poses and floating nameplates showing name, distance and contest level
- A full HUD on one screen: big score on top, lives (basketballs) in the corner, quarter + shot clock, combo, best score, objective banner, and a game-over screen with the final score

## Tech

- Three.js (vendored minified build under `game/vendor/`) — procedural humans, arena, crowd and props; no copied game assets
- WebAudio procedural sound effects (bounce, swish, buzzer, whistle, crowd) — no audio files
- `game/` is plain static files; `game/index.html` opens in desktop Chrome with no network
- `main.ts` (Node 22, stdlib only) copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`

## Play locally

```sh
node serve.ts   # serves game/ on http://localhost:8080
```

Or open `game/index.html` from any static server. Screenshots are real renders of the game's own code (see `tools/shots.mjs`).

## License

MIT — see LICENSE.
