# Silly Supper — notes

Asked for by the owner on 2026-12-26, after Mushroom Rocket kept a 4-year-old
happily busy: a shopping game where what you choose decides what is for dinner,
which carries on by itself if nobody chooses. It should hold attention with
anticipation and reveal, **without** teaching a taste for surprise-egg videos,
and be mildly educational.

## Round one (2026-12-26) — built, not yet played by a child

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

## Next round: decide by watching

- Do lines get cut off? Lengthen `BITE_MS` or `HATCH_MS`.
- Is 26 s of shopping too long, or too short? `SHOP_LEN`.
- Which reaction gets asked for again? Do more of those.
- Is the end calm enough to walk away from?

## Later

- More foods, asked for by the child. A guest who wants something ("The pig would
  like a banana!"), with no penalty for bringing a sock instead.
