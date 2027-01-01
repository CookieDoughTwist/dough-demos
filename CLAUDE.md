# dough-demos

Small in-browser demos (Vite + React 19), deployed to
https://cookiedoughtwist.github.io/dough-demos/ by `.github/workflows/deploy.yml`
on every push to `main`. There is no separate review step: pushing to `main` publishes.
On the owner's Windows machine a safety hook blocks Claude from running `git push`:
commit, then give the owner the command.

## Commands

- `npm run dev` — start dev server
- `npm run build` — production build to `dist/`
- `npm run preview` — preview the production build

## Adding a demo

- Drop one file in `src/jsx/<name>.jsx` with a default-exported component.
  `src/App.jsx` picks it up with `import.meta.glob`; the filename becomes the nav
  label and the route (`/#/<name>`). Routing is HashRouter and the Vite base path is
  `/dough-demos/` — both required by GitHub Pages, which has no server-side routing.
- The landing page has two groups, Games and Simulations. A children's game also needs a
  line in `GAMES` in `src/App.jsx` (its picture, and its place in the order); anything not
  listed there is shown as a simulation.
- Each demo is self-contained: inline styles only (no CSS files, no CSS-in-JS), its own
  dark page background, and its own Google Fonts link (IBM Plex Sans / Mono). No shared
  component library.
- `recharts` and `lucide-react` are available; the canvas demos draw by hand with
  `requestAnimationFrame` and keep simulation state in refs, not React state. `three` is
  there too (used by `mars-mission`); demos load only when opened, so it costs the others
  nothing. Do not store things on a three.js object as `.pivot`: it has its own.
- All dependencies (vite and the React plugin included) are in `dependencies`, not
  `devDependencies`, and package.json is `type: "commonjs"`.

## Checks

- No tests or linter. `npm run build` is the check.
- Look at it at phone width (~390px) as well as desktop: the owner often views on a
  phone. Make sure there's no horizontal page scroll. Playwright works with the
  preinstalled Chromium at `/opt/pw-browsers/chromium-1194/chrome-linux/chrome`
  against `npx vite preview` (`http://localhost:4173/dough-demos/#/<name>`).
- Mobile patterns used so far: `flex-wrap` with real `flex-basis` values (not
  `flex: 1; minWidth: 0`, which lets a panel shrink to a sliver), chart first on narrow
  screens, and canvases sized to their CSS box at devicePixelRatio.

## Measuring a simulation

Rare or slow behaviour is measured by stepping the live scene on a simulated
clock, not by watching it. In dev, `window.__sheep` exposes `{ S, engine, step,
api }`: override `performance.now` with a counter, call `step(t)` in a loop, and
hundreds of runs take seconds. Reload the page afterwards. Yield between runs
(a `MessageChannel` message; `setTimeout 0` is slowed to once a second in a hidden
tab), since one long synchronous call kills the browser tool. Several tabs run
cases in parallel. To
compare with the old version, put a temporary copy of it in `src/jsx/` and
delete it before committing.

## Design principles

- **Model the cause, not the symptom.** When something needs to stop, limit or
  escalate, implement what physically causes it rather than adding a counter
  and a threshold. A rule that fires on a number reads as arbitrary the moment
  the player notices it, and it caps the fun at whatever the number is. If a
  threshold is already there, keep it as a tunable set to "off" rather than
  deleting it, so the old behaviour can come back.
- **Rare branches need a debug button.** Anything behind a low random chance
  (giant sheep, cow, short jumps) gets a button in a corner debug panel, or it
  cannot be tuned by playing.
- **Measure, don't assert.** Finish a change by driving the running demo in the
  browser and reporting the actual numbers.
- **Nothing stays stuck.** In the children's games, every bumble resolves by
  itself if the player does nothing (the owner's target: within 30-45 s).
- **Spoken numbers are American**: "one hundred thirteen", no "and".

## Working in rounds

Each demo is iterated roughly one design pass per session, and scope is stated
explicitly ("don't have to resolve this round, but can we think about..."). A
deferred item is thinking to deliver in writing, not work to start.

Per-demo notes live in a `*_NOTES.md` at the repo root beside the demo
(`TOO_MANY_SHEEP_NOTES.md`, `DUCK_LIFT_NOTES.md`, `MUSHROOM_ROCKET_NOTES.md`,
`SILLY_SUPPER_NOTES.md`, `CRUISE_SHIP_NOTES.md`, `SCRAPED_KNEE_NOTES.md`,
`GIANT_SEESAW_NOTES.md`, `MARS_MISSION_NOTES.md`, `CUBE_TOWER_NOTES.md`, `ORBITAL_SHIELD_TOY_HANDOFF.md`): what changed this
round, what was measured, and the plan for the next one. Read the notes file
for a demo before touching it, and update it at the end of a round.

## Demo notes

- Ideas for the next children's game, with a STEM direction: `NEXT_GAMES.md`.
- `cube-tower`: round one built 2027-01-01 (sums as the height of a tower), not yet played by
  a child. Its dev hook is `window.__cubes`. The printable cliff for real cubes comes later.
- `mars-mission`: round one built 2026-12-29 (one way, launch to walking on Mars), not yet
  played by a child. Its dev hook is `window.__mars`; `mars-mission-flight.js` has no drawing
  in it and can be measured in Node. Round two (rocks, the way home) is planned in its notes.
- `giant-seesaw`: round one built 2026-12-29, not yet played by a child. Its dev hook is
  `window.__seesaw` (also has `draw`). Its sheep and duck come from `silly-supper-art.js`.
- `too-many-sheep`: reached its first major version on 2026-12-19, and is a
  proven success with small children.
- `duck-lift`: round one built 2026-12-19, not yet played by a child. Its dev hook
  is `window.__duck`, the same shape as `__sheep`.
- `mushroom-rocket`: round one built 2026-12-22; by 2026-12-26 a success with the
  owner's 4-year-old. Its dev hook is `window.__mushroom` (also has `draw`).
- `silly-supper`: round two (2026-12-26) is sensible by default (real recipes) and silly
  only when the child puts something silly in; that greatly improved engagement. Round
  three (2026-12-27) answers the family's feedback: better voice and wording, an oven,
  and quantity taken seriously. Round four (2026-12-28): the animals in the look the
  owner chose ("Soft sides", in `silly-supper-art.js`). Round five (2026-12-28): the
  4-year-old mostly plays with the debug panel, adding silly numbers of things; for now
  that is the intended way to play, so those buttons matter. Round six (2026-12-29)
  makes that calmer and quieter, with gags that set each other off. Round seven adds a
  frying pan, a blender and a cold bowl. Round eight says things on time, lets the animals
  dislike some of the silly things, and makes more of food from the sky. By 2026-12-29 it
  was the child's favorite of all, for dropping tons of food and seeing what happens. Its
  dev hook is `window.__supper`. The owner dislikes surprise-egg style hooks:
  surprises come from the child's own choices, never from luck.
- `cruise-ship`: round one built 2026-12-26, and a hit the same day. Its dev hook is
  `window.__cruise` (also has `draw`). Drawings and map data sit beside it as `.js` files.
- `scraped-knee`: round one built 2026-12-26; the child enjoys staring at it. The immune system,
  true in outline (see its notes for what is simplified). Its dev hook is `window.__knee`
  (also has `draw`); set `S.paused = true` to step it by hand.
- `yard-sale-model`: the bet is a fraction of the poorer player's wealth. Checked
  against a NumPy run of the original Reddit setup: 100 seeds all reach 50%, at
  31 / 61 / 114 years (min / median / max). Balances underflow to 0 after ~100+
  simulated years; the UI shows this as "≈$0".
- `pid-demo`, known nits not yet fixed: on desktop the chart panel stretches to the
  height of the controls column, leaving empty space; early time-axis ticks read
  "0s 0s 0s 1s" because the formatter rounds to whole seconds.

## Memory

All project memory lives in this repo — in this file and in the `*_NOTES.md`
files. This project is worked on from several machines and from cloud
environments that have no access to a local memory directory, so never persist
project context to `~/.claude` memory. Put it here and commit it.
