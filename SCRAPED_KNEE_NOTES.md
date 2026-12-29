# Scraped Knee — notes

Asked for by the owner on 2026-12-26: the son (4.5) is fascinated by the immune
system, from videos and from the whole family being sick. A game in which immune
cells can be seen fighting an infection, "not absolutely wrong", at about the
fidelity of Kurzgesagt. The owner also asked for clotting and for the layers of the
skin healing.

## Round one (2026-12-26) — played; he enjoys staring at it (2026-12-29)

`src/jsx/scraped-knee.jsx`, with the drawings in `scraped-knee-art.js`.

The child picks where to play (sand, mud, grass) → falls → into the knee: a cut
through the skin → bleeding and clotting → bacteria → macrophages eat until they are
full and call for help → neutrophils squeeze out of the blood vessel → the dendritic
cell takes a piece to the lymph node → which T cell fits the shape? → copies, a B
cell, antibodies → the bacteria are caught → fibroblasts and skin close the hole →
the scab falls off → memory cells stay.

- **One verb: a finger leaves a scent and the cells follow it**, which is how they
  really find their way. Pressing on the wound also makes it clot faster.
- Everything can be tapped and is named. In the lymph node, tap the T cell that fits.
- **Where you play decides which bacteria you get**: round (triangle), long (square),
  chain (circle). One that was met before is beaten quickly. That is the payoff, and
  it comes from the child's own choice. Left alone, the game plays a kind twice in a
  row to show it. Memory lasts for the session, not across reloads.

### Caused, not scripted

- **Bleeding stops because the hole is covered.** Platelets stick to the torn edge and
  to each other, red cells are only caught in the net, and flow falls as the tear is
  plugged. Clot in the air dries into scab.
- **Bacteria double** when fed and share the food. Untagged they are slippery
  (`GRIP`), antibodies make them easy to hold (`GRIP_TAGGED`).
- **The call for help** is a macrophage that is full. The alarm opens the vessel wall.
- **Healing**: fibroblasts fill the inner skin from the bottom, each square needing
  something solid under it. The outer skin creeps in from both edges, cell by cell,
  then grows upward in layers and lifts the scab. Nothing grows next to bacteria.
- **A finger cannot keep the cells away**: a cell that follows the scent for long stops
  smelling it for a while (`sens`).
- If the first cells win before the antibodies, the lymph node still comes, and the
  line is "Now the antibodies are ready for next time."

### True, simplified, and made up

- True: what each cell does, following scents, shapes that fit, antibodies as tags,
  swelling as help arriving, skin growing under the scab from the edges.
- Simplified: a week or so in a minute and a half; far fewer cells; one T cell and
  one B cell stand for several steps; memory after a scrape is tidier than in life;
  sizes are not to scale. When the lymph node scene ends the bacteria are topped up to
  `BACK_MIN`, for the days that went by.
- Made up: faces, colors, and which bacteria live in sand, mud or grass.
- Kept out on purpose: red cells that fight, antibodies that shoot, losing.

### Measured (simulated clock, stand-in voice of 1 s + 45 ms a letter; min / median / max)

From "Where should we play?" to "All better!", landscape, 20 first and 20 repeat trips
a row. None of the 320 got stuck:

| how it is played | first time, s | met before, s | bleeding stops, s | most bacteria | won before antibodies |
| --- | --- | --- | --- | --- | --- |
| never touched | 81 / 91 / 101 | 51 / 54 / 55 | 9 / 10 / 13 | 36 / 39 / 46 | 0 |
| random taps, 1/s | 73 / 90 / 104 | 47 / 50 / 54 | 7 / 10 / 13 | 34 / 40 / 48 | 0 |
| random taps, 4/s | 74 / 85 / 96 | 44 / 50 / 50 | 7 / 10 / 13 | 34 / 40 / 46 | 0 |
| random taps, 10/s | 73 / 76 / 86 | 47 / 47 / 50 | 8 / 10 / 12 | 34 / 39 / 46 | 0 |
| a hand resting on the screen | 82 / 91 / 97 | 45 / 48 / 49 | 8 / 10 / 12 | 36 / 44 / 47 | 0 |
| dragging all over all the time | 77 / 88 / 95 | 51 / 54 / 55 | 8 / 10 / 12 | 34 / 39 / 49 | 0 |
| luring the cells into a corner | 87 / 96 / 103 | 51 / 54 / 56 | 8 / 10 / 12 | 41 / 45 / 50 | 0 |
| pressing on the wound | 78 / 87 / 95 | 48 / 51 / 52 | 5 / 7 / 8 | 14 / 18 / 36 | 15 |

Portrait (390 x 844): 30 more trips, none stuck, the same times. Twelve trips in a row
work too. A picture at the busiest moment took up to 15 ms; with the skin and clot on a layer of
their own (`LAYER_MS`) and the bacteria as pictures it takes 1-3 ms on the desktop.

### Bugs the measuring found, so they are not reintroduced

- Wrong taps in the lymph node put off the help for ever. A T cell that has been asked
  now stands back and cannot be tapped again.
- Platelets sealed the tear before any clot had filled the hole. Hence the 1.8 s before
  they stick.

### Not checked

- The voice and effects have not been heard by anyone. Listen to how the voice says
  "macrophage", "neutrophil", "dendritic", "fibroblast" and "lymph node".
- Not on a real phone or tablet.
- The biology is from memory, not checked against a source.

## Next round: decide by watching

- **Ask him which cell is his favorite and what it does.** That one gets a bigger part.
- Does he find that cells follow his finger? Does he see that the second time is quick?
- Are there too many new names at once? Is there too much talking? Is the hurt child
  upsetting, or the blood?

## Later

- **The Cold**: viruses in the cells of the nose, copies, killer T cells, fever, snot,
  one enormous sneeze. The lymph node can be used again as it is.
- A vaccine, as a way to know a germ without being sick. A bandage. Remembering across
  reloads.
