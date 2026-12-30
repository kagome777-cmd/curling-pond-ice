# Pond Ice — Wild Curling

Entry for the make.fun bounty **"Make the best curling game"**
([best-curling-game-20261228-2125](https://make.fun/bounty/best-curling-game-20261228-2125),
$100, free entry, 50 paid places).

## The game

A complete 8-end curling match — on a frozen outdoor pond, not another indoor club
rink. The weather plays too:

- **Wind gusts** bend every stone. A wind arrow and strength meter (0–10) are always
  on screen, and gusts swing the direction — read the wind, aim upwind.
- **Snow patches** on the sheet slow any stone that crosses them.
- **Sweeping** visibly bends the line: hold SPACE (or the mouse) while a stone slides
  and the sweepers run ahead of it, the stone runs longer and curls less. The brush
  trail stays on the ice behind every stone.
- Full rules: free-guard zone (a guard taken out too early goes back), hog line
  (a stone that stops short is removed), hammer and last-stone advantage, 8 stones
  a side per end, scoring by closeness to the button.
- An AI skip picks guards, draws and takeouts — and sweeps its own stones.

## How to play

Mouse to aim (the dotted line shows the predicted path, curl and wind included),
hold the mouse to charge power, release to throw. Q / E pick which way the stone
curls. Arrow keys fine-tune the aim. Hold SPACE while a stone slides to sweep.

## How it is built

Plain HTML5 canvas 2D, no library, no network request, no assets — every file the
game loads sits under `game/`. The source is split into one-job files:
`config.js` (constants), `rng.js` (seeded RNG), `weather.js` (wind, snow patches,
snowfall), `physics.js` (friction, curl, wind, collisions, hog line),
`scoring.js` (end scoring, hammer), `ai-skip.js` (the AI skip), `input.js`
(mouse/keyboard), `render.js` (pond, sheet, stones, HUD), `sound.js` (synthesized
WebAudio sounds), `main.js` (game loop and state machine).

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library. Run it twice: the two
outputs are byte-identical.

## Screenshots

Four real renders of the game's own code, taken in a headless browser from a
seeded demo game (`?demo=1&ff=<seconds>` fast-forwards a real AI-vs-AI game):
`1-cover.jpg` is the cover — a mid-end board with both teams' stones in the house,
a brush trail, the wind widget, and END / HAMMER / SCORE in large type.

## Bounty

- Reward: $100, 50 paid places (1st $20 … 50th $1), free entry.
- Opens Dec 29 04:25 WIB, closes Jan 5 04:25 WIB. Round 1 cutoff Dec 30 22:25 WIB.
