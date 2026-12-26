# Silly Supper — notes

Asked for by the owner on 2026-12-26, after Mushroom Rocket kept a 4-year-old
happily busy: a shopping game where what you choose decides what is for dinner,
which carries on by itself if nobody chooses. It should hold attention with
anticipation and reveal, **without** teaching a taste for surprise-egg videos,
and be mildly educational.

## Round two (2026-12-26) — sensible unless the child is silly

The owner's 4-year-old played round one and was not amused. The owner's reading:
past a certain level of incoherence even a child does not find it funny, and
perhaps it lacked sound effects. Everything was silly, so nothing was. Asked for:
no eggs hatching guests for now, real recipes by default, everything dictated,
silly things only when the child puts a silly item in. Half coherent is enough:
pizza may come out of a pot.

**This replaces anything below that disagrees with it.**

- **Real recipes.** `RECIPES` has 13. The cart is matched against them (`dishOf`);
  food the recipe has no use for is served *on the side*, never mixed in. No
  recipe at all is a plain plate of food. When the cart becomes a dinner it says
  so ("We can make pizza!"). What a recipe needs stands together on the shelves.
- **Silly is a choice.** Only sock, soap, rubber duck and super hot pepper are
  silly (`silly` in `FOODS`). They go in the dish and its name, tint the steam,
  blow the lid off and make an eater react. Otherwise the lid just lifts and
  everybody says yum. The sheep never picks one by itself, and a tap must be
  nearer to pick one (`SILLY_REACH`). Beans, lemon, popcorn and ice cream no
  longer do anything to an eater.
- **Eggs that hatch are off** (`EGGS = 0`), not deleted; "+guest egg" in the debug
  panel still makes one. The brown egg is food. If they come back, the sheep no
  longer buys one by itself.
- **Everything written is spoken, in the same words**, by one queue (`say`). No
  line is cut off, and phases wait for the voice (`talking`). Only waiting names
  are dropped when mashing; everything in the cart is named again at the pot,
  counted by kind ("Two brown eggs!").
- **Sound effects** are louder (`LOUD`, into a limiter), and there are new ones:
  footsteps, shopping landing in the cart, a chime for a finished recipe,
  munching, sloshing, squeaks, bubbles.

Measured on a simulated clock with a stand-in voice (1 s + 45 ms a letter),
min / median / max. None stuck, no line cut off, every dinner a real recipe:

| random taps | runs | whole supper, s | things in the pot | eaten by the duck | silly suppers |
| --- | --- | --- | --- | --- | --- |
| none | 60 | 70 / 72 / 75 | 4 / 5 / 5 | 0 | 0 |
| 1/s | 40 | 80 / 89 / 101 | 9 / 15 / 18 | 0 / 0 / 3 | 20 |
| 4/s | 30 | 88 / 99 / 110 | 16 / 21 / 26 | 5 / 11 / 17 | 25 |
| 10/s | 20 | 81 / 97 / 111 | 16 / 20 / 22 | 12 / 16 / 22 | 18 |

So blind mashing still ends up silly. If that is wrong when watching: fewer
`SILLY`, a smaller `SILLY_REACH`, or a silly shelf of its own.

Not checked: the voice and effects have not been heard, nor tried on a real phone.

## Round one (2026-12-26) — played once; see round two

`src/jsx/silly-supper.jsx`. Shop (a sheep pushes the cart; tap a food and it
jumps in) → kitchen (each food hops into the pot, counted aloud) → cook (tap to
stir; the stove hatches the eggs) → three, two, one → the lid blows off → dinner,
one bite per guest → night, and a quiet pause → shop.

### The reveal is not a lucky dip

This is the point of the design. Keep it when adding things:

- **The child's choices cause the surprise.** `dishOf` works the dinner out from
  the shopping: the commonest of noodles / bread / cheese / cake / ice cream makes
  it spaghetti / sandwich / pizza / cake / sundae, none of them makes it soup, and
  everything else is visibly in it and in its name.
- **An egg's shell shows who is inside** (stripes: tiger, zigzags: dinosaur).
  Something to learn, not something to hope for.
- No rare prizes, no collection, no near misses, no confetti. Every supper ends
  with everybody full and asleep: a natural place to stop (`REST_MS`).

### Caused, not scripted

- The cart is a real box of real bodies. Too much shopping falls off, and the
  duck behind eats it and swells.
- A guest bites something that is in the dish, and reacts to that: chili is fire,
  beans toot, the sock stinks, ice cream shivers, lemon puckers, popcorn pops.
  Foods that do something are eaten first (`does` in `FOODS`).

### Words

Everything picked is said and written with an adjective, mostly its color
("Red tomato"). Foods are counted into the pot. Animals are named with their
noise when they hatch or are tapped. Tap chatter is "soft": it never talks over a
real line.

Debug panel: +8 / +30 food, +egg, Silly food, one button per kind of dish, Next, Reset.

### Measured (`window.__supper.step` on a simulated clock; min / median / max)

Shop to shop, 135 suppers. None got stuck and no food escaped the scene:

| how it is played | runs | whole supper, s | foods in the pot | eaten by the duck |
| --- | --- | --- | --- | --- |
| never touched | 25 | 68 / 68 / 68 | 5 | 0 |
| random taps, 1/s | 20 | 66 / 71 / 84 | 6 / 10 / 14 | 0 |
| random taps, 4/s | 20 | 71 / 79 / 87 | 15 / 19 / 21 | 2 / 7 / 12 |
| random taps, 10/s | 20 | 73 / 78 / 85 | 15 / 18 / 20 | 12 / 16 / 18 |
| only shaking the cart, 2/s | 20 | 65 / 65 / 65 | 5 | 0 |
| only shaking the cart, 6/s | 30 | 64 / 64 / 64 | 5 | 0 / 0 / 1 |

Untouched, one egg is bought too, so there is always a hatching. Twelve suppers in
a row left no bodies behind. On the desktop a step costs at most 0.04 ms and a
picture about 0.3 ms.

### Bugs the measuring found, so they are not reintroduced

- Shaking the cart counted as shopping, so nothing hopped in by itself and dinner
  was hot water soup every time. The idle clock now runs from the last food
  picked, not the last tap.
- Shaking also hit food in mid-air and knocked it past the cart. Only what has
  landed is shaken.

### Not checked

Sound and the voice have not been listened to; the pauses between lines
(`BITE_MS`, `HATCH_MS`) are guesses. Not tried on a real phone or tablet. In
portrait the scene is a narrow strip: turn the phone sideways.

## Reading the shopping aloud (2026-12-26)

Asked for: read aloud what goes in the cart. It was meant to already, but each
pick cut off the name before it, and names take 1.5-1.9 s (Windows voice, timed).

- Names now queue (`sayName`) and are let finish, with at most `NAMES_WAIT` = 2
  waiting; mashing drops the oldest. Everything else still cuts in (`say`).
- The shop does not close in the middle of a name.
- A touch may only count as permission for sound when the finger lifts, so until
  the voice has been heard the line is asked for again on `pointerup`.
- Coming from the menu it talks before the first tap. On a direct load the browser
  forbids that.

Simulated clock and a stand-in voice (1 s + 45 ms a letter), one shop each.
Names finished / picked:

| a tap every | before | after |
| --- | --- | --- |
| never | 6 / 6 | 6 / 6 |
| 2 s | 12 / 12 | 12 / 13 (one picked as the shop faded out) |
| 1 s | 0 / 25 | 19 / 28 |
| 0.5 s | 1 / 36 | 14 / 36 |
| 0.25 s | 1 / 36 | 14 / 36 |

The voice makes no sound in the Claude desktop browser pane (every line ends after
2 ms), so this has not been heard, nor tried on a real touch device.

## Next round: decide by watching

- Does he laugh at the sock now that the rest is sensible?
- Is waiting for the voice too slow with a full cart? `NAMES_WAIT`, or a faster voice.
- Is it loud enough? `LOUD`.
- Dinner is still whole when everybody is full; it could get smaller with each bite.
- Which reaction gets asked for again? Do more of those.
- Is the end calm enough to walk away from?

## Later

- More foods, asked for by the child. A guest who wants something ("The pig would
  like a banana!"), with no penalty for bringing a sock instead.
