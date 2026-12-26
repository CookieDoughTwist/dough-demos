# Mushroom Rocket — notes

Asked for by the owner's son (4.5), who loves Too Many Sheep: "a mushroom game
where it flies into space in a rocket ship to Mars and back". The story in his
words: the mushrooms go to Mars, get their friends, and come home.

## Round one (2026-12-22) — played, and "quite successful" (2026-12-26)

`src/jsx/mushroom-rocket.jsx`. One verb: **a tap anywhere makes mushrooms
bounce** (space bar too). What changes is the gravity. The one target is the big
red button.

Garden (tap: a mushroom pops up and hops aboard) → button, "ten, nine, eight" →
launch → space (they float; a sleeping sheep drifts past, and baas if poked) →
Mars (high slow hops, up to `FRIENDS` = 8 red Martians pop up) → button →
space → home, where **caps are parachutes** and the Martians plant themselves in
the garden, counted aloud. The garden stays for the session, not across reloads.

### Caused, not scripted

- **The hold is a real box in the rocket's own frame**: "down" is weight plus
  acceleration. Squashed at launch, floating, and light on Mars are one mechanism.
- **Too heavy is mass against thrust.** Thrust is fixed (`LIFTS`), each mushroom
  weighs 1, and ignition gives a dying `SURGE`. Overloaded, the rocket rises,
  sinks and thuds; a harder thud throws more out (`SPILL_PER_IMPACT`). The ones
  outside stand back, so each retry is lighter. Fuel burning off helps the
  borderline cases. On Mars the same rocket cannot be too heavy.
- **Nobody is left on Mars.** Whoever has not boarded when the count ends hangs
  on to the outside of the hull all the way home.
- **It carries on by itself**: 16 s without a tap, 35 s even with constant
  tapping, 4.5 / 11 s after a thud. A mushroom pops up if nobody taps.

Debug panel: +18 aboard (overload), Launch, Space, Mars, Home, +20 plants, Reset.

### Measured (`window.__mushroom.step` on a simulated clock; min / median / max)

Garden to garden, every run finished its trip and no mushroom escaped the scene:

| how it is played | runs | whole trip, s | lift-off, s | thuds |
| --- | --- | --- | --- | --- |
| never touched | 30 | 85 / 85 / 86 | 28 | 0 |
| 2 taps/s, button at 6 aboard | 40 | 77 / 80 / 85 | 27 / 29 / 34 | 0 / 1 / 2 |
| 2.5 taps/s, button at 12 | 28 | 80 / 89 / 134 | 29 / 39 / 85 | 0 / 2 / 3 |
| 10 taps/s, button at 14 | 30 | 75 / 82 / 126 | 28 / 34 / 78 | 1 / 2 / 3 |
| 4 taps/s, button never pressed | 19 | 163 / 169 / 196 | 82 / 86 / 115 | 2 / 2 / 4 |
| 4.5 taps/s for 15 s, then hands off | 26 | 124 / 134 / 141 | 64 / 73 / 81 | 2 / 3 / 4 |
| random taps all over for 40 s, then hands off | 20 | 107 / 136 / 149 | 46 / 76 / 89 | 2 / 3 / 4 |

"Lift-off" here is the moment it reaches space. 10-14 mushrooms make it off
Earth. Twelve trips in a row: 79-92 s each, no bodies left behind.
Desktop cost with 34 mushrooms: 0.33 ms a step. Drawing was 6.6 ms with 60
plants, so the garden is capped at 48 (`MAX_PLANTS`).

(The three top rows and the 10 taps/s row were measured just before
`BUSY_GO_MS` went from 45 to 35 s, which only touches players who never press.)

### Bugs the measuring found, so they are not reintroduced

- The rocket hovered over the garden for ever: with the hatch open, the crowd
  jostled one mushroom into the doorway, where it no longer counted as aboard.
  Coming home now lets go of everybody still on the rocket, wherever they are.
- Constant tapping reset the idle timer, so a child who never pressed the button
  never left. Hence the `BUSY_GO_*` limits.
- Full-strength hops on Mars sent the boarders over the door and up each other in
  a tower. They board with low hops now.

### Not checked

Sound and the voice have not been listened to, and it has not been on a real
phone or tablet. In portrait the scene is a narrow strip, like the other two
games: turn the phone sideways.

## Next round: decide by watching him play

- **Ask him what the mushrooms do on Mars**, and put his answer in.
- Is the thud funny, or frustrating? He sees one or two on most trips. `LIFTS` up
  for fewer, `SPILL_PER_IMPACT` up for shorter ones.
- Is ten the right count, or does he want it shorter by the fifth trip? `COUNT_FROM`.
- Should the garden survive a reload (localStorage)?

## Later

- Giant mushroom, a hat or two, Mars weather, somebody who lives there.
- Other planets, if Mars wears out.
