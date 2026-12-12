# KIKA — the harbor dog: complete specification

**BASELINE = commit `7f7d990` (2026-12-03; formerly tagged `kika-classic-baseline`, tag deleted 2026-12-12, the commit is in `main` history).**
This build (`PopAttack-kika-classic-test.apk` / `-browser.zip`) is the user-declared
UNTOUCHABLE starting point. Kika's file (`web/kika-dog.js`), her atlas
(`web/assets/kika-motions.webp`), and her rules must not change on `main` from this
point forward unless the user explicitly opens a new task. Any new Kika work starts
from this exact behavior and this exact art.

> **V5 (2026-12-10) changes, user-approved:** at stage clear, if her landing spot
> is within 80 px she walks there at 60 px/s with her walk cycle instead of
> leaping (same end spot, 52 px from Marcos); her stage-clear walk-in stops at the
> same distance as her pounce. Round 17 replaced one `for…of` loop in
> `kika-dog.js` with an indexed loop (behaviour identical, replay-verified).
> See [CHANGELOG-V5.md](CHANGELOG-V5.md).

Provenance: original painter + atlas from the Nov 23–26 era (`cf11dfb4`/`423526ef`),
restored after the shadow-only regression (`b5aa4bbf` had gutted the painter) and the
rejected v2 glb-bake (`a2160f6`). Behavior rules are the user-approved retune
(`475ddce`): 8 tiny bites / 3 bigger-ball splits / speed 140 / tiny-only heart roll.

---

## 1. Assets & rendering identity

| Item | Value |
|---|---|
| Atlas file | `web/assets/kika-motions.webp` — 3072×2856 px (16 cols × 192 px, 17 rows × 168 px, 264 cells). **ART v3.2 (current): title-look 3D re-render** — head at −32° full half-face profile; palette/shading copied numerically from the title art; Freestyle geometric ink; wag re-authored from the classic swoosh. Ships frozen in `PopAttackV2.apk` (untouchable baseline)|
| Clips | 11 rows × 24 frames: `idle, walk, run, turn, sitDown, wag, bark, lowCatch, highCatch, chew, shortHop` (row order = `kikaClips` array) |
| Draw call | `ctx.drawImage(kikaMotion, col*192, row*168, 192, 168, -28, -37, 56, 42)` inside a `ctx.scale(dir*1.2, 1.2)` frame → body ≈ 67×50 world px, anchored so her paws sit on `ground` |
| Scale | `kikaScale = 1.2` (const `grown`) |
| Shadow | `drawGroundShade(o.x, o.lift, 12*o.scale, 2.4*o.scale, .58)` — soft ellipse under her, rises with her `lift` during a pounce |
| Painter | `drawKikaAtlas(o)` = flat atlas blit. `o.light`/`o.sky`/`o.slope` are computed in `dogPose()` but **unused** by this flat painter (kept from the shader era) |
| Atlas preload | `<img hidden id="kika-motions">` in `web/index.html` |
| Unused leftovers | `kika-motions-v2.webp`, `kika-jaw-v2.webp`, `kika-mouth-v2.webp` are preloaded and shipped but **nothing draws them** |
| Bite lip anchor | fallback `o.lip = [10.8,-17.5]` (v7 muzzle measured from the new atlas) — no jaw overlay |

## 2. Runtime state & lifecycle

- State object `pup`: `{x, dir, t, age, bite, biteSpan, biteK, biteX, biteY, bark, barked, facing, speed, run, stride, escortSide, launchX}`.
- Module state: `kikaBites` (tiny eaten this stage), `kikaSplits` (bigger balls split this stage), `pupWait`.
- Master switch: `let DOG_ENABLED = true`. If false, `advanceDog` nulls her and `drawDog` returns — she never spawns, draws, or bites.
- `resetDog()` runs on every `loadStage()` → she is cleared at each stage start, `kikaBites`/`kikaSplits` reset, `pupWait = 4 + Math.random()*12` (4–16 s).
- Simulation entry point: `if(balls.length) advanceDog(dt)` inside the playing-mode step. **She only advances while at least one ball exists on the field** (with an empty field she freezes where she stands until the stage clears).
- Draw entry point: `drawDog()` inside `draw()` (skipped in `world`/`ready` modes). She has **no collision** with hero, gulls, shots, or pickups — purely visual + ball consumption.

## 3. Spawn rules (visit logic, per `advanceDog` when `pup === null`)

1. **Rescue override** — she enters immediately (no wait, no roll) if either:
   - clock `time <= 30`, or
   - 12+ edible tiny balls are alive (`tinyCount >= 12`; only counts tiny balls while `kikaBites < 8`).
2. Otherwise all must hold: `stage >= 5` (stages 1–4 never get visits), prey exists for her to chase (nearest tiny or a split target), `pupWait` has counted down to 0 (next wait after a visit: `4 + Math.random()*8` = 4–12 s), and the **42% visit roll** passes (`Math.random() < .42`; a miss re-arms the wait).
3. Entry: spawns at left or right edge (`x = 0` or `W`, random side), walks in, plays `sfx('bark')` once on arrival.

## 4. Prey selection (every frame, with prey on field)

- Tiny balls (`k === 0`) while `kikaBites < 8`: nearest by |Δx| = chase target; the nearest one within reach (`ground - y <= kikaReach()`) = catchable now. `kikaReach() = reboundHeight[0] + sizes[0] ≈ 70.7` world px above ground.
- Bigger balls (`k > 0`) while `kikaSplits < 3` and not already `kikaSplit`: nearest = split target; catchable if within the same reach window.
- Priority: `reachable tiny || nearest tiny || reachable bigger || nearest bigger` — tiny always wins over splits.

## 5. Bite rules — tiny balls

- Limit: **8 tiny bites per stage** (`stageBiteLimit`).
- Grounded prey: strike when `|prey.x - (pup.x + pup.dir*7)| <= 12` (muzzle reach 7 world px + 12 tolerance).
- Airborne prey: strike when `|prey.x - pup.x| <= 9 + max(56, 3.2*(ground - prey.y - 27))` — farther prey gets a longer runway; then she repositions so the muzzle lands 9 px short of the prey, records `launchX`, and pounces.
- `biteHeight = 30`: prey above `ground - 30` is an aerial catch (`high`), below is a planted snap.
- Chomp clock `span`: **1 s when ≥15 balls are alive** ("fast chomp"), else `chompDuration = 2` s. Crossing the threshold mid-chomp rescales the remaining clock without skipping a pose.
- On the catch: ball removed via `pop(i, false, true)` → **+150 points** ("her-style"), `+150` floating label, balloon sfx, **no pop-bubble visual**, **no planned arrow/bomb reward** (the drop-plan slot is consumed but not awarded), heart roll (§7).
- She cannot start a new bite while `bite > 0` (the chomp clock gates eligibility).

## 6. Split rules — bigger balls

- Limit: **3 splits per stage** (`stageSplitLimit`); each bigger ball can be split by her only once (`kikaSplit` flag).
- Same reach/strike windows as tiny prey; she waits in range until she may strike.
- On the split: `pop(i, false, true)` → +150 (as above), and the ball **splits into two children** of `k-1`: launched upward from the parent (`launchY = -bounce[k-1]*.63`), clamped inside the field, `rate*0.97`, gold cycle inherited. This is identical to an arrow-pop split minus the planned reward.

## 7. Heart (extra life) roll

- Chance: **0.05% per eligible stage** (`kikaHeartChance = .0005`).
- Tiny bites only: `pop()` guards `b.k === 0` — splits never spend or win the stage's chance.
- One roll per stage (`kikaHeartRollStage`), max **one heart per run** (`kikaHeartDropped`); both reset on a fresh run *or* a continue (`lives = 3` line in `game.js`).
- Not during overtime. On a win: a `life` boost drops at the bite position.

## 8. Escort (no prey left she can act on)

- She stations beside the hero: target `player.x + 24*escortSide`, clamped 15..W-15; `escortSide` is chosen once per visit (toward free space) and cleared whenever prey appears.
- Within 12 px of station she turns to face the hero's direction instead of crossing through them at reversals.
- Escort pace: `min(140, 65 + |distance|*2.2)`; chase pace: flat **140** (the retuned speed).

## 9. Bark & gull scare

- Once per visit (`barked` flag): if **≥5 active gameplay gulls** are on-screen (not scared, inside the arena), she barks: `pup.bark = 0.6` s + `sfx('bark')`.
- Effect: the **2 nearest gulls** become scared — they bank upward, accelerate to 200+145*panic px/s away on their flee side, beat wings faster, never rebound at edges, and are removed once they leave the extended arena; a "!"-style flash shows for 0.65 s (`play-gulls.js`).
- While `bark > 0` (and not chewing/approaching) she plays the `bark` clip and a floating **"Woof!"** (bold italic 8 px, cream fill `#fff5c0`, outline `#4a322b`) renders at `ground - 36` beside her head.

## 10. Stage-clear celebration

- Trigger: `mode === 'clear'` (or paused-from-clear) after `cheerTime >= clearLeadIn (1 s)`.
- She runs to the hero at ≤225 px/s (duration clamped 0.55–2.35 s by distance) and stops 22 px away on the roomier side (margin check `22*1.55`); easing is quadratic-out (`p*(2-p)`).
- The stage-clear **sit is disabled** (`kikaSit = false`): she arrives and stands (no sitDown/wag).
- A chomp in progress at clear keeps playing through the celebration (bite clock continues via `cheerTime`).
- Visual-only: no new visits, bites, or score during clear.
- (The old "Good job, Kika!" speech-bubble painter was removed from the codebase on 11-27 and is not revived.)

## 11. Animation selection (`kikaCell` — which of the 11 clips plays)

| Condition | Clip | Frame clock `t` |
|---|---|---|
| Chewing, `e < .46` (approach+catch phase) | `lowCatch` (grounded) / `shortHop` (aerial, short run-up) / `highCatch` (aerial, run-up ≥30 px) | `e / .46` |
| Chewing, `e >= .46` | `chew` | `(e - .46) / 1.54` |
| `sit > 0` | `sitDown` while folding (`t = sit`), then `wag` loop | wag: `(time*1.45) % 1` — **dormant: `kikaSit=false`** |
| `turn > .05` | `turn` | `t = turn` |
| Barking | `bark` | `(time*3) % 1` |
| Else, `move < .15` | `idle` | `(time*.7) % 1` |
| Else, `run > .5` | `run` | `(phase / 2π) % 1` |
| Else | `walk` | `(phase / 2π) % 1` |

Frame index = `clipRow*24 + floor(t*24)` clamped 0–23. Cell = 192×168 px.

## 12. Pose dynamics (how the clip is played)

- **Pounce clock** `pouncePoseTime`: travel portion stretches with run distance (peak at `.23 + clamp((run-30)/450, 0, .26)`), while the catch/hold phases stay on the fixed 2 s (or 1 s) bite lock — the snap always lands at the pose apex.
- **Aerial lift** `chompLift`: parabola `height*4t(1-t)` peaking at `t = .46` s of flight, `height = ground - biteY - 30` — she meets airborne prey at its apex; low prey stays planted.
- **Horizontal carry** `pounceX`: forward drift `1-(1-t)^1.25` from `launchX` — she keeps travelling as the ascent flattens.
- **Gape** (jaw open, drives the catch frames' timing): ramps in over .18 s, holds, then two decaying sine bounces (`0.60`, `0.35` amplitudes) and closes by `e = 1.32`; while barking: `.4 + .4*sin(bark*26)`.
- **Head aim**: `atan2` toward the prey, clamped −1.15..0.93 rad, scaled by the bite envelope.
- **Ball-in-mouth visual**: for `e < .34` the caught ball (its color tile) is drawn shrinking into her muzzle — radius `sizes[biteK] * (1 - clamp((e-.23)/.11))` — so the swallow completes at `e = .34`; position eases from the catch point to the lip anchor `[21,15]`.
- **Facing** turns at ≤6.25 rad/s (no instant flips); **run blend** = `clamp((speed-78)/59, 0, 1)` smoothed with `1-e^(-12dt)`; **stride** advances `2π` per 16–34 px travelled (faster when running).

## 13. Constants (exact shipped values)

```
stageBiteLimit   = 8      // tiny bites per stage
stageSplitLimit  = 3      // bigger-ball splits per stage
kikaScale        = 1.2    // draw scale
kikaSit          = false  // stage-clear sit switch (off: she stands)
chompDuration    = 2      // s; bite lock (1 s when balls.length >= 15)
biteHeight       = 30     // px; aerial threshold above ground
kikaReach()      = reboundHeight[0] + sizes[0] ≈ 70.7 px   // reach window
visit roll       = .42    // 42% chance per armed attempt
visit wait       = 4–16 s initial, 4–12 s between visits
rescue           = time <= 30 || edibleTinyCount >= 12
stage gate       = stage >= 5 for non-rescue visits
chase pace       = 140    // px/s
escort pace      = min(140, 65 + |d|*2.2)
escort offset    = 24 px, clamped 15..W-15, face-hero within 12 px
turn rate        = 6.25 rad/s
run blend        = (speed - 78) / 59
stride cycle     = 2π per (16 + 18*run) px
pounce runway    = 9 + max(56, 3.2*(height - 27)) px (airborne); 12 px grounded
muzzle offset    = 7 px; lip anchor [21, 15]
her score        = 150 per bite or split (no planned drop awarded)
heart chance     = .0005 per eligible stage, tiny-only, 1/run
bark             = 0.6 s, needs >=5 on-screen gulls, scares 2 nearest
clear approach   = <=225 px/s, stop 22 px from hero, after 1 s lead-in
draw             = 56x42 px cell from (‑28, ‑37), scaled 1.2
shadow           = 14.4 x 2.88 world px ellipse, alpha .58
```

## 14. Integration points (the only places Kika touches the rest of the game)

| File:line (≈) | Hook |
|---|---|
| `game.js` — `pop(i,pulse,eaten)` | eaten branch: heart roll guard `!overtime && b.k===0 && !kikaHeartDropped && kikaHeartRollStage!==stage`; eaten ⇒ value 150, no pop visual, no planned drop; bigger balls still split into children |
| `game.js:27-28` | `kikaHeartChance`/`kikaHeartDropped`/`kikaHeartRollStage` declarations |
| `game.js` — run/continue reset | heart vars reset + `lives=3` |
| `game.js` — `loadStage()` | `resetDog()` per stage |
| `game.js:430` | `if(balls.length) advanceDog(dt)` — her only simulation tick |
| `game.js` — `draw()` | `drawDog()` after balls/gulls/snacks (she draws over the field, under HUD) |
| `game.js` — `sfx('bark')` | sample `bark` in `sample-bank-opus.js` (built from `sample-bank.js` by `tools/build_opus_audio.py`) |
| `play-gulls.js` | `scared/panic/fleeSide` flee behavior she triggers |

## 15. Test coverage (guarding this baseline)

- `tests/stage-integration.mjs` — she must be live on the playing field (enabled contract).
- `tests/kika-live.mjs` — full behavior sweep: rescue spawn, tiny bite + eat, bigger-ball split with children, escort station-keeping, tiny-only heart roll, finite poses, atlas `3072×2856` loaded, and the **shadow-only regression guard** (pixel-diff of the `#game` canvas with/without her must exceed 200 changed pixels in her body band; measured 405) + proof crop `proof-kika-original.png`.
- `tests/fullhd.mjs` — full-HD frame run asserts the atlas dimensions and a live companion across all 10 stages.
- Contract after this baseline: any change that turns her into shadow-only, disables her, or swaps the atlas **fails the sweep**.

## 16. Rejection history (do not resurrect without an explicit ask)

v2 glb-bake atlas + jaw/mouth overlays (`a2160f6`) — user: "kika is still broken".
The v3 puppet, v4 fill-layer, and v5 liquify atlas attempts were also rejected; the
v5/v6 IK re-rig (`~/kika-v5`) was abandoned before approval. The current classic
painter + original atlas is the only user-approved look.

## 2026-12-03 - art v3.3 (frozen as PopAttackV3)
Black tail tip added per user reference image: pure per-frame TEXTURE recolor
(kika-v7/recolor_tail_v1.py) of the existing 264 renders - no rebake, no
re-render, rig/animation identical. Cream tail-tip fur keyed (L>0.50,
sat<0.62, tail zone x<0.5/y<0.7), darkened to near-black with luminance
feathering; stable 457-773 changed px/frame (no flicker). Both SD and HD
atlases repacked (kika-v7/pack_atlases.py, bare quality=92 - the original
encoder settings). Frozen: PopAttackV3.apk / PopAttackV3-browser.zip + tag.
