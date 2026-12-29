# Silly Supper — notes

Asked for by the owner on 2026-12-26, after Mushroom Rocket kept a 4-year-old
happily busy: a shopping game where what you choose decides what is for dinner,
which carries on by itself if nobody chooses. It should hold attention with
anticipation and reveal, **without** teaching a taste for surprise-egg videos,
and be mildly educational.

## Round eight (2026-12-29) — said on time, and not everybody likes socks

The family's list after a day with round seven. **This replaces anything below that
disagrees with it.** Liked, so kept: the ways of cooking, the many foods, the heavy cart,
the jiggling, counting and sums, the duck's brain freeze, and most of all food from the sky.

- **The voice was behind the picture.** The noises started on time; what was said about them
  waited in a queue, up to 4 s after dozens of quick taps, and lay over the noise, which made
  that softer. Now a remark that cannot be made within `LATE_MS` is not made (`now`), a gag
  is noise first and words after (`holdVoice`, `cue`), the next gag cuts off the last one
  (`cutShort`), and with too much sounding at once the late notes are left out (`BUSY`,
  `FULL`). It also talks faster when there is a lot to count, and a network voice that is
  slow three times running is replaced (`tooSlow`).
- **Nothing old over a still screen** (the owner's idea). When nothing has moved for
  `STILL_MS` (`moving`), or the scene changes, whatever still waits to be said or heard is
  dropped (`forget`), except what belongs to that moment (`KEEP`: counting, the countdown,
  the names of the dinners, good night). The same after a gap, when the tab was away or the
  device hung (`caughtUp`, `GAP_MS`), and events that come late then happen without their
  noise. If the clock of the sound loses time, the sound is kept thin for a while (`choked`).
  Each dinner hops on its plate while it is named (`nod`).
- **Full is full for all three.** Only the mushroom looked stuffed: the other two grew
  behind and below the table's edge. Their tummies now go up and to the front, and take the
  head along (`headLift`, which everything that aims at a mouth goes by).
- **The pan that became a blender**: new food makes another dinner. It still does, but where
  everybody can see it: the pan flies off, the blender lands, the food jumps over, and it is
  said (`swapTo`). It waits until the tapping stops for a moment, and another dinner has to
  be clearly better (`stay`).
- **Dinner is told**: who eats what and what it is like (`TASTE`), and at the end everything
  that is shared, plate by plate (`sharing`).
- **Everything that was bought is somewhere.** With a big cart, food that found no place on a
  plate used to vanish. It is now in one bowl in front, counted and eaten (`rest`). One extra
  of a thing per dinner still goes on top (`extra`).
- **Tastes.** Each silly thing is liked by one or two of them (`likes`), always the same ones.
  The others pull a face, and in turn spit it across to one who does like it or gulp it down
  (`verdict`). So half of it is happy, and it is never luck.
- **More uh-oh** in the shop, for the buttons, at the pot and at the table (`odd`, `oddAgain`,
  `oddIn`, `biteOdd`, `blech`, `gulped`).
- **Gags** take about two thirds of the time. The trumpet is at the mouth, blows the others
  back and ends at the wrong end; after a trumpet, rubber duck or soap every later bite toots,
  squeaks or pops (`voice`). Up in the air they have legs, which kick.
- **Food from the sky** (`rainBegins`): a cloud with a face, whoever sleeps wakes up, they look
  up with open mouths and catch it in the air, what they catch is named, a rainbow, and good
  night again. It breaks off whatever is being said, so it is said at the moment it starts,
  and it can be done again as soon as they are asleep.
- **Oven**: too many cookies were three trays with balls of plain dough round the door. There
  are three racks now, and what does not fit comes out at the top of the door, looks like
  what it is, and piles up in front (`drawBaked`, `spill`). The same for the other baked things.

Measured in headless Chrome (simulated clock, stand-in voice): 121 suppers, up to 600 taps,
none stuck, none with food left, 77 to 299 s (the longest with a voice that starts 0.9 s late).
After 60 quick taps, remarks over a still screen came up to 3.7 s late in round seven, now at
most 1.8 s (once in 22 suppers), which is the limit, apart from the names of the dinners. 4,000 random carts of 3 to 140: bought = used +
on top + beside + bowl + silly every time, and what is said to be eaten adds up. Noises while
the voice speaks at most about -32 dBFS (0.3 s RMS), as before; the high point of a gag, when
nobody speaks, about -24 instead of -29. **Not checked:** how it sounds to an ear, their
Windows voices, a slow PC, a real phone.

### Next: decide by watching

- Is the fun of a spat-out sock worth the longer dinner (a turn with one takes about 6 s)?
- Counting a full cart into the pot still takes about a minute. Several kinds at a time?

## Round seven (2026-12-29) — a pan, a blender and a cold bowl

The owner likes that food is cooked in different ways, so not everything that is not baked
comes out of the hot pot any more. `how` in `RECIPES` says which; `VESSEL` says where it
stands and how big it is. The heap, the counting and the duck work the same on all of them.

- **Frying pan**: pancakes, omelet, burger, hot dog, tacos, fried rice, sandwich (toasted).
  It flips by itself; a tap flips it, quick taps higher. The side that is down gets brown.
- **Blender**: milkshake, and a new smoothie (milk and two fruits), since one dish was too
  few for it. It turns into the color of the dinner. A tap speeds it up.
- **Cold bowl**, on a board and with no flame: salad, fruit salad, sundae, sushi. Two spoons
  toss it.
- **Too much, or too fast**: what is flipped or tossed too high lands on somebody's head and
  is a hat until dinner is ready, and then it is eaten (`throwOne`, `hat`). An overfull or
  overfast blender lifts its lid and splats them (`splat`). None of it is luck: it takes
  over 40 foods, or four quick taps.
- They all still go by `phase` "cook", with `S.heat` from 0 to 1 for how far it is, also
  where nothing gets hot.

Measured like round six, 54 suppers, up to 400 taps: none stuck, nothing left over, 75 to
173 s. The new noises stay as far under the voice as the others. **Not checked:** the same
as in round six.

### Next: decide by watching

- Do the hats need more than a flip, say somebody throwing one back?
- Spaghetti, macaroni and rice still share the pot with the soups. Is that enough variety?

## Round six (2026-12-29) — for a child who presses every button thirty times

He plays almost only with the debug panel and roars with laughter at the growing duck.
The owner's list after watching round four. **This replaces anything below that disagrees
with it.**

**Keep** (the owner said so): tapping single foods off the shelves, which is good practice
with the mouse; the different ways of cooking; the sheep jumping at a burp; the giant duck;
the silly things; the look.

- **The screen that went yellow** was the duck. In the shop it burped when it was full, in
  the kitchen only when the floor was empty, so with food still coming it just grew: to 25
  times its size in rounds four and five. Its tummy now stretches less the fuller it is
  (`DUCK_HOLDS`), wherever it is: about 2.5 times its size at the most.
- **A recipe button is one dish.** The 60 x buttons are gone. +8 / +30 / +100 add less the
  more there is already (`ROOM`), at least 3. When there is enough on its way to the pot
  (`POT_HOLDS`), the rest rains on the eaters while it cooks. Every press is seen at once:
  a pop that climbs with quick presses, and they all look up or hop (`hey`).
- **Sound.** The browser's voice cannot be turned up, so everything else came down. Sounds
  at the same time share a budget (`share`, `BUDGET`), and all of them drop to `HUSH` while
  the voice speaks.
- **Not only burps.** Ordinary food takes turns: burp, hiccups, sneeze, rumbling tummy
  (`TURNS`), `GAG_MS` apart. A tummy full of one thing does what that does: beans are a
  rocket, ice cream shivers, popcorn pops, and the silly things do theirs (`nextGag`).
- **One sets off the others** (`domino`, `startle`, `thump`): the burp makes the sheep jump,
  hiccups are catching, a sneeze blows them aside and the cart along, they blow out whoever
  is on fire, the smell goes down the table, and a landing makes everything bounce, which
  drops food for the duck.
- **Three more silly things**: umbrella (up they go), trumpet (everybody dances), star
  (they glow, one after another, also in the dark at bedtime). **Not** the balloon, magnet
  and glow stick suggested below: small children really do swallow those, and here
  somebody would eat them for a laugh.
- **Dinner is eaten up.** Food on the side and extra dinners could stay behind, because only
  the first few got a turn. Now a turn is three or four bites (`CHEW_MS`), and what is left
  after everybody's turn they finish together (`finish`).

Measured in headless Chrome (real page, simulated clock, stand-in voice), 50 suppers with up
to 200 presses in the shop, at home, while cooking and while eating: none stuck, none with
food left, no "undefined", 73 to 174 s. Burps are about one in five of what comes out, at most 4 a
supper; one minute of pressing +100 used to give 41. With +100 pressed 40 times, or silly things 60
times, the effects while the voice speaks went from about -20 to -38 dBFS or lower (0.3 s
RMS, 90th percentile). Also run on the real clock with real clicks, shelves included.
**Not checked:** how loud their Windows voices are, how any of it sounds to an ear, a real
phone.

### Next: decide by watching

- Too quiet now? `LOUD`, `HUSH`. Duck big enough to be funny? `DUCK_HOLDS`, `DUCK_FULL`.
- Still too much with thirty presses? `ROOM`. Too many turns in a row? `GAG_MS`.

## Round five (2026-12-28) — piles that fall, and not always pancakes

Asked for after the child took to playing almost only with the debug panel, adding silly
numbers of things. **For now that is the intended way to play.** **This replaces anything
below that disagrees with it.**

- **Piles are real.** The shopping is the same Matter bodies in the shop and at home. What
  a button adds waits in `S.queue` and pours from the ceiling (`pour`) as fast as there is
  room. Walls nobody can see stand on the cart's own: `GUARD` high in the shop, up to the
  ceiling at home, where one in `LEAK` gets past for the duck. When the cart is full in the
  shop, the rest mostly waits and comes down at home. Tapping the pile makes it jump.
- **Food can be added at any time.** It used to vanish after the unloading. While mixing or
  cooking, the cart comes back with it (`moreFood`). From the countdown on, it rains on the
  dinner table, bounces off heads, and the eaters gobble it up (`rainOnTable`).
- **Why it was always pancakes:** a big cart has one of everything, so every recipe matched
  and pancakes use the most kinds. A random cart of 100 was pancakes 97% of the time.
  - `bestOf` now goes by the part of the shopping that is used up, and the cook would
    rather not repeat the last `HAD` dinners (`AGAIN`). A cart that is clearly for
    pancakes still makes pancakes, night after night.
  - **What is left over makes up to `FEAST` more dinners**, at half size beside the first.
  - +8 / +30 / +100 food buy for 1 / 3 / 4 recipes from a shuffled deck, not one of everything.
- **Ten recipes and ten foods more** (27 and 33): hamburger or cheeseburger, hot dog, tacos,
  sushi, fried rice, noodle soup, corn soup, chocolate cake, pumpkin pie, milkshake; corn,
  pumpkin, sausage, burger meat, tortilla, seaweed, chocolate, orange, grapes, watermelon.
  The guests are a sheep, a duck and a mushroom, so no lamb, chicken or mushrooms.
- The panel scrolls and keeps clear of the scene on an upright phone; big numbers first.

Measured in a browser, simulated clock, stand-in voice, min / median / max. None stuck, no
"undefined". The old version was run in the same harness:

| how it is played | runs | whole supper, s | before, s | pancakes first | before |
| --- | --- | --- | --- | --- | --- |
| never touched | 20 | 70 / 75 / 83 | 73 / 75 / 82 | 0 | 0 of 15 |
| +30 at home | 20 | 92 / 103 / 110 | 96 / 112 / 116 | 1 | 6 of 10 |
| +100 at home | 15 | 107 / 115 / 123 | 117 / 119 / 128 | 1 | 8 of 8 |
| +30, 20 times, at home | 6 | 172 / 175 / 180 | 183 / 187 / 194 | 0 | 5 of 5 |
| +30, 20 times, in the shop | 8 | 179 / 185 / 197 | | 2 | |
| +30, 10 times, while eating | 10 | 84 / 87 / 91 | ignored | 0 | |
| +30, 3 times in every phase, and 4 taps/s | 6 | 239 / 323 / 330 | | 1 | |

Of 600 added in the shop about 409 reach the pot; of 100, 56; 60 pizzas' worth makes 112
foods of 180. A step is usually under 4 ms at worst (a few spikes of 20 to 75 ms, with two
tabs running at once). **Not checked:** a real phone, the voice, the sounds.

### More food and recipes, if wanted

- Nothing new to draw: vegetable fried noodles, tomato soup, chocolate pancakes, banana bread.
- One new picture each: waffles, popsicles, donuts (dough, chocolate), burrito (tortilla,
  rice, beans), dumplings, cheese fondue, toast with jam, grilled corn, birthday cake.
- More silly things would do most for how it is played now, since each has its own reaction:
  a balloon (floats up with whoever eats it), a bell (rings in the tummy), glow stick, magnet.

### Next: decide by watching

- Is the food rain so good that nobody waits for dinner? `GOBBLE` and `GOBBLE_MS`.
- Are three towers at once too much to listen to? `FEAST`.
- If the panel stays the toy, should it be a proper one, with pictures instead of words?

## Round four (2026-12-28) — a new look for everybody, more from the oven

**This replaces anything below that disagrees with it.**

- **The look is "Soft sides", chosen by the owner** out of seven. Round three's eaters
  were in the uncanny valley. (A guess at why: shaded faces with real eyes and mouths,
  on animals with human arms and cutlery.) So: flat soft shapes from the side, a dot
  for an eye, a small mouth, no arms, no bibs, no cutlery. The mushroom's face is on
  its stalk. The six other looks are only in the history of `silly-supper-round-three`
  (05b3287).
- **The shop's sheep and duck are the ones at the table**: the same head is drawn in
  both places (`sheepHead`, `duckHead`). Change one and both change.
- **The sheep is on four legs again**: three walk, the fourth pushes.
- **More from the oven**: oatmeal cookies (oats, flour, egg), baked fish (fish, lemon)
  and baked potato (potato, cheese), with two new foods, oats and potato. `whole` food
  goes into the oven as it is instead of becoming batter. 14 of the 17 recipes
  (`DINNERS`) are on the shelves each trip, so there is still room for extras.
- The four newest recipes stand last in `RECIPES`, so a draw goes to an older dinner.

Measured like round three, 152 suppers, none stuck: never touched 72 / 75 / 82 s, a tap
a second 78 / 87 / 121, ten a second 102 / 113 / 124, +30 food twenty times 178 / 187 /
193. Of 40,000 random carts, 5% make something else than before, nearly all of them
carts that made no recipe and now make pie or baked fish. The built page was run in jsdom.
**Not checked:** a real browser or phone, and what the voices and sounds are like.

## Round three (2026-12-27) — feedback from the family, and a great deal of food

Round two's coherence greatly improved engagement. What the family
noticed: the color of the soup, the countdown, stirring, bubbling, counting, sensible
dinners whatever goes in, and the duck eating what falls are all liked, so **keep
those**. The kids repeat the narration. The 4-year-old found the debug panel and
loves adding ridiculous amounts of food. **This replaces anything below that
disagrees with it.**

- **Numbers** go into the hundreds and thousands. ("undefined" was `TENS` ending at
  fifty.) The big number now counts up as each food lands.
- **What is said** is in `SAY`: whole short sentences that can be said back, several
  for each thing, each used once before any comes again (`phrase`). Avoid "Mmm" and
  the like, which voices spell out. Repeats count: "A red tomato! Another red
  tomato! Now we have three red tomatoes!"
- **The voice.** They play on Windows PCs, where the default is Microsoft David, deep
  and flat; the code never chose one. `VOICES` ranks them by name: Edge's Natural
  voices, Google's in Chrome, then Zira. A network voice that errors, or says nothing
  for `VOICE_LATE_MS`, is dropped along with the other network voices, and the same
  line is said by one on the device. "next voice" in the debug panel plays each one
  and remembers the choice on that device.
- **The three eaters** are redrawn in `silly-supper-art.js`, with bibs, arms and
  cutlery. They lean over and open wide for a bite, chew with one cheek and then the
  other, bang the table during the countdown and nod off. Ears, feathers and the
  mushroom's cap trail behind. Every movement is an eased number on the guest.
- **The sheep** walks on its hind legs with both front legs on the handle: four limbs.
- **The oven bakes.** Pizza, cake and the new fruit pie (flour and fruit; an egg makes
  it a cake) have `bake`: a mixing bowl instead of the pot, a new `mix` phase, then
  the tray goes in and rises and browns behind the glass. Tapping makes it jump and
  speeds it up. The window is dark otherwise; the pot has a flame under it.
- The dinner gets smaller with each bite, and the plate ends up empty.

### Quantity

Overloading stays a secret in the debug panel (the owner's choice). It is all caused,
and all there in an ordinary supper, only too small to see:

- **Food for sixty pizzas is sixty pizzas** (`portions`): a tower that builds up while
  the camera backs away, shared out aloud ("The duck eats fifteen pizzas!"). The
  shares add up. Everybody moves up to make room for it.
- The pot heaps up, the lid sits on top of the heap, and it cooks down. The steeper
  the heap, the more rolls off (`SLIP`); the duck gets down from the table to eat it,
  so 60 of everything makes about 44 pizzas. Too much dough comes out round the oven
  door.
- A full cart is heavy: the sheep leans, sweats and slows (`HEAVY`, `DRAG`).
- Eaters swell. The duck, or whoever ate most, burps, as big as the meal was. Beans
  toot. Forty socks stink forty times.
- "We can make six pizzas!" counts only what has come to rest in the cart, not what is
  still in the air and may miss.

### Measured

Simulated clock, stand-in voice (1 s + 45 ms a letter); min / median / max. 152
suppers, none stuck, no "undefined":

| how it is played | runs | whole supper, s | round two, s | put in the pot |
| --- | --- | --- | --- | --- |
| never touched | 40 | 69 / 75 / 82 | 69 / 73 / 75 | 3 / 4 / 5 |
| random taps, 1/s | 30 | 75 / 91 / 114 | 76 / 82 / 91 | 5 / 12 / 15 |
| random taps, 4/s | 20 | 103 / 112 / 127 | 85 / 97 / 106 | 16 / 19 / 24 |
| random taps, 10/s | 20 | 99 / 111 / 121 | 86 / 97 / 105 | 16 / 20 / 21 |
| +30 food, 5 times, shop | 10 | 103 / 114 / 121 | 86 / 90 / 93 | 17 / 21 / 23 |
| +30 food, 5 times, kitchen | 10 | 126 / 128 / 135 | 108 / 110 / 110 | 153 / 155 / 155 |
| +30 food, 20 times, kitchen | 6 | 172 / 183 / 188 | 183 / 183 / 183 | 604 / 604 / 605 |
| 60 pizzas, 150 cakes, 300 spaghettis, 60 rice and beans | 16 | 87 to 109 | | 124 to 605 |

Mashing takes about 15 s longer, mostly the heavy cart. The voice choice was checked
against made-up voice lists (Windows alone, Chrome, Edge, Mac, none, offline, silent).

The numbers were made in Node, with the real Matter and a canvas library, because no
browser was at hand. **Not checked:** a real browser or phone, how any voice or sound
effect really sounds, and which voices their PCs have.

### Next: decide by watching

- Which voice? Is 0.92 the right speed for repeating (`u.rate`)?
- Is the heavy cart too slow (`DRAG`)?
- Do they find the mixing bowl as good to stir as the pot?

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
- Which reaction gets asked for again? Do more of those.
- Is the end calm enough to walk away from?

## Later

- More foods, asked for by the child. A guest who wants something ("The pig would
  like a banana!"), with no penalty for bringing a sock instead.
