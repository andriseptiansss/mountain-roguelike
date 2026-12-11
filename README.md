# mountain-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/andriseptiansss/mountain-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/andriseptiansss/mountain-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

When the Mountain Calls — an original ASCII roguelike in the desktop browser. A seeded mountain pass of nine connected regions, one `@` adventurer on keyboard turns, one quest per seed (recover the relic, break the curse, or drive out the beast), a true clue carved in stone, gear that gates danger (rope spans the chasm, a lantern lights the dark pass, crampons hold the ice), and a pass that changes on the way back — avalanche seals the old trail, a goat track opens, and the wolves stir. Death ends the run, and the run reports its outcome.

## Run it

Serve `game/` with any static server and open `index.html`, for example:

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` straight from disk. No network, no build step.

Play with arrows / WASD (or HJKL, diagonals with YUBN), `.` or Space to wait, `E` to eat rations, `P` to pause. Bump a foe to fight it. `?seed=N` fixes the mountain; `?shot=start|play|return|end&seed=N` stages a screenshot scene.

## Layout

- `game/src/world.js` — the mountain: generation, rules, quest, gear, the changed pass
- `game/src/ai.js` — the autopilot that plays the real rules (stages the screenshots)
- `game/src/render.js` — the ASCII canvas renderer, HUD and screens
- `game/src/input.js` — keyboard turns
- `game/src/shots.js` — the screenshot scenes
- `game/src/main.js` — boot and the one loop
- `main.ts` — the make.fun entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

Art: original ASCII — no external assets.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5n4j6ga1&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
