# Duck Lift — notes

A canal lock for ducks, as mouse-precision practice for the owner's young son.
Kept separate from Too Many Sheep, which works because a tap *anywhere* counts.
Asked for as a super simple Zoombinis-like "pipeline": click things in a certain
order and watch simulated bodies do something.

## Round one (2026-12-19) — built, not yet played by a child

`src/jsx/duck-lift.jsx`. Ducks wade in through a low door on the left, and three
things are clickable: **tap** (toggles; the tub fills), **gate** (ducks wash down
a slide into the pond, each one counted aloud), **plug** (drains the tub).

### The order is enforced by water, not by a rule

- **The low door is a flap that water holds shut.** This is why the tub has to be
  drained: no new ducks until then. It replaced "ducks tumble in from above" in
  the original plan, which gave the plug nothing to do.
- **The gate is a flap.** With no water behind it, it rattles. It swings shut by
  itself when the flow stops.
- **The plug floats**, like a toilet flapper: one click, then it drops back when
  the tub is empty. So a round is tap, gate, plug, and nothing needs undoing.
- **Tap left on**: overflows both rims. Some ducks go over into the pond, the
  rest fall off the left side, see stars, and queue at the door again.

There are always five ducks still to get home (`DUCKS`): one home, one more walks on.

### Precision

Targets start at radius 54 (of a 960-wide scene) and shrink 10% per five ducks
home, down to 22 after about 43 ducks. The hit area is 1.35x the drawn size and
never under 24 px on the real screen. A double click counts as one. After 6 s
with no useful click, whatever would help next glows.

Debug panel: Fill, Spill, 5 home, Smallest, Reset, and a hits / misses readout.

### Measured (`window.__duck.step` on a simulated clock; min / median / max)

| case | result |
| --- | --- |
| normal round, 40 runs | 5 of 5 home every time, 9.3 / 10.1 / 11 s after the tap |
| ...drain, then five new ducks in | 2.2 s, then 6.5 / 8 / 8.8 s |
| tap never turned off, 30 x 6 rounds | 5 of 5 every round, 20 s a round |
| tap on, then hands off, 60 runs | tub empties itself in 9.9 / 12.6 / 22.7 s |
| gate, then plug, on an empty tub | nothing happens, no ducks lost |
| 40 s random clicking, hands off, 1000 runs | no duck left perched or falling after 25.9 s; none lost |
| ...then clicking only what glows | five more home in every run, 5.8 / 47 / 79.8 s |

Random clicking gets a median of **0** ducks home in 40 s. The order matters,
which is the point, but watch whether it is discouraging.

Drawing costs about 0.6 ms a frame and a step 0.03 ms, on the desktop.

### Bugs the measuring found, so they are not reintroduced

- A duck floating up under the door lintel held the door open for ever. Ducks now
  press forward for as long as the door is open.
- With the tap running, only one duck got in per round. A duck holding the flap
  now lets out more water (`DOOR_HELD_LEAK`), so a file of ducks keeps it open.
- A duck left belly-down on the sill by falling water pushed at the corner for
  ever and propped the gate open (about 1 run in 100). It now flaps over after a
  moment: 200 staged, 189 took hold, all free within 3.3 s.

### Not checked

Sound and the counting voice have not been listened to, and it has not been
watched at full frame rate (the browser pane was hidden and throttled), nor on a
real phone or tablet.

## Next round: decide by watching him play

- Is 5-6 s of filling suspense or a wait? `INFLOW`.
- Do the targets shrink too fast or too slowly? `TARGET_SHRINK`.
- Does he discover the plug, or only ever follow the glow? `HINT_MS`.

## Later

- A second tub up the hill: a longer sequence.
- A crank to spin or hold (the owner's own suggestion, for the sheep's barn door).
- The Zoombinis part: ducks in hats, and a pond that wants only some of them.

## Runners-up

- *Penguin cannon*: load, aim, light the fuse. Big payoff, but the order is a
  rule rather than physics.
- *Muddy pig wash*: hose, soap, fan. The charm is in the art; little is simulated.
