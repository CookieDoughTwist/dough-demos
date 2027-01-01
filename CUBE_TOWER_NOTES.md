# Cube Tower — notes

**Status: round one built 2027-01-01. Not yet played by a child.** For the 4.5-year-old, who
often asks for the sum of two numbers, and has unit cubes at school. The owner has not found
an arithmetic game online to be happy with. The rules in `NEXT_GAMES.md` apply: the concept
is the machine, not a quiz. **He asks, the game answers.** It never asks him.

## Round one

`src/jsx/cube-tower.jsx`; the animals and the mouse come from `giant-seesaw-art.js`. Asked for
by the owner: the cliff, the snapping sticks, and "pick any two numbers".

- **The height is the sum.** A tower just as high as an animal's ledge lets it hop on and
  slide down. Too tall or too short is only said ("The sheep is on seven").
- **Sticks**: drag; let go of one on another and they snap; tap to break ("Seven is three and
  four"); throw or drag to the tower and the cubes clack on one at a time, **counting on** from
  what is there. Tap or pull the tower and everything from there up comes off: taking away.
- **Ten is full**: 7 + 5 loose makes a ten and a two. In the tower each ten has a white frame.
- **Keys**: `3 + 4 =`, up to 100 each. The first falls as it is, the second is counted on. After
  a sum, `+ 5 =` goes on from the tower that is there. The red cube drops one loose cube.
- **Big sums** go up through clouds, past a balloon, into the stars; the camera follows, then
  shows it all. The moon is at 1,000 and the rest bounces off. Pull the bottom out: crash.
- Three rounds (ledges 2-7, 2-10, 4-15), then everybody sleeps **until something is touched**.
- Left alone for `HELP_MS` the sticks go by themselves, first a part and then the rest.

Worth knowing:

- Only loose sticks are in Matter. The tower is a list of colors (`S.cubes`).
- **An animal on ledge 7 stands level with the numeral 8.** So ledges with somebody on them have
  their number on a white board hanging from them, and the other numbers are pale.
- Loose sticks stay left of `YARD`: on a phone a long one lay across the foot of the tower. One
  that is over the edge stands up and goes back, touching nothing (`ghost`).
- A voice that never says it has finished held up the counting for 2.6 s a number. The limit for
  a number is now by its length (`flushVoice`).

### Measured

Dev hook `window.__cubes` (`{ S, engine, step, draw, api, view, stop }`). `stop()` ends the real
loop, then call `step(S.t + 16.67)`; `performance.now` need not be replaced. At 390 x 844, with
a voice that never reports back (the slow case). Min / median / max in seconds, from hands off:

| | runs | first animal down | everybody down |
| --- | --- | --- | --- |
| untouched | 30 | 5.6 / 5.9 / 6.9 | 30.9 / 33.1 / 34.3 |
| mashing 1/s | 110 | 0 / 17.3 / 37.7 | 0 / 42.4 / 75.7 |
| mashing 4/s | 110 | 0.5 / 20.3 / 44.2 | 18 / 47.6 / 74.8 |
| mashing 10/s | 110 | 0.4 / 19.3 / 38.9 | 19.2 / 47.4 / 79.1 |

None of the 360 stuck; about 9,400 sums said, none wrong; no "undefined". A step is 0.02 ms, 55 ms
at worst. Looked at 1280 x 720, 390 x 844 and 844 x 390.

**Not checked:** a real phone or tablet, and how the voice and sounds are.

## Next: decide by watching

- Does he use the keys, the sticks, or only crash big towers? Does he find tapping to break?
- Is counting every cube (up to `ALOUD`) the right speed for him to say it along?
- Does he guess the height, or reach for the stick that is missing?

## Later

- **The printable cliff** (the owner put it off on purpose): a strip with ledges as far apart as
  his own cubes are high, to tape to a wall. Needs the size of his cubes: snap-together ones are
  often about 2 cm, loose unit cubes often 1 cm. Print at 100%, with a ruler line to check by.
- Monster Mouth: a mouth with 8 holes, 5 of them full; which stick fits? Pairs that make ten.
- The other formats offered: Number Train (couple and uncouple), Splat (one number splits in many
  ways), and real cubes on the table with the screen as the stage.
