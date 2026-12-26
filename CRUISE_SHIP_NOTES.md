# Cruise Ship — notes

Asked for by the owner's son (4.5), who knows maps and Google Earth well: "I want a
cruiser ship where a human goes to Japan." The owner added: ports, a globe or map
that shows the voyage, familiarity with city and country names, a small-world-like
welcome at each port, and that it plays itself without input.

## Round one (2026-12-26) — played, and "a hit" (2026-12-26)

`src/jsx/cruise-ship.jsx`, with the drawings in `cruise-ship-art.js` and the country
shapes in `cruise-ship-map.js` (`.js`, so App.jsx does not list them).

A traveler boards in Boston: "I want to go to Japan!" → the globe shows Japan and
runs back along the route to the ship → sail → welcome (place, local hello, tune,
dancing; traveler gets off) → next traveler, next country. The first wish is always
Japan; after that, the least visited port a decent sail away.

- **At sea**: hold a finger down and the ship follows it. Tap a country: it lights up
  and is named. Tap a port: named; tap it again within 5 s: sail there. 20 sights and
  passing sea animals can be tapped. The bubble top left repeats the wish and goes
  back to it. There is no wrong port: each has its welcome.
- **In port**: everything can be tapped and named. Tapping the ship leaves early.
- 23 ports. A port is one entry in `PORTS`; its pictures double as map icons.

### Caused, not scripted

- **Land blocks the ship.** Sea and land come from the map that is drawn, and routes
  are worked out on it (Dijkstra out from each port), so Boston to Japan goes through
  Panama and Barcelona to Sydney through Suez. `CHANNELS` opens straits the coarse
  map closes. Sea ice (`ICE_N`) closes the Arctic, or everything would go that way.
- **Night** in a port is the sun being behind the globe there. Night brings
  fireworks, and northern lights in Iceland.
- **The current** always pulls towards the port and runs fast near coasts, so random
  tapping cannot keep the ship at sea.

### Taken from Silly Supper's first play

Too much nonsense is not funny. So everything met belongs where it is met, everything
written is spoken, no line is cut off, the story waits for the voice, and effects are
loud (`LOUD`). When tapping fast, only the newest name waits its turn.

### Measured (simulated clock, stand-in voice of 1 s + 45 ms a letter; min / median / max)

From one traveler delivered to the next. All 506 routes between ports reach their
port. No run got stuck:

| how it is played | trips | whole trip, s | at sea, s | ports called at |
| --- | --- | --- | --- | --- |
| never touched | 46 | 38 / 50 / 57 | 16 / 29 / 36 | 1 |
| random taps, 1/s | 40 | 48 / 72 / 134 | 15 / 47 / 111 | 1 / 1 / 2 |
| random taps, 4/s | 40 | 47 / 74 / 148 | 27 / 56 / 130 | 1 / 1 / 2 |
| random taps, 10/s | 40 | 35 / 78 / 328 | 17 / 62 / 310 | 1 / 1 / 2 |
| a hand resting on the screen | 20 | 39 / 67 / 68 | 29 | 1 |
| 20 s of dragging, then hands off | 24 | 55 / 67 / 87 | 34 / 46 / 55 | 1 / 1 / 2 |
| dragging about all the time | 20 | 79 / 153 / 416 | 58 / 116 / 221 | 1 / 2 / 10 |

### Bugs the measuring found, so they are not reintroduced

- One tap on a port used to change course, so random tapping wandered from port to
  port for over ten minutes. Hence the second tap.
- Taps held the ship outside Gibraltar and the Gulf of Aden for ever. Hence `RACE`.
- Fiji and Russia cross the date line: `rings` unwraps them.

### Not checked

- The voice, tunes and effects have not been heard by anyone. The local hellos use a
  voice in that language if the device has one, otherwise an English voice reading a
  spelled-out version (`hi` in `PORTS`), which may sound wrong.
- The hellos, tunes and flags are from memory and the flags are simplified. Worth a
  look by somebody who knows them.
- Not on a real phone or tablet, where the globe's graphics cost is unknown. Upright,
  the port scenes leave a lot of sky and sea; the globe fills the screen well.
- Country names and borders are Natural Earth's, disputed ones included.

The Claude browser pane runs every page at about 2 frames a second while it is hidden,
an empty one too: do not read a frame rate from it.

## Next round: decide by watching

- **Ask him where the human should go next**, and what they do in Japan.
- Does he find holding a finger down to steer, or does he try to spin the globe?
- Is the welcome too short or too long? `DANCE_MS`. The voyage? `TRIP_S`.
- Are the hellos understandable on the device he uses?

## Later

- A passport with stamps, more travelers at once, spinning and zooming the globe,
  finding a country by name ("Where is Egypt?"), more ports.
