# Giant Seesaw — notes

**Status: planned with the owner on 2026-12-29, nothing built.** To be built in a session of
its own. The idea comes from `NEXT_GAMES.md`; its rules (the concept is the machine, not a
quiz; things, then picture, then symbol) apply here.

For a 4.5-year-old whose favorite is pouring tons of food in Silly Supper. He pours things
into one side of a seesaw until the big animal on the other side goes up. What it teaches:
heavier, lighter, the same; that a weight can be measured in ducks; that big is not the
same as heavy; that "=" means "these two sides match".

## Decided by the owner

1. **Real-ish weights and real-ish sizes**, side view. If that is too hard or too wonky,
   relax it to cartoon weights. A silly-looking pile may be a feature.
2. **The bridge is in** (below).
3. **It must be physically coherent**: children have physical intuition. So where a weight
   hangs on the beam matters, buckets hang from fixed points, and a visible bolt holds the
   bridge.
4. **The Silly Supper sheep and duck** are in it.

Everything else here is Claude's proposal, and open to change.

## The scene

Two hills with a valley between. The beam spans the gap at hilltop height, on a post in the
middle. Two buckets hang from pegs on the beam, down in the valley, each over a big half-buried
tire. The beam is drawn in front of the piles, so the mice on it are always seen.

One round: an animal climbs into one bucket, which sinks on to its tire → he picks what to
pour and how many → the count is said and climbs → the other side rises → level: the bolts
go in, the mice cross, "One sheep weighs the same as eighty ducks!" with `1 sheep = 80 ducks`
on the screen → the last mouse pulls the bolts → everybody off, next animal. After a few
rounds the animals fall asleep and the beam rocks gently: a natural place to stop.

- **Buttons for the child**, big and with pictures, not hidden in the debug panel: what
  (duck, bowling ball, dog, sheep, beach ball...) and how many (+1, +10, +100).
- Tapping a bucket makes things hop out, so too many is easily put right.
- He may ignore the bridge and pour for ever.
- **Left alone**, the duck pours by itself and the round finishes.

## Weights and sizes

Rounded so that they come out even. A cow of 800 kg is a heavy one; the others are ordinary.

| | kg | in ducks | about how long |
| --- | --- | --- | --- |
| duck | 1 | 1 | 0.4 m |
| bowling ball | 5 | 5 | 0.22 m |
| dog | 20 | 20 | 0.8 m |
| sheep | 80 | 80 | 1.2 m |
| cow | 800 | 800 | 2.4 m |
| elephant | 4,000 | 4,000 | 5.5 m |

So an elephant is 5 cows, 50 sheep, 200 dogs or 800 bowling balls. A beach ball (0.1 kg,
0.4 m) is big and light. Say "about" whenever the count is not exact.

**What the side view does.** Animals are all about as dense as water, so in 3D the pile that
balances an animal is about its size. Seen flat, N small ones cover about the cube root of N
times the area: roughly 4 times for 80 ducks, 9 for 800, 16 for 4,000, and more with the
gaps between them. So:

- The dog and sheep are for **loose ducks**: a big silly heap, and it fits.
- For the cow and elephant, loose ducks fill the bucket, heap up and slide off. Nothing
  forbids them. The way out is something heavier, or a **crate of a hundred ducks** (ten by
  ten, faces looking out): it is as deep as it is wide, so 40 crates are only about two or
  three elephants in area.
- That also keeps the number of loose bodies down, without a cap. Silly Supper allows itself
  170 real bodies at once (`CROWD`) and queues the rest above the ceiling; expect to need that.
- Each contest has its own machine, sized for its animal, and the camera backs away to it.
  Scale is always true within a picture. Ducks on a phone at elephant scale are the thing to
  check first.

## Caused, not scripted

- **The beam** has one angle and real torque: weight times distance of the peg from the post.
  A heavy keel below the post makes it settle instead of flopping over, so level exists and
  the tilt shows by how much one side is heavier. The keel is sized with the machine.
- **Buckets hang freely**, so it does not matter where in the bucket a thing lies. This is
  what makes counting fair, and it is true.
- **The tires** give feedback before anything lifts: as the other side fills, the squashed
  tire under the animal swells and creaks. Otherwise the first 60 ducks seem to do nothing.
- **Pegs**: each arm has one at the end and one halfway. Dragging a bucket to the halfway peg
  halves its pull, so 40 ducks lift the sheep. Both start at the end. "Weighs the same" and
  "=" only when the two pegs are equally far out; otherwise "The sheep is close to the
  middle, so forty ducks can lift it!"
- **The bolts** are on springs in the hills and press against the ends of the beam. When a
  hole lines up and the beam is slow enough, the bolt slides in with a clunk. How exact
  "level" has to be is the slack of the hole, not a number in a rule: aim for about 3%.
- **Locked means locked**: the mice's weight, or more pouring, does not move it. Pouring while
  it is locked is held by the bolts, which groan, and is let go when the last mouse pulls them.
- **Launching** comes from momentum. A hundred bowling balls (500 kg) dropped from the sky
  throw the sheep; it comes down on a parachute, back into its bucket. They will *not*
  throw the elephant, which weighs eight times as much. That takes something enormous: a
  humpback whale (30,000 kg). A late treat, only if wanted, never by luck.

## For whoever builds it

- `src/jsx/giant-seesaw.jsx`, art beside it as `giant-seesaw-art.js`, a line in `GAMES` in
  `src/App.jsx` (no seesaw emoji: 🐘), dev hook `window.__seesaw` with `{ S, engine, step,
  draw, api }`.
- Matter.js for the things that pour and heap. **Do not give it the beam**: weights 4,000 to 1
  make a physics engine jitter. Work out the beam's angle separately, from the weight that
  has landed in each bucket and the momentum it landed with, and move the buckets by that.
- Worth copying from `silly-supper.jsx`: `pour`, the voice (`VOICES`, `say`, `speak`,
  `phrase`), the numbers in words, the effects and limiter (`LOUD`). Heads of the sheep and
  duck: `silly-supper-art.js` (they are private there: export them, change nothing else).
- Everything written is spoken in the same words; short sentences that can be said back.
- **Order of building**: (1) beam, buckets, tires, sheep against loose ducks, to look at the
  scale on a phone; (2) voice, count, "="; (3) bolts and mice; (4) pegs; (5) dog, cow, crates,
  elephant; (6) launch and parachute; (7) sleep. If a session runs out, it stops after a
  whole step.
- Debug panel: each animal, level now, bolts in and out, launch, too many, sleep, reset.

### To measure

On a simulated clock, as in the other games: untouched, random taps at 1, 4 and 10 a second,
+100 all the time, and dragging the buckets about. Report min / median / max of the round, the
time from hands off to resolved (**target: within 30-45 s**), the ducks needed for each animal
against the table, and the cost of a step at the biggest pile. Look at 390 and 844 px wide.

## Later

- `<` and `>`, shown by the beam itself. A balloon that pulls one side up. The whale.
- A mystery box: how many ducks does it weigh?
- "How many do you think?" as something the sheep wonders aloud, never as a test.
