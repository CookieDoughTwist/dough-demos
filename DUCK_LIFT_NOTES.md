# Duck Lift — notes

## Status (2026-12-19): chosen as the next game, nothing built

The owner likes the idea and wants to start on it next session. The design below
is Claude's proposal; only the overall idea has been agreed, not the details.

**What was asked for:** a new game, for the owner's young son, that practises
mouse-cursor precision. A super simple Zoombinis-like "pipeline": click things
in a certain order and watch simulated bodies do something. Kept separate from
Too Many Sheep, which works because a tap *anywhere* counts.

## The idea: a canal lock for ducks

Ducks tumble into a low tub; their pond is up on a ledge.

1. Click the **tap**: water rises and the ducks float up.
2. Click the **gate**: they wash out along the ledge and slide into the pond.
3. Click the **plug**: the tub drains for the next batch.

- **The water enforces the order, not a rule.** Gate before tap: nothing, the
  ducks are at the bottom. Plug left out: the tub never fills. Tap left on: it
  overflows and ducks go everywhere. Wrong orders are gags, never failures.
- **Precision:** three targets, starting huge and shrinking a little per batch,
  with a fat invisible hit margin. Clicks only, no dragging.

## Proposed round one

One tub, three targets, about five ducks, in `src/jsx/duck-lift.jsx`. Matter.js
bodies as in the sheep. Water is a level number with inflow and outflow;
buoyancy is a force from submerged depth. Publish a dev hook with `step` from
the start (see "Measuring a simulation" in CLAUDE.md).

## Later

- A second tub up the hill: a longer sequence.
- A crank to spin or hold (the owner's own suggestion, for the sheep's barn door).
- The Zoombinis part: ducks in hats, and a pond that wants only some of them.

## Runners-up

- *Penguin cannon*: load, aim, light the fuse. Big payoff, but the order is a
  rule rather than physics.
- *Muddy pig wash*: hose, soap, fan. The charm is in the art; little is simulated.
