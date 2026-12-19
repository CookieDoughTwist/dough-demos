# Too Many Sheep — notes

## This round (2026-12-19) — every sheep gets over (v1)

Playtest verdict: a great success with small children. The one complaint was
the small sheep that never makes it. It was literally never: a weak sheep
cleared in its first try or two or failed for ever (70-90 attempts in two
minutes). The "progress is monotone" invariant did not hold, for two reasons:

- **The run-up was measured from the wrong place.** 65 px back from the foot of
  the fence is x = 334, already past the safe launch band, so every retry was a
  late launch into the post. The retreat now goes back to the sheep's own
  take-off spot *plus* `RUNUP_WANT`, when the lane allows. `retreatAt` also
  stops a retreat being cancelled before it has started moving.
- **Determination ran out below the cliff.** 1.5x speed through a coupling of
  0.18 is worth 9%, and the weakest sheep (power 0.67) needs about 20%. Each
  failed attempt now also adds `EFFORT_STEP` (0.03) to its jump, up to
  `EFFORT_FULL` (1.05, a proper jump), given back on clearing.

Also: a scramble on the near side that falls back counts as a failed attempt,
and the scene does not fall asleep while a sheep is still trying.

`EFFORT_STEP` is the knob for how long the bumbling lasts: lower = more tries.

Measured by stepping the real scene in the browser with a simulated clock
(`window.__sheep.step`, new on the dev hook):

| solo sheep, seconds to clear | before (12 each, 120 s limit) | after (40 each) |
| --- | --- | --- |
| tiny, power 0.67 (worst case) | 0 of 12 ever | 40 of 40, median 12.5, max 18.1 |
| normal, power 0.67 | 0 of 12 ever | 40 of 40, median 9.8, max 14.6 |
| all four sizes x five powers | - | 800 of 800 |

Tap, then hands off. 30 runs each; "stranded" = somebody still short of the
fence 120 s after the last tap, drain = last tap to last sheep over:

| taps | stranded before | stranded after | farmer before / after | drain after, median / max |
| --- | --- | --- | --- | --- |
| 1/s for 10 s | 6 | 0 | 0 / 0 | 1.0 / 6.4 s |
| 2/s for 10 s | 1 | 0 | 0 / 0 | 1.5 / 11.5 s |
| 2.5/s for 36 s | 7 | 0 | 11 / 8 | 13.1 / 45.1 s |
| 3/s for 20 s | 7 | 0 | 3 / 2 | 15.4 / 34 s |
| 4.5/s for 4 s | 5 | 0 | 2 / 0 | 14.2 / 21 s |
| 4.5/s for 20 s | 1 | 0 | 21 / 24 | 58.2 / 64.7 s |
| 10/s for 10 s | 3 | 0 | 25 / 14 | 63 / 71.1 s |

The last two leave a field full of sheep, so a minute is the whole crowd
draining, not one sheep struggling. Side effect to watch: a 10/s palm slam
brings the farmer about half the time now, not most of it. Debug Pile-up is
unchanged (9-10 of 15 over, farmer at 1.6-1.7 s).

**Spoken numbers are American style now**: "one hundred thirteen", no "and"
(the 2026-11-27 entry below describes the old British wording).

### Next game: Duck Lift (idea, nothing built)

Wanted: mouse-cursor precision practice and a simple Zoombinis-like pipeline —
click things in order, watch bodies respond. Decided against bolting it onto the
sheep: that toy works because a tap *anywhere* counts.

**A canal lock for ducks.** Ducks tumble into a low tub; their pond is up on a
ledge. Click the tap: water rises and the ducks float up. Click the gate: they
wash out along the ledge and slide into the pond. Click the plug: the tub
drains for the next batch.

- The order is enforced by water, not by a rule. Gate before tap: nothing, the
  ducks are at the bottom. Plug left out: the tub never fills. Tap left on: it
  overflows and ducks go everywhere. Wrong orders are gags, never failures.
- Precision: three targets, starting huge and shrinking a little per batch,
  with a fat invisible hit margin. Clicks only; no dragging.
- Round one: one tub, three targets, about five ducks. Water is a level number
  with inflow and outflow; buoyancy is a force from submerged depth.
- Later: a second tub up the hill (a longer sequence), a crank to hold, then the
  Zoombinis part — ducks in hats and a pond that wants only some of them.

Runners-up: *penguin cannon* (load, aim, light the fuse; big payoff, but the
order is a rule rather than physics) and *muddy pig wash* (hose, soap, fan; the
charm is in the art, and little is simulated).

## Earlier round (2026-11-27) — space bar, and the voice measured properly

**Space is a tap.** `keydown` on the window, one sheep per press, same
`triggerSheep()` call the pointer path uses now that the spawn is split out of
`tapAt()`. It `preventDefault()`s (or the page scrolls), bails out when a
button, link or field has focus (a focused button already treats space as a
click, and the debug panel is all buttons), and **drops auto-repeat**: holding
the bar down would spawn at the OS repeat rate, which is a tap rate nobody
chose. A press puffs a little dust at the gate, because the sheep it spawns is
still off stage for ~45 ms and the press needs to land visibly. Listener is on
`window`, not the canvas, which is not focusable.

Measured, Chromium in the preview pane: one press, one sheep (8 presses → 8
sheep); 5 synthetic `repeat: true` events → 0 sheep, 3 more with `repeat:
false` → 3 sheep; `window.scrollY` stays 0.

**The count voice was already doing both things asked of it**, since the
2026-11-18 round: `toWords()` says the real current number however big, and
every crossing cancels the line and starts the new number — with the mandatory
`SPEAK_FLOOR = 220 ms`, below which a restart produces silence rather than a
stutter, so a crossing inside the floor holds the request and the *then*
current number is spoken when the floor expires. Re-measured this round, 8
crossings: 8 utterances, correct numbers, in order, 6 of 8 reached `onstart`.
The two that were dropped were requested 251 ms and 233 ms after the previous
one — i.e. legal under the floor, and still swallowed by Chromium.

So the gap is audibility, not correctness, and the fix is still item 2 below
(recorded clips through the `AudioContext`, where a re-trigger is exact and
free). Nothing else from the previous round's list was done this round.

### The floor is not the thing (measured 2026-11-27)

Driven again in Chromium with `speechSynthesis.speak` wrapped to log the text,
the request time and `onstart`. At a play-like rate — one tap, eight space
presses, crossings 517–1982 ms apart — the voice is **9 of 9: one through
nine, in order, every one audible**, `onstart` landing 21–412 ms after the
request. The same run confirmed the space bar: 5 synthetic `repeat: true`
events spawned nothing, a press with a button focused left `defaultPrevented`
false, and `scrollY` stayed 0.

Then the swallow was isolated from the toy, cancel-and-speak driven directly:

- **A single re-trigger never fails.** Speak a line, wait for its `onstart`,
  then cancel and speak the next at 60 / 100 / 150 / 200 / 260 / 320 / 400 /
  500 ms after that start: 8 of 8 started. So the 2026-11-18 reading of a
  ~130 ms floor on *one* restart does not reproduce, and `SPEAK_FLOOR` is
  guarding against something that is not there.
- **A sustained chain fails about half the time, at any gap.** Ten lines, each
  cancelling the last: gap 250 ms → 5 started, 300 → 5, 400 → 6, 600 → 9.
  Raising the floor to 600 ms would buy reliability at the cost of the voice
  running a second behind a fast count, which is the wrong trade for a flow
  meter.
- **No cancel strategy moves it.** `cancel(); speak()` in one task, `cancel()`
  then `speak()` 40 ms later, and `cancel()` then waiting for the previous
  utterance's `end`/`error` before speaking all produce the *byte-identical*
  pattern at gap 250: `+..+..++.+`. Deterministic, and not about how the
  restart is issued — it is Chromium's engine refusing to start while it is
  tearing the previous line down.
- **Speaking faster helps a little**, consistent with that: rate 2.5 at gap
  250 ms gets 7 of 10 where rate 1 gets 5.

Conclusion: `SPEAK_FLOOR` cannot fix this and is not what is saving the normal
case — normal play simply never reaches the chain rate. The number is right
every time; only mashing loses lines, and only recorded clips (item 2) fix
that, where a re-trigger is a buffer source and cannot be refused. Leave the
floor where it is as a tunable.

`toWords()` checked against the extracted function for 0–1,000,000: correct
throughout, including "one hundred and thirteen" and "nine hundred and
ninety-nine thousand nine hundred and ninety-nine". Two cosmetic quirks, both
unreachable in play: 1001 says "one thousand one" rather than "one thousand
and one", and 1,000,000 falls back to the digits.

## Previous round (2026-11-18) — the implementation round

Everything in the round plan below is now in the demo except capsule bodies
(6.1), which keep their own round. Measured numbers are at the end; where a
measurement contradicted the plan, the measurement won and the plan's version
is kept as a tunable set to off.

**Stage.** Sheep spawn off-screen at `x = -35` and walk in, so the backlog is a
visible queue rather than a number in a closure. Taps are popcorn now:
`SPAWN_GAP_MS = 0` spawns on the tap, stacking each arrival `2.1r` above the
last one still standing at the gate, and the column avalanches into the lane.
The meter is still there above zero. The barn door is occlusion, not a fade:
the doorway is an open hole, the sheep is clipped to it and darkened by how far
in it is, and the X braces are gone because a sheep drawn over them read as
standing in front of a shut door. A sheep arriving too fast overshoots the door
and trots back, and the door light comes up with the count.

**Voice.** `toWords()` says the real number, however big; `COUNT_SANE` and the
wrong-numbers joke are off; the red wobbling count is gone, leaving a plain
number with a small kick as it lands. The fence's lean is the alarm instead.

**Sheep.** Per-sheep `power` and `launchX` rolled at spawn, jump impulse
coupled to actual speed at launch, determination (`s.speed *= 1.09` per failed
attempt, capped at 1.5x, given back on clearing), a bounded trot-back done with
`applyForce`, right-of-way braking from a one-line look-ahead, and the lame
sheep — which is **not** a separate creature with its own dice roll. It is the
low tail of the power distribution: roll under the measured cliff and you limp,
bumble, and have to work up to it. One mechanism, so bumbler frequency is
`POWER_SIGMA` and nothing else.

**Launching off each other.** The `canLaunch` height gate is gone. One
predicate, `sense()`, returns footing (real engine contacts, so the rail
counts), clear air in the launch arc, crowding, the support body and the sheep
ahead; `penned()` is derived from it. Top of a heap: footing and air, so it
launches. Buried: footing but no air, so it stays. A pile-up therefore sheds
sheep over the fence out of its own top while its bottom compacts into a jam —
measured at 9-10 of 15 before the farmer arrives. The launch pays a reaction
kick into whatever it pushed off.

**Fence strain** is wound by what the sheep actually do to it: impulses for
sharp hits, plus a per-step term for sheep leaning on it, because
`collisionStart` fires once and never sees a heap leaning. It unwinds at 1.5% a
step, so backing away really does relieve it. A fully wound fence bursts
without waiting out the farmer's 3.1 s cue (but never before his line).
`JAM_TOTAL` is retired to 0.

### Where the plan was wrong, and what the measurement said instead

- **`SPEAK_GAP` to 0 does not produce a stutter — it produces silence.** A
  restart less than ~130 ms after the last one usually never reaches `onstart`:
  100% silent at 40 ms, 75% at 60, 58% at 80, 50% at 100, 25% at 130, 0% at
  170. So the floor the plan allowed for is mandatory, and it is implemented as
  a *trailing* throttle: a crossing inside the floor is not dropped, it leaves
  the request standing and the *then* current number is spoken the moment the
  floor expires. Mashing therefore stutters newest-numbers at the floor rate
  instead of going quiet. `SPEAK_FLOOR` is 220 ms.
  In real play it is still lossy: at 4 taps/s, 26 crossings produced 26
  utterances but only 15 reached `onstart`. Correct numbers, in order, about
  half of them audible. Raising the floor from 170 to 220 barely moved it, so
  this is Chromium dropping cancelled-and-restarted utterances, not a gap
  problem. **The recorded-clip fallback is the real answer and this round did
  not build it.** Not tested on the iPad at all.
- **A 1-in-7 lame sheep and a 4-5/s clear-rate cannot coexist.** Each lame
  sheep blocks the lane for seconds; at 1 in 7 arriving every 3.6 s the lane is
  blocked essentially always. Hence lameness as the low tail rather than a
  roll, at about 3% of sheep under the cliff.
- **`JUMP_SPEED_COUPLING` at 0.35 swallowed everything**, exactly as feared:
  a sheep merely slowed by traffic came up short, 58% of jumps failed and the
  lane never recovered. At 0.18 the lane has to be genuinely bad, or the sheep
  already weak, before it costs the fence. Failure rate then 15%.
- **Two things the plan did not have, and the toy gridlocks without them.**
  `MIN_LAUNCH_SPEED` (a sheep that has braked to a shuffle baulks rather than
  attempting a hopeless jump — without it every sheep in a queue fails, so the
  queue can never serve anybody) and `BAULK_MS` (but it will not baulk for
  ever: after 1.7 s at the line it has a go anyway, probably muffs it, and
  feeds the heap — which is a ramp). Together they are the progress guarantee.
- **Stalled-and-penned was not enough once sheep queue politely.** A line of
  sheep waiting behind one bad jumper is stalled and technically penned within
  half a second, and the farmer was arriving after sixteen sheep of calm play.
  A sheep now counts towards the jam only once its wriggle has already failed
  (`stuckFor > WRIGGLE_MS`) — it has had a go and is still there.
- **The following distance *is* the service rate.** Sheep run at one body plus
  `BRAKE_GAP`, so the fence clears roughly `RUN_SPEED / (2r + gap)` a second.
  At 54 px that was 2.8/s, below a small child's tap rate; it is 22 px now.
- **Late launches are what jam the fence.** A sheep that fails right at the
  post is pinned there — it cannot retreat for the queue behind it and cannot
  jump for the sheep climbing over it, and that one sheep is what turns a busy
  lane into a jam. The measured safe band is lopsided (about -95 px early to
  +32 px late), so `launchX` is lopsided too.
- **A bug worth remembering:** `JAM_TOTAL = 0` meaning "off" made
  `S.sheep.length >= JAM_TOTAL` always true, so the farmer arrived instantly on
  an empty field. Every "0 = off" tunable needs its guard.

### Measured, in Chromium on a desktop (not the iPad)

| what | number |
| --- | --- |
| speech restart latency | 21 ms min, 25-90 ms median, 175 ms max |
| speech silence floor | <130 ms between restarts is mostly silent; 0% silent at 170 ms uniform |
| spoken number length | ~0.4 s (one word) to ~1.5 s audible; `onend` lags ~0.8 s past the last word |
| voice under real play | 4 taps/s: 26 crossings, 26 utterances, 15 audible |
| cancel storm | 300 cancels at 12 ms swallows an utterance or two; recovers within ~1 s, not permanently wedged |
| jump failure cliff (power) | clears at 0.80, knife-edge at 0.78, fails at 0.72. Scuffs the rail from ~0.87 down |
| jump failure cliff (launchX) | safe -95..+32 px; +45 lands on the rail, +60 clouts the post; -130 fails early |
| old `SHORT_JUMP` (power 0.88) | never actually failed solo — it scuffed and got over |
| fence clear-rate, before this round | ~4.5/s, collapsing to ~1.1-1.6/s between 4.5 and 5/s |
| fence clear-rate, after | ~3/s clean, marginal at 3.5/s, collapses at 4.5/s |
| vanilla failure rate | 15% of attempts; 34 of 40 sheep clear first go, max 3 attempts, none failed to clear given space |
| time to farmer, 2.5 taps/s | no jam in 36 s, count 84, peak strain 0.2 |
| time to farmer, 4.5 taps/s | 11.5 s, count 18-23 (one run went 18 s without jamming) |
| time to farmer, palm slam (10/s) | 7.5 s, count 14 |
| recovery when you stop | 4 s at 4.5/s leaves 15 sheep; no farmer, drains to 2 and the count goes 4 -> 16 |
| heap shedding (debug Pile-up) | 9-10 of 15 sheep get over before the farmer, at 1.67 s |
| frame time | 60 fps with 47 sheep and during a Pile-up |
| tap to sheep visible | 35-54 ms, median 47 |

### Next round

1. **The clear-rate is ~3/s and should be 4-5.** This is the one target this
   round missed. Calm play (2.5/s) climbs for ever and mashing jams, so the toy
   is playable, but the band is narrower than intended. The cost is failures
   blocking the lane, not spacing: each one holds the lane about a second.
   Either make a failure cheaper to recover from, or make the lane wider at the
   fence (a second jumping lane is a bigger idea, but worth thinking about).
2. **Recorded number clips.** The voice is the flow meter and half of it is
   inaudible at speed. ~30 clips through the existing `AudioContext`, where
   re-triggering is exact and free. Also: test on the actual iPad, which this
   round could not do.
3. **Capsule bodies** (6.1), still their own round, and still the biggest
   amplifier of the thing the player finds funniest.
4. `MAX_SHEEP = 70` still counts the off-screen lane. Low stakes, still unfixed.
5. The jam threshold is now "three sheep whose wriggle has failed". Watch
   whether that reads as fair when playing, or whether it wants to be four.

### Debug panel

Now closed by default (it sits where a small child's hand lands). `Lame` forces
a low-power sheep and `Slow lane` fills the run-up, so the two behaviours that
are otherwise luck can be watched on demand.

## Earlier round (2026-11-17)

**The count is no longer capped.** `JAM_COUNT` was 16: hitting sixteen sheep
summoned the farmer on its own, pile-up or no pile-up. It is now `0`, which
means "never" — only a real jam ends a round. Set it above zero to bring the
number cap back.

**Second, quieter cap: rail-sitters never left.** A sheep that caught the rail
lodged there permanently — it is past `beforeFence`, so it never re-jumps, and
too high for `canLaunch`, so it never runs. Each one counted as wedged for
ever, so three of them anywhere in a long calm session tripped the farmer even
with an empty field. Sheep now *fight to get out*: after `WRIGGLE_MS` stalled,
a sheep checks whether it is `penned()` — anything on top of it, or more than
one neighbour pressed against it. Free sheep scramble forwards and over
(velocity, a real hop). Penned sheep get `applyForce` instead, which respects
the weight and the contacts, so they squirm and stay put. The pile-up survives
because a heap is mutually penned; a lone sheep on the rail lets itself out.

Measured after the change:

| scenario | before | after |
| --- | --- | --- |
| calm taps, ~2/sec | farmer at 16 | counted to 113, no reset, nothing stuck |
| mashing | farmer | farmer at 2.7s (20 on screen) |
| debug Pile-up | — | farmer at 6.9s, from 3 genuinely wedged sheep |

Checking only what was *above* a sheep was not enough: a sheep at the front of
a heap has clear air over its head and hopped away, unpacking the pile-up from
the front. Counting close neighbours in any direction is what holds the heap
together.

**Debug panel**, top-right, collapsible: Sheep / Giant / Tiny / Cow / Giant cow
spawn a forced creature, Short jump forces a rail-catcher, +10 queues a wave,
Pile-up dumps fifteen sheep onto the fence, Farmer / Burst / Sleep / Reset jump
the phase machine, Count 97 tests big numbers. They poke the live scene through
a ref (`apiRef`) the effect publishes; `spawnSheep(now, forced)` takes
`{ kind, scale, x, y, forceShort }` and falls back to the ordinary random sheep
when `forced` is omitted, so normal play is unchanged.

## Next round: making it feel physical

The sheep are *already* independent agents — each is its own rigid body with
its own run speed, its own decision to jump when it reaches `JUMP_X`, its own
roll against `SHORT_JUMP_CHANCE`. Nobody scripts the pile-up; it already
emerges. What is missing is not agency, it is **bodies and perception**. In
rough order of payoff per unit of work:

1. **They see nothing.** A sheep decides to jump from its own `x` alone — it
   never looks at the sheep in front of it. Real jams come from reaction. Give
   each sheep a one-line look-ahead (nearest sheep in a short cone in front):
   brake behind it, and *baulk* at the fence when the landing is occupied —
   skid, trot back a few pixels, have another go. Queues then form because
   sheep decide to queue, and the heap is the result of fifteen small refusals
   rather than of collision geometry. This is the single biggest change.

2. **They are circles.** A circle is the one shape that cannot wedge: it rolls,
   it has no back to land on and no neck to hook over a rail. Replace the body
   with a two-circle compound (chest + rump) or a capsule, and sheep can lie
   across the rail, nose-dive, and stack in shapes that are not round. Roughly
   2x the bodies — still nothing at 20–70.

3. **The fence breaks on a timer.** `doBurst` fires 3.1s after the farmer
   arrives. Accumulate strain from actual collision impulses on the rail and
   break it when strain crosses a threshold — then the sheep break the fence,
   and a giant sheep at speed breaks it faster than ten lambs leaning on it.
   (`S.strain` already exists; it is driven by a count, not by force.)

4. **Legs are a drawing.** Locomotion is `setVelocity` re-applied every frame,
   which is why shoving feels like a conveyor belt. Drive it from the leg
   cycle instead — an impulse per stride, `applyForce` — and a buried sheep
   physically cannot push off, which is the same rule `penned()` approximates
   today, but emergent instead of tested for.

5. **Wool is soft.** Not worth real soft bodies at this count. Cheaper: drive
   the draw-time squash from actual contact normals rather than from speed, and
   draw at a radius slightly larger than the body so sheep visually
   interpenetrate. Reads as squeeze for about six lines.

6. **Weight classes.** `density` is constant, so a cow is just a big sheep.
   Make the cow heavy enough to be a genuine roadblock and the lamb light
   enough to be shoved aside.

7. **Panic.** One shared scalar, raised when the farmer appears, feeding speed
   and jump variance. Cheap, and crowd panic is funny.

If 1, 2 and 3 land, the `stuckCount >= JAM_STUCK` heuristic can probably go
away entirely: "a jam" becomes "N sheep making no forward progress", which is
the thing itself rather than a proxy for it.


## Round plan — agreed in a discussion session (2026-11-17/18)

No code changed this session. The list above stays as the standing backlog;
items 1, 2 and 3 of it are folded into the plan here.

**The headline from playtesting: the bumbling is the product.** A three-year-old
finds sheep falling over funny on its own — no build-up, no burst, no count
needed. So the ranking rule for everything below is *how much more bumbling
does this produce, and how much more legible is each bumble*. The
build-up / farmer / burst cycle is the frame around the joke, not the joke.

The three asks are one idea from three sides: **the toy is a queue, and
everything should display or cause the queue rather than annotate it.** Sheep
arrive at a rate the player sets, the fence serves them at a rate the fence
sets, and when arrival beats service the backlog has to go somewhere. Today the
backlog is invisible (`S.pending` is a number in a closure) and the
consequences are announced by proxies: a red counter, wrong numbers,
`JAM_TOTAL`.

### 1. The count is a count; the fence is the alarm

Drop the red/wobble state and the wrong numbers. With `JAM_COUNT = 0` the
number causes nothing, so a big number dressed as an emergency is a lie — the
toy promises an escalation that the count no longer drives. The honest alarm is
already drawn: `drawFence()` leans by `S.strain`. Drive `S.strain` from real
collision impulses on the rail (backlog item 3) and the lean becomes the danger
display, with creak volume as its sound. Calm play: upright fence, count climbs
for ever. Mashing: visible lean, creaking, then it goes.

- `COUNT_SANE` stays as a tunable set to `0` = never (same treatment `JAM_COUNT`
  got), so the wrong-numbers joke can be switched back on.
- `JAM_TOTAL = 20` is the same sin as `JAM_COUNT` and needs the same fix: it
  summons the farmer for a number, not for a jam. It also breaks under ask 2 —
  sheep walking in from off-screen count towards `S.sheep.length` while nothing
  is wrong. Retire it to `0` once strain drives the burst.

### 2. The stutter is the flow meter

**Decided: always speak the full, correct number, and let every crossing cancel
and restart the line.** "F-f-f-f-forty-seven" is the joke, and it is not a
degradation — it is the honest read-out of the queue, in audio:

- numbers completing cleanly = arrival rate at or under the fence's service rate
- stuttering = over-driving the fence, pile-up coming
- one long clean number after a stutter = the field has drained

Which retires last round's open question about a numeric flow readout. The play
field keeps the one big count and nothing else; the voice is the flow display,
and a child can read it without reading. Better still, the cadence that keeps
the voice intelligible is roughly the cadence that keeps the fence clear, so
"find the rhythm" is a real, learnable skill with an audible reward — and
nothing is lost by failing at it.

So the mechanism is mostly *already there* and wants un-suppressing:

- `say()` already calls `ss.cancel()` before each line. Keep it.
- `SPEAK_GAP = 170` is what has to go (to `0`, kept as a tunable): today it
  returns early without speaking, so fast crossings are silent rather than
  stuttering.
- Drop the decade-dropping and the auctioneer rate from last round's plan. Not
  needed; full numbers every time.
- `toWords(n)` is still needed, since `NUMS` stops at 15 and `WILD` goes away.
- `COUNT_SHOUT_EVERY` stays as emphasis only (every tenth louder and higher).

**Measure this first, before building on it.** The stutter is a browser
side-effect, not a guaranteed API behaviour, and three things could spoil it:

1. `cancel()` immediately followed by `speak()` is flaky in Chrome — it can
   leave the synth wedged so later `speak()` calls are ignored. Needs a run of
   a few hundred cancels to see.
2. There is a start-up latency of maybe 50-150 ms before audio. Below some
   interval the restart produces *silence*, not a plosive. Find that floor; if
   it is high, the fix is a floor on cancelling (let an utterance that started
   under N ms ago finish) and the stutter then has a natural top speed.
3. iOS Safari is worse on both counts. Test on the actual iPad before trusting
   it.

Instrument with `onstart` / `onend` / `onerror` and log the interval between
`speak()` and `onstart`, plus how many utterances reach `onend`. Fallback if
the API will not cooperate: about 30 recorded clips (one to twenty, the tens,
"hundred") played through the existing `AudioContext`, where re-triggering is
exact and free. That is the eventual destination anyway.

### 3. Walk in from off-screen, walk into the barn

More stage to bumble on, and the backlog becomes physical.

- Spawn at about `x = -35` so the leading edge is on screen within ~0.1 s — the
  tap puff and the bleat already cover the gap, but keep the invisible period
  under ~250 ms or the toy feels slow to a three-year-old.
- Better than metering: spawn a queued sheep *behind whatever is already in the
  lane* (leftmost sheep minus a body), and let geometry do the spacing instead
  of `SPAWN_GAP_MS`. Backlog then reads as a line of sheep walking in. Keep the
  gap constant as a floor so two sheep never share a point.
- Arithmetic behind that, from the constants (confirm in the browser): run speed
  4.6 px/step = 276 px/s, so spacing at `SPAWN_GAP_MS` 165 is **45.5 px** and at
  `SPAWN_GAP_MIN` 95 is **26.2 px**, against a sheep diameter of **46 px**. The
  default meter already spawns sheep exactly bumper to bumper and the
  queue-driven speed-up packs them at 57% of a body — physically impossible, so
  they must collide. The spawn meter is not a safety valve; it is the jam's
  cause. In-rate therefore tops out near 6/s, 10.5/s mashing. **Measure the
  fence's clear-rate** — that ratio is the whole game.
- The ground body is `VW * 3` wide and centred, so it already spans about
  -960..1920; no change needed. Add a low cull (`x < -600`) for safety, since
  the despawn guard only has an upper bound today.
- Barn: the door is already drawn at roughly x 744..848. Replace the
  `alpha -= 0.055` fade with **occlusion** — draw barn wall, draw the dark
  doorway, draw the sheep clipped to the doorway rect, then the facade in front.
  The sheep walks in and is hidden by the building, which is the real cause of
  it disappearing.
- Free gag that falls out of this: a sheep going too fast (a giant, or one
  launched by the burst) **overshoots the door**, then turns round and trots
  back to it. Today it is culled at `x > VW + 300` and nobody sees the mistake.
- Free charm: door light brightening with the count; sheep bunching politely at
  the door. No false farmer risk — stuck detection stops at `FENCE_X + 150`
  (620), the door is at 782.

### 4. Varied sheep, and the lame one

Move variation off the per-jump dice roll and onto the sheep, so the bad
jumpers are consistently the same individuals and the player learns to
recognise them.

- Per-sheep traits at spawn: `power` (centre 1.0, sigma ~0.08, fat low tail),
  `launchX` (`JUMP_X` plus or minus ~18 px — jumping early lands you on the
  rail, late puts you into the post, which is the actual cause of a short jump),
  per-sheep re-jump delay, and later `boldness` for the look-ahead in backlog
  item 1. `SHORT_JUMP_CHANCE` then becomes the low tail of the distribution
  rather than a special case.
- **Jump impulse scales with run speed at launch** (`JUMP_SPEED_COUPLING`, 0 =
  today, start ~0.35). One change, several consequences: a crowded lane is a
  slow lane, a slow sheep comes up short, short sheep block the lane — the
  pile-up becomes self-reinforcing. Watch for the cascade swallowing the long
  calm climb; that coefficient is the knob.
- **The lame sheep, without a claw-machine counter.** Each failed attempt, it
  backs up further for a longer run-up, so it is faster at launch and
  eventually genuinely clears — guaranteed payoff, caused by run-up distance
  rather than by a hidden count. And when the field is busy it *cannot* back up,
  so it stays wedged and plugs the lane. Harmless alone, a cork when busy.
  - For lame sheep the `WRIGGLE_MS` escape becomes the trot-back rather than a
    hop, so the two mechanisms do not fight.
  - Keep a `LAME_TRIES_TO_CLEAR` tunable at `0` = off, so the counter version
    can come back.
  - A cheer when it finally gets over. It counts as one sheep however many tries.
  - **Not rare.** Bumbling is the product, so this is not a `SURPRISE_CHANCE`
    creature — start around 1 in 7 and tune by playing. It still gets a debug
    button (`Lame`), plus one that forces a slow lane.

**Visual indicator: no badge on the body, mark the state instead.**
The behaviour is already the clearest possible tell, and it is funnier than a
label: the limp (asymmetric `legPhase` amplitude) reads while it runs, and a
sheep *trotting backwards* to line up another go is unmistakable even to a
three-year-old. A bandage or a patch pre-announces the failure before it
happens, which spoils the surprise, costs the comic beat of a sheep that looked
ordinary face-planting into the rail, and adds a second meaning to wool colour
that the cow already owns. Do the bumble, not the badge.

What *is* worth drawing is state, which the toy already does — the `#ffd36b`
stuck halo. Extend that vocabulary rather than the breed vocabulary: a dust
puff on the trot-back, ears back and a determined squash while reversing, wide
eyes on impact. All of it disappears the moment the sheep clears, which is the
point: the player is reading a situation, not an identity.

### 5. Recoverability: a jam is sheep that *cannot* get out

The ask is that a few bumblers should normally resolve themselves if the player
stops tapping. That is a tuning property, and one test is in the way of it:
`JAM_STUCK = 3` counts sheep that are *slow*, and a lame sheep trotting back
for another run-up is slow while being in no trouble at all. Three bumblers
anywhere summon the farmer mid-recovery, and the "be patient and it sorts
itself out" lesson never lands.

The fix needs no new machinery — `penned()` already exists and already
distinguishes the two cases. **Count a sheep towards the jam only if it is both
stalled and penned.** A lone sheep straddling the rail, or a lame one reversing
with clear space behind it, is then not a jam, because it is not one: it is
about to get out. A mutually-penned heap still is.

This pairs with the impulse-driven strain in section 1: a recovering pile is
backing *away* from the rail, so real strain decays while a count-based proxy
keeps climbing. Strain decay rate becomes the patience window, and it is
honest.

Ship sections 4 and 5 together, or raise `JAM_STUCK` as an interim — section 4
alone makes the farmer trigger-happy.

### 6. Amplifying the bumble (new, from playtesting)

Ranked by comedy per line of code:

1. **Capsule or two-circle bodies** (backlog item 2) — promoted. A circle is
   the one shape that cannot look foolish: no back to land on, no neck to hook
   over a rail, no stupid angle to be stuck at. This is the single biggest
   amplifier of the thing the player already finds funniest, and it roughly
   doubles the body count, which is nothing at 20-70.
2. **Reaction faces.** Scale the eye white by `squash`, flop the ears on
   impact. One extra draw state, enormous payoff at three years old.
3. **A catalogue of distinct failure modes**, so the bumbling has variety and
   not just volume: straddles the rail (exists), lands on another sheep
   (incidental), face-plants into the rail from jumping early, clouts the post
   from jumping late, gets shoved mid-run and launches sideways, rolls
   backwards down the heap, clears the fence and lands on a sheep standing past
   it, overshoots the barn door and trots back. Most of these fall out of
   `launchX` jitter and capsule bodies for free.
4. **Dust puffs** on landing, on the trot-back, on a bonk.
5. **More bleat variety** on collisions; a whoop for a mid-air collision.

The no-fail promise stands: nothing punishes the player, and every bumble
resolves if left alone.


### 7. The retreating sheep must not loop

**Correction to section 4 first.** "Backs up for a longer run-up, so it is
faster at launch" does not work as written. Locomotion is
`setVelocity(x = lerp(toward s.speed))` re-applied every frame, so a sheep
reaches `s.speed` in roughly 20 frames — about 65 px — and then saturates.
Distance beyond ~100 px buys nothing at all. So a retreat gets a sheep back to
*full* speed, which matters when it is stalled 30 px short of `JUMP_X`, but it
cannot make a sheep faster than `s.speed`, and a lame sheep that failed at full
speed would fail identically for ever. The escalation has to live in `s.speed`
itself:

- **Determination.** Each failed attempt, `s.speed *= 1.06`, capped at ~1.35x,
  decaying back once it clears. With the speed-to-jump coupling this converts
  straight into jump height, so attempt one fails and attempt five clears. A
  sheep with a low `power` roll needs more determination and therefore takes
  longer and is funnier. It is also visible — the sheep is plainly running at it
  harder each time — and a sheep that overcooks it clouts the post, which is
  another gag rather than a bug.
- **Run-up need is saturating and bounded**: a sheep wants about 100 px of clear
  lane, takes `min(wanted, available)`, and never reverses further than the
  first thing it touches. No unbounded escalation anywhere.

**The invariant to implement and test against: progress is monotone.** Every
failed attempt must strictly improve the next one — more determination, or a
thinner heap. There must be no state in which a sheep's prospects get worse
over time. If that holds, every sheep clears in a bounded number of attempts
given space, and "given space" is the player's to grant by stopping.

Three mechanisms keep the two-sheep case out of a loop:

1. **Right of way.** A retreating sheep yields to nothing; a running sheep
   brakes for a retreating one ahead. This is the look-ahead from backlog item
   1, and it is socially legible — sheep queue behind the one setting up,
   because sheep do not walk into each other on purpose. Without it, two
   opposing `setVelocity` calls in contact produce a frame-order-dependent
   stalemate with visible jitter and no resolution, which is the actual
   mechanical risk here.
2. **Retreat by force, not velocity.** `applyForce` for the trot-back, so a
   crowded lane physically prevents the retreat and there is never a velocity
   fight to lose. This is the behaviour section 4 already wants ("when busy it
   cannot back up"), arrived at honestly.
3. **A second option when there is no room: scramble.** A sheep that cannot
   retreat clambers at the fence instead — the existing `WRIGGLE_MS` hop. So
   space means back up and run, no space means scramble, and neither branch
   waits on the other. Nothing can sit in a state with no available action.

The head-on case the player asked about — a retreating sheep bumping an
incoming one so both fail — is a feature and will happen. What makes it safe is
that it is bounded by inflow, not by internal state: stop tapping and the lane
drains, determination has only gone up, and everyone gets over. The failure
case to watch in testing is **two lame sheep adjacent**, where the front one
cannot retreat because the rear one is in the way; it should fall through to
scramble, and if it instead dithers between the two behaviours that is the bug.

Minor, pleasant edge cases found while thinking this through:

- A retreating sheep crossing back past x = 150 leaves the `nearFence` window
  and so clears its own `stuckFor`. That is correct by accident.
- A sheep squeezed over the fence by the heap without jumping still counts.
  Keep it. It got over.
- Capsules will want attention to `slop`, inertia and an angular-velocity cap,
  or they will spin like propellers when squeezed. Another reason to give them
  their own round (see section 8).

### 8. Consequences and loose ends

**A 3-4 year old taps at 4-5/s, which changes what the fence is for.** That is
below the 6/s the spawn meter allows and well below the 10.5/s a palm-slam
reaches through `TAP_BURST_CAP`, so `SPAWN_GAP_MIN` still earns its keep for
slams only. More importantly, if the measured fence clear-rate turns out to be
near 6/s, **he cannot jam the fence by tapping at all** — pile-ups would then
come almost entirely from bumbling sheep. That is fine, and arguably better,
but it means **lame-sheep frequency becomes the pacing control for the whole
build-up / farmer / burst cycle**. A much better dial than tap rate, because it
does not depend on how hard a small child is willing to work. Measure
clear-rate before tuning anything else.

**Does the count still want to reset to 0?** This is a consequence of section 1
that last round's plan missed. The reset used to be a relief: the count had
become nonsense, so losing it cost nothing. With every number spoken correctly
and no red panic state, a long calm climb to 200 is an achievement, and
zeroing it on a burst reads as punishment — against the no-fail promise. Worth
trying: keep a running total of sheep in the barn that never resets, and let
the big number be the current run. Or have the farmer hand it back ("...right,
off we go again"). Needs a decision before section 1 lands.

**The debug panel defaults to open, in the top-right, where a small child's
hand lands.** `showDebug` starts `true`. Default it closed now that the toy is
actually being played with, and consider hiding the reveal behind something a
toddler will not do by accident.

**`MAX_SHEEP = 70` now includes the off-screen lane.** Queued sheep walking in
consume the cap while invisible. Either count only sheep past the left edge
towards the cap, or raise it. Low stakes, easy to forget.

**Performance before capsules.** 70 sheep as two-body compounds is ~141 bodies
at 8 position iterations, on an old iPad. Measure frame time during a `Pile-up`
first.

**Proposal: capsules get their own round.** They touch every drawing and
collision assumption in the file and will need a tuning pass of their own.
Shipping them alongside the retreat behaviour, the traits and the jam test
makes it impossible to tell which change made the feel worse. Behaviour next
session, bodies the session after.


### 9. Decisions, 2026-11-18 — the pile-up is the way out of the pile-up

**Launching off each other is the anti-loop, and it is the one that is worth
watching.** A sheep with footing may jump, whatever it is standing on. A heap
at the fence therefore becomes a ramp, and sheep pop out of the top of it and
over — the jam partly solves itself, visibly, and the fix is the funniest thing
on screen rather than a rule nobody can see.

This reverses the `canLaunch = b.position.y > GROUND_Y - 95` height gate, which
exists precisely to stop sheep in the heap from jumping, and it reopens the
failure last round diagnosed: heaps that unpack from the top never reach the
farmer. The resolution is that **shedding and jamming happen at different
places in the heap**, and `penned()` already tells them apart:

- Replace the height gate with two tests: **footing** (a support contact below —
  ground or another body, low relative velocity) and **clear air** in the launch
  arc (forward and up, a narrower cone than `penned()` uses).
- Top of the heap: footing yes, air yes, so it launches. The heap sheds from the
  top at roughly one sheep per `REJUMP_MS`.
- Buried: footing yes, air no, so it cannot launch. Still wedged, still counts
  towards the jam under the penned-and-stalled test in section 5.

So a pile-up pops sheep out of its top while its bottom compresses into a jam
that eventually takes the fence with it. Both at once, no new thresholds, and
the farmer still comes if the heap is fed faster than it sheds.

Write one predicate that returns both facts (support below, air ahead and
above) and derive `penned()` from it, rather than two functions that can
disagree.

**Vague momentum conservation: yes, and it does real work.** `setVelocity`
ignores reaction, so the kick has to be explicit — `applyForce` on the support
body, opposite to the launch, scaled by a tunable around 0.5. Accuracy is not
the point; the consequences are:

- launching off a buried sheep drives it further down, so shedding *compacts*
  the heap, which makes the remaining jam tighter rather than looser
- launching off a free sheep on open ground shoves it backwards, which is a
  bumble generator for the sheep that got used as a trampoline

**Determination stays, for the solo case.** A lone lame sheep has nothing to
climb, so it still needs `s.speed` to creep up per failed attempt (section 7).
The two answers cover the two situations: climb your friends when there is a
crowd, try harder when there is not. Popcorn either way.

**Vanilla sheep should fail sometimes too.** Wider per-sheep variance, so the
steady state is *continuously slightly broken* rather than clean until it
breaks. The variance should not be guessed — **measure the cliff first**:
`JUMP_JITTER` is ±0.04 and `SHORT_JUMP` is −0.12, so the power multiplier that
just catches the rail sits somewhere between, and the same goes for how far
`launchX` can slip before a sheep clouts the post. Find both edges, then place
the distribution against them, aiming at roughly 5–10% of vanilla jumps failing.

That failure rate subtracts directly from the fence's clear-rate, which gives a
principled way to set it: **tune vanilla failure so the effective clear-rate
lands just above a comfortable tap rate (4–5/s)**. Relaxed play then stays on
top of the fence, determined mashing jams it, and the toy sits right on the edge
where it is most interesting. One measurement sets a number that three design
choices were otherwise going to fight over.

**Spawning: metering is out, popcorn is in.** Every tap spawns at once at the
off-screen point, stacked vertically, and the pile avalanches into the lane.
`SPAWN_GAP_MS` / `SPAWN_GAP_MIN` / `SPAWN_QUEUE_MAX` and `S.pending` go, kept as
tunables set to off. Two mechanical notes:

- Stagger each new sheep up by about `2r` instead of spawning them inside one
  another. Co-located bodies get a large positional correction out of Matter and
  separate explosively — occasionally funny, but uncontrollable, and it can
  fling a sheep across the field.
- Locomotion only runs when `g` (grounded) is true, so a sheep partway up a
  stack does not run. Circles will not stack stably and will roll off almost
  immediately, so the stack drains itself — but this is exactly the thing to
  re-check when capsule bodies land, because capsules *will* stack, and an
  off-screen stack that sits there is an invisible stall. Watch it.

**Settled:** the count resets to zero when the fence goes. No running total; the
burst is a clean slate. The debug panel stays open by default.

### Order for next session

Implementation round. Measure first, then build, then drive it in the browser
and report real numbers.

1. **Measurements that the rest depends on**: the stutter (speech restart
   latency, and the interval floor below which a restart is silent); the fence's
   clear-rate; the jump-failure cliff (power multiplier and `launchX` slip that
   just catch the rail or the post).
2. Walk-in lane, popcorn spawn, barn-door occlusion (sections 3, 9).
3. Speech: `toWords`, `SPEAK_GAP` to `0`, red state out, `COUNT_SANE` to off
   (sections 1, 2).
4. Per-sheep traits with the variance set from step 1, speed-to-jump coupling,
   determination, the lame sheep (sections 4, 7).
5. Footing-and-clear-air launching with the reaction kick, and `penned()`
   rewritten as its derivative; penned-and-stalled jam test (sections 5, 9).
6. Reaction faces and dust puffs (6.2, 6.4).
7. Strain from real impulses; `JAM_TOTAL` to `0` (section 1).

Capsule bodies (6.1) deferred to a round of their own.

Report, per repo rules: speech restart latency and the silence floor; fence
clear-rate sustained; in-rate vs clear-rate at 4–5 taps/sec and at a palm slam;
time-to-jam from each; the measured failure cliff and the resulting vanilla
failure rate; attempts-to-clear distribution for the lame sheep and whether any
sheep ever fails to clear given space; how many sheep a heap sheds over the
fence before the farmer arrives; how often a few bumblers resolve without the
farmer; frame time during a Pile-up; and the invisible period between tap and
sheep.
