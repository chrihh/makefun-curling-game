# Hammer & House — Aurora Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/chrihh/makefun-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/chrihh/makefun-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete, original curling game that plays offline in a desktop browser
from static files — no network, no assets, no build step. You skip the
Aurora stones against the Ember AI over 2, 4 or 6 ends: draw into the
house, guard your shot stone, or call the takeout, then sweep hard to
carry the stone and hold its line. The hammer throws last; only the
closest stone's team scores.

![Cover screenshot](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in desktop Chrome, or serve it:

```sh
node serve.ts        # then open http://127.0.0.1:8137/
```

- **Aim** — move the mouse; the skip's broom is your target and the dotted
  line previews the curl. `←`/`→` fine-aim, `Q`/`E` set out-turn/in-turn.
- **Weight** — hold mouse or `SPACE` to charge the weight meter, release
  to deliver. `↑`/`↓` trim the weight before charging.
- **Shot calls** — `1` Draw, `2` Guard, `3` Takeout set a starting weight.
- **Sweep** — hold mouse, `SPACE` or `S` while your stone slides: the
  sweepers polish the ice, the stone runs farther and curls less.
- **Match** — six stones a side per end, alternating throws, hammer last.
  A stone stopping short of the hog line without touching another is
  removed; stones leaving the sheet are out. Score and you give up the
  hammer; a blank end keeps it.
- **Keys** — `P` pause, `M` sound, `H` help, `R` restart match.

Three difficulties (Rookie, Club, Champion) change how precisely the
Ember skip executes: it reads the house and simulates candidate draws,
guards and takeouts with the same physics before choosing its shot.

## How it is built

Plain ES modules under `game/src/`, one job each:

- `config.js` — rink geometry, teams, tuning constants
- `physics.js` — friction, rotational curl, sweeping, collisions, scoring
- `ai.js` — the Ember skip: candidate-shot simulation and evaluation
- `render.js` — arena, pebbled ice, house, stones, sweepers, HUD, panels
- `audio.js` — synthesised granite clacks, swishes and fanfares (WebAudio)
- `shots.js` — deterministic screenshot scenes (`?shot=cover|aim|start|end`)
- `main.js` — match flow, turns, hammer, input
- `random.js` — seeded RNG so scenes and ice render identically

`main.ts` at the repository root hands the entry in: it copies `game/`
and `screenshots/` to the output directory and writes `dossier.json`
with `buildDossier` from `vendor/makefun-game.ts` (the kit's copy,
unchanged).

## License

MIT — see [LICENSE](LICENSE).
