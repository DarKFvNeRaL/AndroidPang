# PopAttack V5 — full change log since V4

`PopAttackV5official` is the PopAttackV4-tweak2 **round 17** build, byte-identical
(APK SHA-256 `500a0eafd3ebb12ee06e2857d51fbb4916b0315b6db7b96d1f96309ac7cb7c79`).
It contains, cumulatively on top of `PopAttackV4official`:

1. **V4-tweak1** — authored, logical stage maps (no random towers).
2. **V4-tweak2, rounds 2–16** — redesigned maps 2–10, one gold brick (S5), items
   land on decks, gentler difficulty, smaller hazard box, beam/aura/hatch/glass
   rules, loader and next-stage pre-build, immunity rules.
3. **Round 17** — FPS stability with no visual or gameplay change.

Test script names in the verification tables (`tw2.mjs`, `items.mjs`,
`traps.mjs`, …) are ad-hoc probes used during development; they are not in the
repository. The repository's own checks are listed in `README.md` and
`HANDOVER.md` (`tests/opt-replay.mjs` is the gameplay-identity check).

---

## 1. V4-tweak1: logical stage maps (user: "make the 10 levels more logical")

### What changed (user request: "make the 10 levels more logical")
- `web/bricks.js`: the old tower table (`layouts`, `rollRails`, 50% mirror) is replaced by authored
  `stageMaps`. Each stage lists decks (`l`/`r` edges, `y`, ladder side) and glass rows (`n` bricks butted
  edge to edge). Positions are `[fraction of width, px offset]`, so touching pieces keep touching on any
  screen shape. Nothing is rolled any more; only the wood shade (visual) is still random.
- **Temporary rules removed:** stage-1 forced ladder (rule 2), stage-1 shield/green test drops (rule 1),
  and Kika appearing at the start of every stage (`DOG_STAGE1_INSTANT`/`pupEarly`). Kika is back on
  the normal schedule: rescue at 30 s or 12 tiny balls, otherwise 4-12 s plus a 42% roll (stages 6+).
- `web/game.js`: balls unchanged (count, sizes, pace, timer). Only start heights were moved where a
  structure needed it: S4 b1 176→205, S5 b0 131→105, S6 b1 178→120, S7 b4 218→240, S8 b0 151→96,
  b2 171→95, S9 b1 184→200, b3 166→200, S10 b1 184→105, b3 167→105, b9 219→230.
- Glass count per stage is the same as V4 on phones (8/16/16/16/20/24/16/20/24/28), so brick loot is unchanged.

### The 10 stages
1. Sunrise Harbor: a pier with a ladder at each end and 4 glass bricks each side (y 240).
2. Coral Steps: one tall ladder up to the top deck (160), then walk down glass steps (203/246/289).
3. Rosewater Bay: two wall jetties (215) with ladders facing the bay, plus a glass raft high in the middle (135).
4. Violet Quay, the gate: a full-width line at 175. Glass doors from each wall plus a gatehouse deck
   (laid as standard-length beams) with ladders at both ends.
5. Jade Coast: a watchtower with a lookout (150) over a landing (265) on one shaft, glass balconies on both levels.
6. Glasswater Cove: a double-glazed roof (175/181) between two end decks, ladders on the outer ends.
7. Ember Pier: two towers (210) joined by a glass bridge, plus a glass keel under it (278).
8. Amber Strait: two two-level towers (140/250) around a 90px channel, ladders facing outwards.
9. Moonrise Inlet: a high centre terrace (165) with long glass wings, low wall terraces (265).
10. Midnight Marina, the fortress: two towers, a double roof between them, a glass pen floor (255)
    under it, and side doors (210).

### Known issues
- Ball collision treats balls as squares, so a big ball touching the end of a flush row from below can
  reverse sideways and get stuck bouncing in place. Existing physics; much rarer now (1/2880). Not
  changed (out of scope); can be fixed separately if wanted.
- Ladder lanes are holes for balls (existing rule), so the stage-4 gate and the stage-6/10 roofs leak at the hatches by design.
- Portrait layout is cramped (W=186), as in V4.
- Glass jetties and terraces that reach a wall can't be walked off on that side (they end at the wall).
- No real-phone test.

---

## 2. V4-tweak2 (rounds 2–16)

Stage names, maps and numbers below supersede the tweak1 section where they differ.

### What changed (since tweak1)

#### Redesigned maps, stages 2–10
Each stage is built around one idea:

| # | Stage | Layout |
|---|---|---|
| 2 | Coral Steps | Tall ladder to a wide top step, glass steps |
| 3 | Rosewater Bay | Two-storey jetty, glass raft |
| 4 | Violet Quay | Gatehouse, plus a ladderless quay you drop onto |
| 5 | Jade Coast | Lookout, ledge, and a ladderless garden |
| 6 | Glasswater Cove | Triple-glazed roof, plus an island under the gap |
| 7 | Ember Pier | Glass bridge to a ladderless high pier |
| 8 | Amber Strait | Long glass bridge, plus a landing below |
| 9 | Moonrise Inlet | Double-glazed walkway, plus a low terrace |
| 10 | Midnight Marina | Tower, glass bridge, keep, glass hatch and pen |

10 ball start positions were moved slightly to suit the new maps.

#### One gold brick, on stage 5
- The gold brick hangs over the ladderless garden. It can only be shot from the garden.
- To get there, climb to the lookout and drop. You can drop straight down or go via the ledge.
- It **always drops an extra life**, including during overtime, and the life lands on the garden.
- Its shards are gold.

#### Items land on decks
- A falling item stops on the first wooden deck under it, and its shadow sits on that deck. If there's no deck below, it falls to the floor as before.
- Glass doesn't catch items, because it breaks.
- The 5-second pickup timer and the blinking are unchanged.

#### Glass counts
Glass counts are now 8/15/14/15/20/23/15/19/22/26. Removing the gold bricks took one off S2, S3, S4, S6, S7 and S8, and two off S9 and S10. S3's raft also lost one pane to stop a big ball getting stuck.

#### Gameplay changes, round 3
Agreed with the user: Kika walks within 80 px, difficulty 15% gentler, and the bomb's tiny pop gets the normal score.

1. **Fire again at contact.**
   - A beam frees its slot the moment it hits something or leaves the screen. Its 0.14 s pull-back no longer blocks the next shot.
   - Twin beams: up to 2 beams in flight, not counting ones pulling back.
2. **End-of-stage shadow matches Marcos.**
   - At stage clear and at the final win, the shadow casts the same pose he's drawn in: standing, with the little hop.
   - Before, the shadow kept his last gameplay frame, such as walking or shooting.
   - Game over already matched.
3. **Bomb with only tiny balls left.**
   - Pops the tiny ball nearest Marcos, for the normal tiny-ball score: **80 points**. (The plan question said +250, which is actually the big-ball value; the agreed rule was "as if you shot it".)
   - If that was the last ball, the stage clears.
   - With bigger balls on screen, the bomb works as before.
4. **Hitbox 5% smaller.**
   - The area where balls and gulls hurt Marcos is 5% narrower and 5% shorter, on the same feet line (`HERO_HAZARD = .95`).
   - His drawn size, head clearance, and pickup and snack reach are unchanged.
5. **Gentler difficulty, 15%.**
   - Ball pace per stage is now 0.56, 0.611, 0.642, 0.670, 0.700, 0.723, 0.745, 0.767, 0.790, 0.812. Before, stage 10 was 0.8525.
   - Gull speed rises 4.25 per stage instead of 5, and its random spread 1.7 instead of 2.
   - Ball sets, the timer and the maps are unchanged.
6. **Kika at stage clear.**
   - If her landing spot is within 80 px, she walks there at 60 px/s with her walk cycle instead of leaping.
   - She ends at the same spot as before: 52 px from Marcos, on her side.
7. **Glass underfoot no longer breaks.**
   - A straight-up beam now ignores everything at or below the line it starts from.
   - Before the fix, the automated test found 3,565 of 7,434 shots broke glass underfoot, from seams and edges, standing on any glass on any stage. Now there are 0.
   - Glass above Marcos still breaks, and decks still block.
8. **Trap fixes.** The slower pace exposed two stuck-ball cases, both fixed:
   - S4: the lower right glass door moved from y265 to y285, level with the quay. It was a 90 px slot that pinned a big ball.
   - S10: the shelf moved from y236 to y244, which freed a tiny ball pinned under the bridge and tower.

#### Round 4: ladder hitbox and beam speed
1. **Ladder hitbox follows the climber.**
   - Measured from the climb art (`hb3.mjs`), the back-view climber is narrow at the legs (±9 to ±11), wide at the arms (±13), and reaches 62–66 above the rung with his hands. The single standing rectangle (±13, up to 57) was wrong for that shape.
   - On a ladder he now has two boxes, [top, bottom, half-width] in units above the feet:
     - legs: 36 down to 2.5, ±9.5;
     - arms and head: 61 down to 36, ±12.5.
   - Both are scaled by the same 5% (`HERO_HAZARD`). The standing box is unchanged.
   - Against the drawn silhouette (`hb2.mjs`), false hits on the ladder (box hit, no drawn pixel touched) drop by about half. Real overlaps the box misses stay low (9–61 test positions per ball size).
2. **Beam 10% slower.** Beam speed goes from 321.4 to 289.26 units/s.

#### Round 5: a bomb guarantees a twin beam
Agreed with the user: random split, extra rather than replacing, drops even if twin beams are active, not for the tiny-only bomb.
- **The guarantee:** catching a bomb guarantees one twin-beam item, dropped from one of the splits the bomb causes, across all its waves.
- **Which split:** chosen at random, evenly across the bomb's splits. A bigger ball of size k means 2^k−1 bomb pops.
- **Planned items:** splits that already have a planned item are skipped, so the twin beam is added on top and never replaces anything.
- **A twin beam is already planned:** if one is planned for one of the bomb's splits, that counts as the guaranteed one, so there's no second.
- **No free split left, or a beam or the gold aura takes the last big pop mid-bomb:** that last pop drops the twin beam, set slightly to the side of any planned item.
- **Twin beams already active:** it still drops, and catching it gives +500.
- **Excluded:** the tiny-only bomb (one tiny pop), overtime (no items), and a second bomb caught during a bomb (+500, as before).

#### Round 6: no beam reflection on balls
- **Removed:** the per-ball glow (`ballGlowSprite`) that a passing beam painted onto nearby balls. It clipped to the ball's circle once per beam per ball.
- **Kept:** the beam itself, its atmospheric strip, the muzzle, the impact effect, and the brick glow.
- **Measured cost before removing it** (`ballglow.mjs` / `ballglow2.mjs`; median ms on the headless test browser; low graphics already skipped this effect):

| Viewport | Scene | Beam-light pass, old → new | Whole frame, old → new |
|---|---|---|---|
| 1024×768 | 2 balls beside 1 beam | 0.53 → 0.11 | 2.18 → 1.69 |
| 1024×768 | 8 balls along 2 beams | 2.54 → 0.24 | 5.06 → 2.45 |
| 1920×1080 | 2 balls beside 1 beam | 0.93 → 0.21 | 6.43 → 4.69 |
| 1920×1080 | 8 balls along 2 beams | 3.98 → 0.41 | 9.66 → 5.61 |
| 412×915 | 2 balls beside 1 beam | 0.54 → 0.09 | 1.90 → 1.21 |
| 412×915 | 8 balls along 2 beams | 1.96 → 0.28 | 3.53 → 1.80 |

- **Pixel check** (`bglow.mjs`): the side of a ball next to the beam, outside the beam's own strip, changed by up to 41 levels in the old build and by 0 in the new.
- **When it matters:** the saving only applies while a beam passes close to balls. Frames without that are unchanged, so `perf.mjs` (no beams) stays equal to V4.

#### Round 7: faster climb animation, easier stages 3–10
Agreed with the user: light easing, gulls included.

1. **Climb animation 15% faster.**
   - One climbing loop now covers 48.85 units of ladder instead of 56.17 (`heroClimbStride` ÷ 1.15).
   - The ladder speed itself is unchanged, measured at 83.3 u/s.
2. **Stages 3–10 eased progressively** (`lateStageEase` in `game.js`).
   - Stages 1–2 are unchanged. Stage 3 is 2% slower, and each later stage 1% more, up to 9% at stage 10.
   - Gulls take the same factor at both of their speed sites in `play-gulls.js`.
   - Ball pace, S1–S10: 0.56, 0.611, 0.62904, 0.64996, 0.67224, 0.68643, 0.70019, 0.71349, 0.72634, 0.73858. It still rises every stage.
3. **S10 trap fix.**
   - The slower stage 10 let a medium ball get pinned between the shelf under the bridge and the bridge (1–5 of 96 start positions, depending on screen size).
   - The shelf moved from y244 to y242. y240, y242 and y248 all scanned clean; y246 and y250 did not.
   - Ball traps are back to 0 / 2880, and stage 10's routes are identical to before.
   - Worst floor-reach time is now 7.0 s (was 8.3 s).

#### Round 8: bomb-split items land on decks
- **The bug.** An item's deck check used the item's own bottom edge. An item is 36 tall, so one dropped from a small or medium ball sitting on a deck (size 1 is 9.3 radius, size 2 is 18.7) started with its bottom below the deck top and fell through to the quay.
  - Bombs pop balls wherever they bounce, so it showed most with bomb splits. A beam pop made from on top of a deck had the same problem.
  - The old build lets more than 100 of 2,850 test items per viewport fall through (`bombdeck.mjs`).
- **The fix.** In `dropBoost`, the drop point (ball centre, brick or gull) picks the deck: the first deck at or below that point.
  - The item starts sitting on it, so it never falls through.
  - Items from balls under a deck still drop to whatever is below them.
- **Glass.** Glass bricks still don't hold items from any source. That's unchanged.
- **Test.** BOMBDECK OK on all 6 viewports, on the source and the built HTML.
  - Real bomb catches with size 1–3 balls on, just above and just under every deck, on every stage: 2,850 items per viewport.
  - Every item rests on the deck below its ball, or lower down when the ball was under a deck.

#### Round 9: lightning aura hitbox matches the aura
- **The problem.** The gold lightning aura (shield + green) popped balls using Marcos's body box (±13 wide, 57 tall). The flame it draws is far larger, about ±30 solid across, with tendrils to ±44, reaching about 96 above the feet.
- **Measuring the flame** (`aura.mjs`, `auratune.mjs`):
  - Over all 16 frames and the breathing phases, I counted the pixels visible in at least half of them (alpha above 40).
  - Each 4-unit row of the hitbox holds 97% of those pixels: the solid flame, leaving out thin plasma tendrils that only flicker past it.
  - The result is 23 rows (`goldAuraBoxes`, `touchesGoldAura`): about ±27 at the feet, ±31 at the widest (36–56), narrowing above 68 to a tip at 96.
- **How well it matches the drawn aura**, for balls placed all around Marcos (`aurahit.mjs`):

| Ball size | Body box (old) | Aura outline (new) |
|---|---|---|
| tiny | 27.3% | 88.5% |
| small | 37.5% | 94.5% |
| medium | 42.8% | 96.2% |
| big | 49.6% | 96.7% |

- **Unchanged:**
  - Being hurt still uses the 5%-smaller body box.
  - Green alone still gives immunity only, with no popping.
  - Shield, orange and green auras, and gulls, are unaffected.
- **Live checks:** with gold active, a small ball 36 to the side at chest height pops (the body box wouldn't reach it), and so does one at the flame tip. One 46 to the side, or above the tip, doesn't.

#### Round 10: loading screen, and the next stage is built during the 5 s clear freeze
Plan: `PLAN-loading.md` (approved: arcade look with a running Kika; the "Next stage" button never waits).

**A. The next stage is prepared during the celebration** (`stage-warm.js`, commit `5db2bb3`)
- While the 5 s clear lock plays, the next stage is prepared in slices of up to 4 ms per frame, starting 0.4 s into the celebration: item crates, the harbor picture, the 8-colour ball palette, the sun glint, the bricks with their faces, the structure shadow and the static brick layer, then the backdrop painted off-screen over three frames.
- At 4× CPU it all finishes in 0.4–1.1 s of the 5 s. If anything is left over (pause, resize, a slow device), it is built the normal way when the stage starts. The button still appears at 5 s.
- **Game randomness is unchanged.** The pre-built bricks take their wood shades from a private generator. When they are used, the game makes the same random draws `buildBricks()` would have made, so with the same seed the next stage's bricks, balls, colours and later random draws are identical (`determ.mjs`).
- **The lit ball sheet is decoded once instead of every stage.** The browser dropped the decoded sheet during play, so each new stage paid a ~200 ms re-decode (at 4× CPU). Each stage's row is now copied into a small strip, about 5 MB kept in memory, when the sheet is first promoted during the stage 1 countdown.
- **First second after "Next stage", 4× CPU, worst frame in ms** (`transition.mjs`):

| Change | Before | After |
|---|---|---|
| S1→S2 | 317 | 67 |
| S2→S3 | 217 | 67 |
| S3→S4 | 167 | 67 |
| S4→S5 | 333 | 100 |
| S5→S6 | 183 | 67 |
| S6→S7 | 183 | 67 |
| S7→S8 | 267 | 83 |
| S8→S9 | 183 | 50 |
| S9→S10 | 350 | 50 |

  No long tasks over 50 ms remain in the first second (before: 134–223 ms). At 1× CPU both builds were already smooth.
- **The celebration itself (4× CPU):** from 0.5 s on, the worst frame is 83–117 ms instead of 50 ms. That is the harbor picture's decode, which can't be split and now lands inside the frozen celebration instead of the first frames of play. The clear's own first frames are unchanged.
- `proof-r10/r10-S6-compare.png`: stage 6 started with the pre-built stage (top) and the normal build (bottom). The scenery is identical; only the random ball colours differ.

**B. Loading screen** (`index.html`, `standalone.py`, commit `b5a9ff1`)
- Drawn only with inline CSS/SVG, so it shows before any image or font: a navy cabinet, the POP ATTACK lettering, a pixel bubble, a segmented bar in the eight ball colours with a red beam tip, a pixel-art Kika running along the bar, and "LOADING HARBOR… NN%".
- **It shows real progress:** styles, page parsed, the 4 fonts, the 4 title pictures, the title backdrop, the sound effects, page load, and the hero textures (now read behind the loader instead of 0.8 s into the title). The bar only moves forward, and at 100% it fades out in 250 ms.
- **Safety:** a failing step counts as done; a hung step reveals the title after 15 s (both tested). Reduced motion and recovery mode show a still Kika.
- **First paint** (`loader.mjs`):

| Build | Before | After |
|---|---|---|
| APK, 1× CPU | 0.22 s | 0.30 s (loader) |
| APK, 4× CPU | 0.47 s | 0.20 s (loader) |
| Browser single file, 1× CPU | 0.40 s (content 0.96 s) | 0.10 s (loader) |
| Browser single file, 4× CPU | 1.84 s (content 3.6 s) | 0.19 s (loader) |

  When the loader hides, all fonts and title pictures are ready and the backdrop is painted, in every run. In the APK the title appears at 0.7 s at 1× CPU and 2.6 s at 4×. In the browser file it appears at 2.1 s at 1× CPU (about 0.2 s later than the old title first showed, partly unstyled).
- `proof-r10/loader-land.png` and `loader-port.png` show the loader at 62%.
- **Not fixed: freezes on the title screen at 4× CPU.** The plan blamed them on loading, but that was wrong: the old build shows the same 300–600 ms freezes 6–16 s after load, and they vanish when the still title pictures are used (reduced motion). They come from the four animated title pictures. That needs its own change.

#### Round 11: beam through the hatch, shadow follows the clear hop, missing balls fixed
Plan: `PLAN-round11.md` (approved: the beam passes only while Marcos is on the ladder; natural shadow strength).

**Balls invisible after stage 1 (fixed)**
- **Cause:** the game started using a ball sheet as soon as its *size* was known, before the file had finished downloading. On a slow connection, such as the preview over the internet, the ball pictures were cut from a half-downloaded sheet and came out transparent, leaving only the shadow and the sun glint.
- Round 10 made it permanent by keeping that copy for the whole session. The old build had the same flaw, but it re-cut every stage and could recover later.
- Reproduced by serving only the lit sheet slowly: S1 was fine, and all 8 S2 pictures were empty, on both `ac5617d` and round 10.
- **Fix:**
  - A sheet is used only once it has fully arrived; for the lit sheet, its decode must also have finished.
  - A freshly cut picture with a transparent centre is thrown away and retried 0.4 s later. Every ball cell has an opaque centre.
  - Until the pictures are ready, a plain sphere in the ball's colour is drawn, never nothing.
- **Test (`ballvis4.mjs`, S1→S3):** with the lit sheet slow, the preview sheet slow, or the whole network at 2 Mbps, there are no empty ball pictures. On a 2 Mbps network S1 shows plain spheres until the sheet arrives; every other case shows the real pictures. The APK build was also checked on the 2 Mbps network.

**The beam goes through the hatch while climbing**
- When Marcos fires from a ladder, the beam passes through the 36-unit hatch opening in that shaft's top deck and carries on to the balls or the ceiling.
- The rest of the deck still stops it. So does the hatch when he isn't on the ladder, including when he stands under it.
- Glass inside the shaft still breaks first, as before.
- **Test (`hatch.mjs`):** 252 shots, from 3 heights on every ladder of all 10 stages and all 6 viewports, all pass through the hatch. A shot 6 units outside the opening still stops at the deck, and a ground shot is still blocked.
- The S5 gold can't be reached through its hatch: a hatch shot reaches the ceiling without touching it, on all viewports. Routes are identical to before.

**The shadow follows the stage-clear hop**
- At the top of each hop the shadow is 12% smaller and 35% lighter, then back to full on landing. The final win uses the same animation.
- Measured (`hopshadow.mjs`), from landed to top of hop: width 31.2 → 27.4 units, shadow ink −51%. Before: −3.5% width, −13% ink.
- See `proof-r11-hop-shadow.png`.

#### Round 12: items no longer fall through where glass meets wood
Plan: `PLAN-round12.md` (approved: option 1, glass holds items).

**Cause.** An item landed only on wooden decks, and only if its centre was over the wood; glass was ignored (the round 8 rule). So at every junction where a glass row continues from a deck, a crate fell through:
- once its centre was **2 px** past the wood, even with most of the crate still over the wood;
- always when it was over the glass itself;
- through the **2.8–5.8 px** seam between wood and glass on phone portrait.

**Fix (`deckFloorUnder` in `bricks.js`; only items use it)**
- **Intact glass holds items like wood.** Balls already bounced off glass, and now items treat it as solid too. This also answers the round 8 question ("should glass hold items?") with yes.
- **Wood and glass side by side make one floor.** A seam between wood and glass at the same height (within 3 px) is bridged when it is narrower than 90% of a pane. Real seams are 0 px in landscape, 8 px beside a ladder and 2.8–5.8 px in portrait. A shot pane always leaves a hole at least a full pane wide (7.9 px in portrait, 21 px in landscape), so the item above it falls. Glass-to-glass gaps are never bridged.
- **Shooting the pane under an item drops it** to the next surface or the quay.
- **Unchanged:**
  - Open deck ends (wood next to air) and ladder shafts still need the item's centre over the timber.
  - The 5 s pick-up timer only runs while the item is resting.
  - The S5 gold's extra life still lands on the deck below.

**Side effect.** An item can come to rest on glass too high to reach. It blinks out after 5 s, like an item on an unreachable deck, unless you shoot the glass under it.

**Tests**
- `junction.mjs` (drops across every junction, S1–S10 × 3 viewports): **1,374 of 1,374 stay up**. Round 10 loses 437.
- `items12.mjs`:
  - An item on each of 403 panes falls when that pane is shot. 32 panes touching the wall are skipped, because an item can't be centred there.
  - The gold's life lands on the deck below at 3 viewports.
- Full-width sweep against round 10 (5,810 drops): 1,472 drops now stop higher, and **all of them are on glass or a wood–glass seam. None stop lower**, so open ends and shafts are unchanged.
- `items.mjs` and `bombdeck.mjs` were updated to the new rule. The updated bombdeck fails on round 10, so it really checks the new rule.
- Proof image: `proof-r12-junction.png`.

#### Round 13: walk animation 25% slower, 2 s immunity
Plan: `PLAN-round13.md`. Approved: animation only, show the ring, exactly 2 s.

**Walk animation, 25% slower; walking speed unchanged.** The leg cycle is tied to the distance walked. One cycle now covers 60.2 units instead of 45.1:

| | Before | After |
|---|---|---|
| Walking | 1.86 cycles/s | 1.39 cycles/s |
| With boots | 2.32 cycles/s | 1.74 cycles/s |

Speed stays at 83.8 units/s (104.7 with boots). Each step reads longer, and the planted foot drifts slightly with the movement *(V5 sign-off: no drift visible on the user's phone)*. Climbing, idle, shooting and Kika are unchanged.

**2 s immunity to everything.** No ball hit, no gull slow, and no poop jam (a touched poop just disappears, as under green). It starts when:
- the blue shield is broken by a ball (was 1 s, balls only);
- green runs out;
- gold runs out (the blue shield stays);
- the timer hits 0 and the blue/green/gold aura is removed;
- a life is lost (was 2.15 s, balls only).

The clock and speed boots grant nothing. The ring with turning arcs, previously shown only after a lost life, now marks every window. It is hidden while a blue/green/gold aura is on screen, such as gold ending into blue. See `proof-r13-immunity.png`.

**Tests (`grace.mjs`)**
- Every trigger: a ball held on Marcos, a gull touching him and a poop on him all do nothing until 2.0 s, then work.
  - Round 12 for comparison: life 2.15 s balls only, shield 1 s balls only, green/gold/overtime nothing; gulls and poop at once in every case.
- The clock ending grants nothing.
- Checked on the APK and the browser file too.

#### Round 14: 80% gold (the temporary S1 gold was tested, then removed)
Plan: `PLAN-round14.md`. Approved: above the pier deck, no extra life, preview only.
- **Gold brick at 80% opacity** (t4g `6f24bc0`). Only the gold pane changes, measured at 0.80 as drawn on all 6 viewports; the blue glass stays 0.98. Colour, shine and shards are unchanged. See `proof-r14-gold.png`.
- **TEMP S1 gold** (t4g `5efe59b`, revert that one commit to remove it). It is one gold pane above the centre of the pier deck at y150.
  - Shooting it from the deck breaks it on all 6 viewports. A vertical shot from the quay below is blocked by the deck.
  - **The route check also finds diagonal hits** from the far-left quay edge (x15) and from the ladders' step-off falls.
  - It gives normal brick loot, never a life. The S5 gold still drops its life.
  - `items.mjs` reports "S1 golds 1" while it is in; that's expected.
- Regression: play, check, tw2, bombdeck, aurahit, bombtwin, hatch, junction, items12 (406), grace and traps 0 OK. Routes are unchanged except for the new S1 gold entry.
- **Temporary S1 gold removed** at your request (t4g `38733e8` reverts `5efe59b`). The gold count per stage is again 0,0,0,0,1,0,0,0,0,0, so **only stage 5 has a golden brick, and it drops an extra life**.
  - `items` (the only-S5-gold rule) OK. Routes identical to round 13.
  - The S5 gold is 0.80 opaque and drops its life on all 6 viewports.
- APK, zip and SHA256SUMS rebuilt with the 80% gold. The APK and browser file were re-checked: gold, items and play OK. Python: the 2 known failures.

#### Round 15: the ladder hatch is solid for balls
Plan: `PLAN-round15.md`. Your answer: "the hatch should not work for balls!"

**Cause (confirmed, present since the ladder-lane rule; the round 9 build is identical).** `bounceOnBricks` skipped **every** brick while a ball's centre was within 24 units of a ladder rail, whatever the ball's size. So a big ball (75 across) passed through the solid deck beside the 36-unit hatch, and through nearby glass. On S3 it came up through the left top deck, as in your screenshot.
- Launch test (`ballthru2.mjs`: every ball size from every spot on the quay, all 10 stages × 3 screen sizes): **2,999 of 15,040 launches sank into solid wood or glass.**

**Fix (`bricks.js`)**
- The shortcut is gone. Decks are solid for every ball, hatch included. Only Marcos and his beam use the hatch. The rails and rungs are still not obstacles for balls.
- **New side fix:** a ball can no longer squeeze into a slot narrower than itself. Before, a medium ball (37.4 across) got wedged and frozen in the 36.9-unit slot between two S10 glass rows. Now, at the mouth of such a slot, the ball bounces off sideways like off a wall. The test uses the real circle, so grazing a corner doesn't count. It only applies when the ball is moving towards that brick and overlaps its end by less than one radius.

**Results**
- Launch test: **0 of 15,040** (was 2,999). Same on the APK and browser builds.
- 60 s ball runs (`ballflow.mjs`, 1,605 balls): no ball ever inside a brick (was 1,103).
- Ball traps: 0 (`traps.mjs`).
- **Side effect:** on phone portrait, a big ball that lands on the top deck of S2, S3 or S5 now stays up there, because those decks span nearly the whole 198-unit width. It used to sink through the hatch. `trapkill.mjs` shows every such ball can be shot within 0.1–3 s from the ladder (through the hatch) and from the deck. The S3 cases also exist in the round 9 build.
- See `proof-r15-hatch-ball.png`: the same big-ball launch before (through the deck at the hatch) and after (bounces off).

#### Round 16: gold ending
**Report:** "something strange happening when golden aura buff ends. balls didnt seem to hit me and no immunity indicator was visible".

**What happened (round 13 design).** When gold ended, Marcos kept the blue shield **and** got the 2 s immunity, but the ring was hidden because the blue aura was drawn instead. Balls passed through him with nothing on screen. After that, the first ball broke the blue shield (no life lost, another 2 s with the ring).

**Your choice: keep blue, no extra immunity.** When gold ends, the blue shield stays and protects as usual.
- The next ball breaks it, you keep all 3 lives, and the 2 s immunity starts with the ring showing.
- Gulls and poop affect Marcos as usual under blue.
- Unchanged: a plain green ending, a broken shield, a lost life and the timer hitting 0 still give 2 s with the ring.

**Test (`goldend2.mjs`, also on the APK and browser builds):** after gold ends, the aura is blue with no immunity. The first ball leaves 3 lives, removes the shield, gives immunity 2.0 and shows the ring.

#### Unchanged
Controls and ball sets are the same as tweak1.

### Verification
Viewports tested:
- 1024×768
- 1280×800
- 1920×1080
- 844×390
- 932×430
- 390×844 (portrait)

| Check | Result |
|---|---|
| Round-3 gameplay (`tw2.mjs`, new) | TW2 OK on the source and the built HTML. Covers refire (single and twin), the clear and win shadow, the tiny-only bomb, the standing and ladder hitboxes, the beam speed, the pace curve, Kika walk versus leap and her end spot, glass above still breaking, and decks still blocking.<br>Run on the previous build, it fails each of these items, which shows it catches the old behaviour. |
| Bomb twin beam (`bombtwin.mjs`, new) | BOMBTWIN OK on the source and the built HTML:<br>• 3,000 bombs on real stage plans: exactly one extra twin beam each (or the planned one), never on a planned split, and every planned item still drops;<br>• even spread over the 7 splits of a big ball, and over the 5 free ones when 2 are planned;<br>• all splits planned: drops on the last split;<br>• also covers twin beams already active, tiny-only bombs, a beam taking the last pop, no bomb, and a new stage. |
| Glass underfoot (`standshot.mjs`, new) | STANDSHOT OK: 0 of 7,434 straight-up shots break glass underfoot. Shots are fired from 7 spots on every glass brick, on all 10 stages and all 6 viewports. |
| Items (`items.mjs`, new) | ITEMS OK on all 6 viewports, on the source and the built HTML. It checks that:<br>• a crate dropped over each deck on every stage rests on a deck;<br>• the S5 gold drops a life every time, overtime included;<br>• the life rests on the garden, can be picked up there (+1 life), and expires after 5 s;<br>• only S5 has a gold brick. |
| S5 lock (`routes.js`) | The gold is hit only from the garden, or by dropping from the lookout. No floor or ladder shots in landscape. |
| Layout (`check.mjs`) | ALL OK |
| Playthrough (`play.mjs`) | PLAY OK, on the source and the built standalone HTML |
| Ball traps (`traps.mjs`) | **0 / 2880** (tweak1: 1 / 2880) |
| Floor reach (`hit.mjs`) | Every ball can be shot from the floor within 7.0 s at most |
| Gold tint (`gold.mjs`) | Gold averages rgb ≈ 226,168,48 and glass ≈ 108,178,210; rubble is gold |
| Frame time (`perf.mjs`) | Same as V4, within noise |
| Full-HD layout (`fh`) and resize (`rs`) | PASS / OK |
| Round 10 (`transition`, `clearframes`, `determ`, `loader`, `loaderedge`) | Next-stage frames as in the round 10 table. Same seed gives an identical next stage. A resize during the clear falls back to the normal build. The loader passes in both builds, and a hung or failing step is handled. Routes are identical to `ac5617d` on all 6 viewports. Traps 0/2880. tw2, bombtwin, bombdeck, aurahit, items, check and play OK. |
| Round 11 (`hatch`, `ballvis4`, `hopshadow`) | HATCH OK, 252 shots. No empty balls under 3 slow-network cases. The shadow reacts as measured. tw2, bombtwin, bombdeck, aurahit, items, standshot (7,434), check and play OK. Routes identical. Traps 0/2880. Same-seed determinism holds. Next-stage frames are the same as round 10. `native-display` failed once in the suite and passed 3 of 3 alone. |
| Round 12 (`junction`, `items12`) | JUNCTION OK (1,374 drops). ITEMS12 OK (403 checks). The sweep against round 10 only differs over glass. items and bombdeck (new rule) OK. play, check, tw2, aurahit, bombtwin, standshot (7,434), hatch (252) and hopshadow OK. Routes identical. Traps 0. JS suite: the same 8 known failures. Python: the same 2 known failures. APK and browser file re-checked with junction, items12 and play. |
| Round 13 (`grace`, `walkinfo`) | 5 of 5 triggers give exactly 2 s against balls, gulls and poop. Walk 1.39 cycles/s at unchanged speed. play, check, items, tw2, bombdeck, aurahit, bombtwin, standshot (7,434), hatch (252), junction (1,374), items12 (403) and hopshadow OK. Routes identical. Traps 0. JS suite: the 8 known failures, plus `parallax-layer` and `soundtrack` failing under load (both pass 2 of 2 alone). Python: the 2 known failures. |
| Round 15 (`ballthru2`, `ballflow`, `trapkill`) | ballthru2 0/15,040. ballflow: 0 balls inside bricks. Traps 0. Every ball held above a deck can be shot. play, check, items, tw2, bombdeck, aurahit, bombtwin, standshot (7,434), hatch (252), junction (1,374), items12 (403) and grace OK. Routes identical. JS suite: the 8 known failures. Python: the 2 known failures. |
| Round 16 (`goldend2`, `grace`) | Gold end → blue, no immunity; the first ball breaks the shield, then 2 s with the ring. The other 4 triggers still give 2 s. play, check, items, tw2, bombdeck, aurahit, bombtwin, standshot (7,434), hatch, junction and ballthru2 (0/15,040) OK. Traps 0. Routes identical. JS suite: the 8 known failures. Python: the 2 known failures. |
| JS suite | Same as tweak1: 15 pass, plus the same 8 known failures |
| Python tests | Only the 2 known failures |


### Known issues
- **Portrait (390 px wide):** the S5 gold can be hit with a floor diagonal. *(V5 sign-off: accepted by the user. The life still lands on the garden.)*
- **Ladderless decks:** an item that lands on a deck the player can't reach any more, such as the S7 high pier after its bridge is broken, is lost when its 5 s run out.
- Not yet tested on a real phone. *(V5 sign-off: tested by the user on their phone, all good.)*

---

## 3. Round 17: FPS stability (user: "steady 60 FPS … don't reduce visual quality")

### Changes
1. Marcos's shadow silhouette is cached per pose frame (same draw code) and pre-built
   in briefing/countdown/clear. This stops the hero colour sheet being re-decoded on the
   main thread mid-play (cause of the random hitches).
2. Garbage cut: beamBoxDistance (no arrays), arrowContact (no closures), beam sprite keys,
   61 for-of loops → indexed, brick bands out of beam span skipped.

### Measured (stage 3, 3 tiny balls, 15 s, desktop headless)
| | round 16 | round 17 |
|---|---|---|
| Image decodes inside game loop | 4 (max 11.8 ms) | 0 |
| Worst frame script time | 14.8 ms | 7.0 ms |
| Allocation | 2,522 KB/s | 1,144 KB/s |
| Minor GC | 80 / 32 ms | 38 / 17 ms |

### Identity
tests/opt-replay.mjs: identical to round 16 (every frame's state hash + pixel hashes, 5 scenarios).
Test suite pass/fail set unchanged (failures = known pre-existing list).

### Rejected
Keeping sheets as ImageBitmap: Chrome downscales bitmaps without mipmaps → jaggier
dolphins/auras. Removed.

