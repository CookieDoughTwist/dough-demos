# Mars Mission — notes

**Status: round one built on 2026-12-29. Not yet played by a child.** Asked for as "a human
game" in which he goes to Mars with "NASA people", a step up in fidelity from Mushroom
Rocket, and covering a whole mission. This round goes one way: launch, staging, parking
orbit, transfer, braking, landing, walking about on Mars.

## Decided with the owner

- **A movie he can interfere with.** It plays itself if nobody touches it. The panel of
  buttons ("BLORP mission control") is the game, as the debug panel was in the others.
- He has watched Kerbal since he was 2 but does not know why orbits work. Showing it is
  welcome; failing is allowed, and is the way it teaches.
- **Everybody is immortal**: parachutes in the air, jetpacks in space, airbags on Mars.
- Not "NASA": **BLORP, the Bureau for Launching Outrageous Rockets to Planets.**
- 3D models moving in a flat plane, so that nothing needs 3D controls. three.js was allowed.
- The owner is happy for the requirements to be bent along the way.

## What was built

`mars-mission-flight.js` is the whole mission with no drawing (it runs in Node, which is how
it was measured). `mars-mission-models.js` makes everything you see. `mars-mission.jsx` has
the scenes, cameras, sound, voice and panel. `window.__mars` is the dev hook: `pause(true)`,
then `run(seconds)`, `act.jumpTo('descent')`, and so on.

- **Pad**: boosters (to 40), friends who cling to the outside (to 100), bigger tanks, GO.
- **Ascent**: Drop it, Engine off, Flip, Eject. **Orbit**: faster, slower, spacewalk, go.
- **Transfer**: a map of the Sun, Earth and Mars. A ring shows where Mars *will* be; the
  dotted path grows while the engine runs. **Arrive**: turn round, brake, land.
- **Descent**: heat shield, parachute, engine. **Mars**: jump, big jump, rover, more friends,
  a blue sunset and Earth as a star, fly again.
- The strip at the top jumps to any part. "Crew flies" / "I fly!" says who does the staging
  and burning; with "I fly!" the right button glows. After a failure nobody touched, the crew
  shows how, once, and hands back at the next part.

### Caused, not scripted

Real two-body gravity, thrust, mass, fuel and drag. More boosters lift more; empty ones are
dead weight; 30 to 40 go so fast in thick air that the rocket breaks. A hundred friends are
too heavy for two boosters. Sideways flight breaks it. The dotted paths are the real orbit
from the current speed. After a failure the engineers fix that cause (more boosters, fewer).

### True, simplified, made up

- True: staging, orbiting as falling and missing, aiming where Mars will be, engine off for
  most of the way, braking backwards, heat shield then parachute then engine, weaker gravity
  on Mars, the blue sunset, Earth as a bright star.
- Simplified: planets are toys (Earth 100 km, Mars 60 km in radius) so an orbit takes seconds;
  Mars's orbit is a circle; the fuel for each leg is one tank; everything is in one plane.
- Made up: riding outside, surviving everything, jetpacking home from deep space, the speed
  of the parachute ride (time runs 2.6 times faster there).

## Measured

Simulated clock, stand-in voice. Untouched: **356 s** (pad 25, ascent 83, orbit 25, transfer
32, arrive 41, descent 69, Mars 81). "I fly!" untouched: 581 s, failing once at each of the
four skills and then being shown.

Random presses, then hands off, until the mission is over (seconds):

| | runs | min / median / max | stuck |
| --- | --- | --- | --- |
| 0.3/s for 90 s | 60 | 404 / 456 / 715 | 0 |
| 1/s for 120 s | 60 | 432 / 504 / 816 | 0 |
| 4/s for 120 s | 60 | 435 / 499 / 1008 | 0 |
| 0.3/s for 300 s | 50 | 633 / 676 / 949 | 0 |
| 2/s for 400 s | 50 | 736 / 777 / 1071 | 0 |
| "I fly!", 0.5/s for 200 s | 60 | 755 / 808 / 1055 | 0 |

Somebody who never stops pressing everything never gets to Mars, mostly because of Eject.
That is left as their choice.

Landing speed with 0 / 50 / 100 friends: 3.6 / 2.8 / 2.4 m/s. A frame (step, draw, and wait
for the graphics card) at 1280x720 on a desktop with an RX 5700 XT: 3.6 ms median at worst
(104 parachutes), 4.9 ms at the 95th percentile. The demo is 668 kB (182 kB compressed), so
`App.jsx` now loads each demo only when it is opened. All 13 demos still open.

Bugs found, so they are not reintroduced: smoke did not draw because `#include` in a shader
must start its own line; a group stored as `.pivot` blanked the picture, because three.js
now has its own `pivot`; a vertical launch counted as an endless orbit and shut the engine
off; heavy landers lit the engine too early and ran dry.

### Not checked

- **Nobody has heard it**: the voice, the sound effects and the engine rumble.
- No real phone or tablet. At 390 px wide it fits, with no sideways scroll. **On a phone held
  sideways the rocket is tiny** and the caption covers its top.
- Whether he can hold a button for as long as a burn needs.

## Questions to settle by watching him

- Before round two, ask him: **what do the NASA people do on Mars?** Build that.
- Does he look at the map, or is it the dull part? Does he ever choose "I fly!"?
- Is six minutes too long? Which buttons does he go back to?

## Round two (planned, not started)

1. **Rocks as cargo.** Load as many as he likes; too many and it cannot lift off, so he throws
   some out. Weight and fuel, by the same rules as the launch.
2. Lift-off from Mars, and meeting the ship in orbit.
3. The way home, re-entry, and splashdown.
4. **The rescue mission**: people left floating in space instead of jetpacking home. The owner
   finds this funny.
