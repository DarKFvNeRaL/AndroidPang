# POP ATTACK — AndroidPang

Branch: `arena/ae4936c0-androidpang`.

## Current state — read this first

**Marco is the only character on screen.** Kika is disabled (`DOG_ENABLED=false` in
`web/kika-dog.js`); her code, art and hooks are all intact and she comes back by
flipping that one switch.

**Marco is a rigged 3D model in Normal graphics.** The supplied
`web/assets/hero_walk.glb` (41 joints, one 1.04 s walk clip) and the separate
`web/assets/gun.glb` are rendered by `web/marcos3d.js` with three.js into an
offscreen WebGL tile. `drawClip()` composites that tile through the same feet pivot,
mirror, recoil and aura transform the sprite used, so no gameplay code or collision
changed. The walk clip plays while he moves and holds a two-handed pose on the gun
when still. Low graphics and browsers without WebGL keep the drawn 2D atlases below.

**The 2D fallback has two drawn atlases.** `web/assets/hero-idle.webp` is a 12-cell
front-view breathing idle and `web/assets/hero-run.webp` is an 11-cell side-view run,
both built from the artist's supplied sheets by `tools/build_hero_atlas.py`. The
stride clock selects the run cell. Both are 28×56 per cell with the soles on the
bottom edge; those are real redrawn poses, not warps of a still.

Still missing in both renderers: an aim/shoot pose, a climb pose, and a hatch pose.
Those states reuse the standing drawing. Adding them means drawing them, same as the
run was.

**The sprite is 28×56 and `heroSize` is 56, so the blit is 1:1.** Those two must stay
in agreement. The builder used to emit 144-tall art that the game drew at 56, which
made every frame a non-integer 0.39 nearest-neighbour squash that scattered the edge
pixels into specks. If you change `heroSize`, re-run the builder.

**Nothing may draw outside his alpha.** `coreShadow()` clips its shade to the sprite's
own footprint, so it cannot halo him. That rule exists because an offset *bright*
silhouette is what produced the white outline he reported twice; see the 2026-11-25
entry in `HANDOVER.md` before adding any glow, rim or outline.

**The 3D assets were optimised for the phone.** The supplied GLBs were 38–51 MB
each with ~500k triangles and 8192² PNG textures. Seam-aware vertex clustering and
1024² JPEG textures bring them to 16.6 MB (107k triangles, rig + clip intact) and
5.4 MB (70k triangles). The original archive is outside the repo under
`C:\Users\fvner\OneDrive\Documents\PopAttack\artwork\Marcos3Dmodelpack\`, together
with `optimize.py` (usage: `python optimize.py source.glb out.glb cell texture_size`).
Re-run `tools/build_marcos_game_data.py` after changing either GLB. `three.min.js`
and `GLTFLoader.js` are vendored at `web/` so the build stays offline. There is no
reflection pass or ray tracing; the model only replaces the hero blit.

**The hero is deliberately small.** He is drawn 56 units tall in a 1280×720 field and
his hitbox is 52. That is not an oversight — it is what fits inside the shield aura
and what the rest of the tuning assumes. See *Changing Marco's size* under
[Art and preview](#art-and-preview) before you change either number.

### Known bugs and open work

| Issue | State |
| --- | --- |
| Run / idle animation | **Done in both renderers.** 3D walk clip in `hero_walk.glb`; 11-cell `hero-run.webp` and 12-cell `hero-idle.webp` on the 2D fallback. |
| Aim / shoot / climb / hatch poses | Open. The 3D clip is a walk only; those states reuse the walk pose. Needs new clips. |
| Gun attachment | Static transform, not bone-parented: hand position is tuned for the walk pose, so a future aim/climb clip needs its own gun offset. |
| Shaders / reflections / ray tracing requested | **Not implemented.** three.js draws the supplied textures with hemisphere + directional light. No reflection pass or ray tracing. |
| Frame rate on a physical phone | Never measured from this sandbox. The 3D path draws ~177k triangles/frame with skinning; this is the main unmeasured risk. |
| Visual checks | This build **was** sight-checked in a browser (title, live gameplay, walk key, single hero). Physical Android visuals and FPS remain unmeasured. |
| `tools/build_hero_art.py` | Dead. Its `hero-idle`/`hero-run`/`hero-shoot` output is loaded by nothing. Safe to delete. |
| `web/sculpt.js`, `web/hero3d.js`, `hero-poses.webp` | Stale. `hero3d.js` is never loaded by `index.html`, and `hero-poses.webp` is not in the tree. Editing them changes nothing on screen. |
| Ladder latch on two-column stacks | Raised by the user in feedback, never confirmed fixed. Re-check before closing. |
| `web/bricks.js` `temporaryRule1` | Still `true`. Stage 1's leftmost glass drops a shield, rightmost drops green. Set `false` to retire it. |

## Current build

| File | Where |
| --- | --- |
| `PopAttack-test.apk` | Signed test build with the rigged 3D hero, hand-tracked gun, bob and recoil. **Committed on `arena/ae4936c0-androidpang`** — 63,046,074 B, sha256 `e18e8433687da8ccedd130abbde2b889dcd360e37d69d6eb0fa6c5a1fdb42816`. |
| `PopAttack.html` / `PopAttack-browser.zip` | Offline browser build. Generated, **not** committed (`.gitignore`). |
| `Pop-Panic.apk` | The 401 KB Android shell. Committed — `tools/package.py` repacks it, so it is a source file. |

The signed APK needs the same signing key as the installed app to update in place; a
different key means uninstalling first, which clears the saved best score.

Downloads are private to the repo. The plain link is
`https://github.com/DarKFvNeRaL/AndroidPang/blob/arena/ae4936c0-androidpang/PopAttack-test.apk?raw=true`
— you must be signed in to GitHub to use it.

Backups of the built files are also kept on the PC at
`C:\Users\fvner\Documents\PopAttack`, along with the older `mainbuild.apk` /
`testbuild.apk` A/B pair, the title GIFs and the painted sculpt `.glb` sources.

`PopAttack-test.apk` is the one tracked binary; every other ~40 MB build goes to the
PC folder so the repository's history does not grow by 40 MB per rebuild.

**To rebuild:**

```bash
# Marco's sprite, only when art/marco-model-pixel.png changes (needs Pillow + NumPy)
/tmp/pwenv/bin/python tools/build_hero_sprite.py art/marco-model-pixel.png

# After changing hero_walk.glb or gun.glb, regenerate the embedded base64 data:
python3 tools/build_marcos_game_data.py

python3 tools/standalone.py       # -> PopAttack.html + PopAttack-browser.zip
python3 tools/package.py          # -> build/PopAttack-unsigned.apk
python3 tools/sign_apkv2.py build/PopAttack-unsigned.apk PopAttack-test.apk \
    --key /tmp/tkey/key.pem --cert /tmp/tkey/cert.pem
python3 tools/sign_apkv2.py --verify --cert /tmp/tkey/cert.pem PopAttack-test.apk
```

On Windows, run those commands with `$env:PYTHONUTF8='1'` (the stdlib builders use
`read_text()` without an encoding) and add `C:\Program Files\Git\usr\bin` to `PATH`
so the signer's `openssl` calls resolve. The test key is generated per session and
is deliberately outside the repo, e.g. `C:\Users\fvner\AppData\Local\Temp\opencode\tkey`;
a fresh key means the phone must uninstall the old build first, which clears the
saved best score.

`build/` is git-ignored, so throwaway builds can sit there. Copy anything you want
to keep into `C:\Users\fvner\Documents\PopAttack`.

`tools/standalone.py` and `tools/package.py` are **standard library only** — no venv
needed. Only `build_hero_sprite.py` needs Pillow/NumPy, and `sign_apkv2.py` needs
`cryptography`. Bare `--verify` errors; it must be given `--cert`.

Unsigned build from `.gitignore`: `PopAttack.html` and `PopAttack-unsigned.apk` are
ignored, so commit only `PopAttack-test.apk` after a build.

What is in that build, with digests, is in [`RELEASE-build-2026-11-20.md`](RELEASE-build-2026-11-20.md);
the sculpt-only renderer it ships is described below.

Continuing development? Read [HANDOVER.md](HANDOVER.md) first.

A ten-stage, Super Pang–style harbor arcade game. The original Android WebView game is not committed either; the source and its signed build were kept alongside it. The separately test-signed texture and lighting edition was `testbuild.apk` (now in the PC folder) (previous signed builds were named `Pop-Panic-Harbor-Test.apk`). It has the same package name but a different signer: use a clean device/profile, or uninstall the original first (which removes its saved best score). That file holds that slot until the next signed build.

Every stage starts with at least one largest-size ball. All ten ball trajectory speeds are 15% lower than the S20 recovery build (`192eb74`); their relative difficulty ramp and rebound heights are unchanged. The campaign opens with one slow big ball and adds one starting ball each stage. Midnight Marina opens with ten balls, five of them large and grants 135 seconds to pop them. Balls stay still for the first second after the countdown. All four ball radii, including hitboxes, are 10% smaller than the previous build (largest radius 37.3635 units); the material uses 98% opacity in both graphics modes. Each child is still half its parent’s diameter. Balls rebound immediately on floor contact, and popped bubbles shed curved, reflective fragments. Each big ball splits into two medium balls, each medium into two small balls, and each small into two tiny balls. One hit pops a tiny ball: 15 hits clear the entire family. Each split slows its descendants by another 3%, with no change to other families.

The harbor progresses through ten lighting keys, from warm morning light through blue noon and coral sunset to a high moon at midnight. At stage clear, equipment resets immediately while the equipped shield aura fades visually over 1.8 seconds. After one active second, the celebration and its music begin. Neither clear celebration enlarges the hero. On a solo clear the hero turns toward you and brings a five-fingered peace sign toward the camera. If Kika is present he pets her instead. Only Pause is available during the five-second Stage Clear salute. Pause freezes the gesture, not the five-second deadline. At the deadline the top-center **Tap for next stage** prompt replaces even a paused clear screen; early inputs are ignored, not queued. Tap anywhere to start the next countdown; holding a touch through the lock does not advance. Stage ten instead shows the world-clear sign and current score. Every stage starts with a 3–2–1 countdown; a play gesture reduces the remaining countdown to at most one second. The pause button or P freezes the countdown; Resume continues from the same point. The hero keeps his head up while running: it turns about the base of the neck and cancels the forward lean, the twice-per-stride chest pitch and the roll onto the stance leg, with a small backward bias so he reads as looking forward rather than down. Standing still is untouched. The player runs at **123.2 world units/second**. Catch the red speed boots to run at **154 world units/second** until an unshielded life loss, stage clear or timeout. A blue shield absorbs the hit without costing the boots; green invincibility protects the whole loadout from hits, poop jams and gull slows. A lost heart flies from the impact to the center and breaks apart. The hero wears red speed shoes with white cuffs and gold buckles while boosted. Boots do not stack.

The first gull enters after ten seconds of active play in every stage. Faster gulls on later stages mirror a ball’s horizontal direction without altering its speed or bounce angle. A gull can deflect a particular ball only once, and a deflected ball is immune to all gulls for ten active-play seconds. Each bird can also hit the hero only once, with a shared ten-second protection window against other gulls. A gull at boot or body height halves your current run speed for two seconds without costing a life; at most two can be present on stages 1–4, four on 5–7, and five on 8–10. After a kill or departure, new arrivals wait at least three active seconds (randomized 3–6 s delay). Each surviving bird flies off at the end of its eight-second visit. Shoot one for 150 points, a burst of feathers, and a 1% chance of a boxed extra life. Kika barks once per visit, only with five or more gulls on screen. The two nearest flee; the bark gives no points or items. With the existing gull caps, that flock size is possible only on stages 8–10. Shot gull and brick drop rates are listed below. Pick up the burning-wick bomb to turn balls red (green protection takes color priority) and split every non-tiny ball one generation per second; tiny balls survive. Lives are capped at five. Living gulls can release fruit (5.15% total across the three varieties) or poop (5.15%) per attempt at any height: fruit gives 75 points when caught or shot, poop jams firing for two seconds when collected or gives 1,000 points if shot in flight. Each disappears five seconds after release. Pickup boxes are 50% larger, with shallower sides and the same bronze finish; check the inset icon. Kika, the harbor dog, animated with a face and coat based on the supplied photos and a quadruped gait whose limbs move on separate phases, can chase and eat tiny balls on the ground or in the air by jumping, but never eats larger ones. Once Kika appears she stays through the rest of the level, following you between bites and pivoting her body with you. Twelve or more tiny balls immediately summon Kika in any level. Otherwise, in levels 1–5 Kika waits until 30 seconds remaining; levels 6–10 also allow random earlier visits if tiny prey is present. At 30 seconds she is guaranteed in every level. She still eats only tiny balls. With 15 or more balls of any size on screen, her bite cycle runs at double speed (one active second instead of two). Crossing the threshold during a bite changes the remaining animation speed without skipping a pose. Kika eats at most 20 tiny balls per stage attempt, across normal time and overtime combined. She then escorts the hero instead. Each catch scores 150. Her first non-overtime catch each stage gets a 0.05% (1 in 2,000) chance to drop a boxed extra life. If she misses, she can try again next stage. Once she drops a heart, no other bite can drop one until a new run or a continue, even if the heart was not collected. A continue also renews the chance on the replayed stage. Overtime bites neither drop items nor spend the roll. Each catch triggers a cartoon chomp timed to that cycle: Kika plants her paws for low catches and starts farther back for airborne prey, following a long, shallow arc that levels out as she bites, stretching her hind paws back from the hips and both forelegs toward the catch, and closing her hinged jaw through the catch before two smaller chews. The hero cheers “Go, Kika!” once on her entrance. Tiny balls above their normal rebound arc must descend first. Kika is uniformly 20% larger than the S21 baseline and stays at that scale throughout the stage. When present at stage clear she runs to the hero, stopping beside him on all four paws -- she no longer sits or wags there -- while he strokes her head and says “Good job, Kika!” aloud and in a comic balloon. At zero the stage continues in overtime: quarter base movement speed, single arrow, no boosts until the next stage. Each stage's brickwork comes from an authored layout table, so the difficulty ramps by design rather than by a random roll: stage 1 has one flat deck and nothing to climb, stage 2 two low islands, stages 3–5 a single tower at two or three heights, stages 6–8 two towers with clay bridging the gap between them, and stages 9–10 three or four towers at three heights, staggered. Every tower is an unbreakable deck with breakable clay stacked outside its ladder rails and a skirt of clay a course lower, so each one reads as a small puzzle of what to shoot first. Which towers are climbable and on which end is part of that table. Breakable blocks are translucent blue-glass prisms with polished bevels, a reflected harbor horizon and a bright lower caustic; they have the same thickness as the long decks; reinforced decks are almost-black timber with intact steel bands. Bricks bounce balls and block arrows. Short bricks award 50 points and can drop at most one item; long reinforced platforms cannot be destroyed. When a reinforced platform blocks a small brick, polished steel rescue ladders appear on the left (45%), right (45%), or both ends (10%). Only the top deck of a stack carries the ladder ends; lower decks stop flush against the shaft, so the shaft is capped once. Stacked decks share one continuous shaft per chosen side; hold up or down to continue past an intermediate landing, or release to stop and fire at any rung. While stopped you can shuffle across the rungs, staying inside the ladder itself; hold left or right a moment longer and Marcos lets go and drops from that height, so the ladder has no invisible wall. Glass stays clear of the deck itself but draws in front of a shaft it crosses. The hero stops at an obstructed rung; shoot the glass from below to open the route. Arrows stop at the underside even under the hinged ends. At the top, the hero braces on the lip and steps through the hinged end onto the platform; pressing down at either ladder reverses the move. Both hands are busy until the step is complete. The analog stick reads eight sectors, so a diagonal drag walks and climbs at once. Move to either ladder and drag up on the fixed stick (or hold **↑** / **E**) to climb. The hero climbs and descends facing the steps with the launcher slung across his back, and waves his arms if he falls from any height, including a stair. Acceleration builds with distance fallen. The hero can land on any reinforced beam crossed from above, not only ladder decks. Release the ladder control to stop and fire at any height; hold again to continue. Stand on the platform to shoot; walk off or drag down (or hold **↓** / **S**) at an edge to descend. A damaging body hit, including a shield break, pops the ball exactly like a shot: tiny balls disappear and both children of every larger ball launch upward, one left and one right. During green aura, contact pops tiny balls but leaves larger balls intact; poop cannot jam the launcher and gulls cannot slow the hero. Post-hit grace alone does not pop balls. Only balls count toward stage clear. Bright green is reserved for the 2–5 second green aura. All tiers flash during the last second of protection. Even during a bomb cascade, all tiers stay bright green for the duration of the aura; their real colors return immediately afterward. Starting colors are drawn without replacement from seven ordinary colors (scarlet, violet, gold, sky blue, rose, tangerine and turquoise), refilling only after all seven are used. Both children inherit their parent’s color on every split except at the tiniest tier, whose underlying color is Ferrari red. Crossing 20,000, 100,000 and 1,000,000 points grants one extra life at each milestone, up to five hearts. Continues retain the score and do not renew reached milestones. Stage Clear counts its time bonus first, then shows the points remaining to the next milestone (or that all three are complete).

The hero glows blue inside a blue shield, or green while the green aura is active. At stage clear the spoken “Good job, Kika!” waits one active celebration second and only plays if she was present. The footer shows only the time of day. The selected hero voice cheers “Yeahhh!” for blue shields and “Alright!” for green auras. Twin arrows have a new two-stroke shotgun pump and latch, poop contact a fart, the bomb a blast, and wood a short dry snap. Duplicate active boosts still award +500 silently. The former coin cues now play Kika’s bark, and “Go, Kika!” is 3 dB louder. The Sound option mutes all of them.

The menu, play, stage-clear and game-over MP3s are bundled offline. The loss track plays once after the hero finishes saying “Game over,” and stops on retry or return to menu. Fruit pickups use one 84 ms bite. The Android wrapper enables autoplay for the offline menu. Browsers that block autoplay offer **Play menu music** on the title screen. Starting each stage switches to gameplay music; clearing it stops the gameplay track and leaves a one-second musical rest before the clear track, within the existing five-second transition. Pause keeps the track playing and reduces FX to 60% of the selected level; paused music is a further 2 dB quieter (about 47.7% of its unpaused level). **Quit to main menu** restarts the intro. Options has separate saved FX and Music switches and 0–100% sliders below Show framerate. With both channels enabled at 100%, music sits 4 dB below the matched FX reference; mute and backgrounding silence music. A clean shot uses a short bow snap; a jammed trigger plays a sampled error buzz. Speed boots play a 0.84-second F1 V8 acceleration and upshift edited from a single-car track recording. Resuming freezes the simulation for one second. The analog and fire indicators stay fixed in the black strip. Field gestures and two-finger input still work.

All effects use a sample bank rather than oscillator beeps. Hits, gulls, the bow release, bark, fruit crunch and clock tick have dedicated clips. The hero says “Game over” during the final crying pose. Clips have matched active loudness and peak control; a shared compressor handles overlapping voices. See [audio credits](web/assets/foley-license.txt). `tools/build_foley.py` rebuilds the bank from `art/audio-sources` (miniaudio, numpy, scipy).

Game Over, Game Paused and Stage Clear use baked extruded neon letters; reduced motion keeps a static glow. Normal graphics includes one-bounce **baked water reflections** from the harbor sky, a live boat reflection, stage lighting and ground-plane cast shadows for the hero, balls, gulls, grounded Kika and drops: five progressively blended detail levels, with direction and length set by the stage light. All ten harbors now also have a smaller right-bank village. Single-bounce reflection rays are baked for its glass, terracotta roofs and curved dome using each stage’s sun or moon; broken reflections carry the village colors onto the water. In stages 6–7, low sunlight catches individual panes, roof tile ridges and the domes on both banks in amber. Stages 8–10 use cooler silver-blue glints. These highlights are visible in the still panoramas. Rebuild the panoramas with `python3 tools/harbor_clock.py`, then the animated water atlas with `python3 tools/harbor_reflection.py` (Pillow and NumPy). No hardware ray tracing is required.

Start Game opens a six-second **World 3 — Earth** arrival sequence before the stage 1 countdown. Continues return directly to their stage. Quit to main menu from Pause asks for confirmation; cancel keeps the game paused. Quit game, below Options, asks for confirmation before destroying the WebView and removing the Android game task from Recents. In browsers that cannot close their own tab, it silences the game and shows a close-tab message. Two compact brushed-metal time-circuit panels sit at mirrored insets (including cutout clearance) over the harbor without a full-width shaded strip. The HUD is 40% smaller than the previous version. Pause sits inside the Lives/Continues housing, enlarged 20% independently of the meters. The optional FPS badge sits inside the Score/Stage/Time housing at its original display size; only the current stage number is displayed. Red nameplates identify Score, Stage, Time, Lives and Continues; a bundled seven-segment font lights the numeric readouts, while Lives keeps its pixel hearts. Fruit, poop and non-life gull boxes fall 35% slower than the previous build. Heart boxes, expiry times and non-gull loot are unchanged.

The 64-frame, 25 fps animated title mascot ships as `Pop-Panic-title-marcos.gif` in the PC folder (1920×1080). The menu uses the same frames, cropped and encoded in WebP, with a still for reduced motion. Vera runs the same 64-frame loop at the same phase (`tools/title_motion.py` holds the shared curves), so the two badges bob and sway together. The inked hero wears the same tether launcher as the gameplay model instead of a side pouch. The sculpted-look portrait casts a soft shadow on the badge; its rounded gold rim reflects two studio lights. These effects are baked, not rendered on the phone. Rebuild from `art/title-heroes/marcos-sculpt.png` with `tools/title_marcos.py` (Pillow, NumPy and Node.js).

The yellow, red and blue **POP ATTACK** title has ink outlines and a beveled face that rocks in perspective. Its neon glow follows the lettering colors; GAME PAUSED, GAME OVER and STAGE CLEAR use the same yellow/red/blue treatment. Reduced motion shows it still. Rebuild the transparent wordmark with `python3 tools/attack_title.py`. The title screen places the hero on the left and Kika on the right, facing him, tilting her head and wagging her tail. `Pop-Panic-title-kika.gif` is the 640×640 transparent, 25 fps loop. It and the menu WebP/still are committed outputs; the one-off keying script that produced them is no longer kept.

## Art and preview

Run `python3 -m http.server 8000 --directory web` and open the local server.

### Rebuilding the shipped art

The generated WebP art is committed, so no bake is needed to play or build. The one tool per asset family:

| Output in `web/assets/` | Tool | Needs |
| --- | --- | --- |
| **`hero-stand.webp`** (Marco standing / idle) | **`tools/build_hero_sprite.py`** | **Pillow, NumPy** |
| **`hero-run.webp`** (Marco run, 12 cells) | **`tools/build_hero_run.py`** (from `art/run-cycle-sheet.png`) | **Pillow, NumPy** |
| `ball-materials.webp`, `ball-preview.webp` | `tools/bake_materials.mjs` | Chromium + playwright-core |
| `kika-motions.webp`, `dog-sit.webp` | `tools/kika_atlas.py` | Pillow, NumPy |
| `title-marcos-wave.webp`, `title-marcos-still.webp` | `tools/title_marcos.py` | Pillow, NumPy, Node.js |
| `neon-*.webp`, `pop-attack.webp`, `world-clear.webp` | `tools/neon_title.py`, `tools/circuit_hud.py` | Pillow, NumPy |
| `gull-*.webp` | `tools/gull_atlas.py`, `tools/gull_items.py` | Pillow, NumPy |
| `dolphin-*.webp` | `tools/dolphin_coat.py`, `tools/dolphin_spray.py` | Pillow, NumPy |
| `harbor-01…10.webp` | `tools/harbor_clock.py` (+ `harbor_village.py`, `harbor_water.py`) | Pillow, NumPy |
| `water-reflections.webp` | `tools/harbor_reflection.py` | NumPy |
| `gold-aura.webp`, `aura.webp` | `tools/lightning_aura.py` | Pillow, NumPy |
| `samples` in `sample-bank.js` | `tools/build_foley.py` | miniaudio, NumPy, SciPy |

**How the hero is drawn.** `web/sculpt-play.js` is the presentation adapter. It draws
one still image — `web/assets/hero-stand.webp` — for every state. There is no live
shader, no mesh and no baked pose sheet: `web/sculpt.js`, `web/sculpt.js`'s pose
atlas (`hero-poses.webp`) and `web/hero3d.js` are **not loaded by `index.html`**, so
editing them changes nothing on screen. Kika has her own renderer in
`web/kika-dog.js` and is switched off (`DOG_ENABLED=false`).

**Changing Marco's size.** Two numbers, and they must agree:

- `heroSize` in `web/sculpt-play.js` — how tall he is **drawn**, in field units on a
  1280×720 field. Currently **56**.
- `heroHeight` in `web/game.js` — his **collision** height. Currently **52**, i.e.
  drawn height minus a little so the box stops above his soles.

He was drawn at 144 for one build, which was far too large and burst out of the
shield aura; see the aura maths below. 56 is the number the rest of the game was
tuned around — the `10.8` half-width in the ball-collision test and the `9` snack
radius both assume a hero of roughly this size.

**Fitting inside the aura.** `drawShieldLayer()` in `web/boosts.js` scales the flame
by `heroSpriteSize/55`, but **`heroSpriteSize` is never assigned anywhere in the
codebase**, so that expression always returns `55/55 = 1`. The flame is therefore
frozen at its literal envelope: **47 wide, 58 tall above the soles**. At `heroSize=56`
Marco is 28 wide × 56 tall, leaving 9.5 units clear on each side and 2 above his head.
Anything above about **58** tall or **47** wide will draw outside the flame. If you
ever want a bigger hero, set `var heroSpriteSize` in `sculpt-play.js` as well and the
aura will scale with him.

`tools/build_hero_art.py` is the superseded hand-authored atlas generator; nothing
loads `hero-idle`/`hero-run`/`hero-shoot` or `hero-art.json`, so its output is unused.


`ball-preview.webp` is the same sheet at half size; `tools/package.py` inlines the four WebGL textures, which the browser build keeps as separate files. The hero is the one still image `web/assets/hero-stand.webp`, drawn by `web/sculpt-play.js`; there is no WebGL hero today. `web/sculpt.js` and the baked pose atlas it used to feed are still in the tree but are **not loaded by `index.html`**, so they do not run. Tap the right half of the screen (playfield or black strip) or press Space for a single barbed-wire arrow. No repeat or queued shot: wait until both the arrow and retracting rope vanish, then press again. Only non-tiny balls can release scheduled ball loot. Tiny balls never drop items from shots or hero contact; only Kika’s special bite-heart rule can award one. See the drop table for stage rolls. Arrows fly at 321.4 units/s (7% below the original 345.6); reel time is unchanged. Walk into the twin-arrow icon to unlock a second arrow slot for the rest of the stage. Each press fires one arrow straight up from the center of the character, independent of facing; the second slot has a golden cable, including during retraction. You choose when to fire the second; each slot becomes available as soon as its own rope disappears. Catch a clock for 2–5 seconds of half-speed ball motion, including newly split children; the hero and stage timer run normally. Clock, green aura, poop jams and gull slow display countdown numbers at the top center. Collecting a green aura grants 2–5 active-play seconds of invincibility, without consuming a stored blue shield. The shield’s blue light follows the hero’s silhouette and spills onto the quay around his boots. It absorbs one ball touch, bursts, then gives one second of protection. Harder stages have better boost odds. Up to two shields can drop on separate pops in one stage; collecting an already-active boost awards 500 points instead of stacking. Every boost expires after five seconds on the ground (paused time and falling time do not count). All boosts reset between stages. Character stride and pose recovery remain independent. `web/materials.js` uses pre-rendered stage-lit spheres and projects their shadows onto the quay. Ball and pop art is prepared during the stage countdown so the first split does not have to generate textures during play. A moving sailboat, gulls and whitecaps (`web/harbor-life.js`) animate even without animated-image playback. Drag on the left half of the screen to choose a direction with the fixed stick. The black thumb strip and its two indicators are 30% smaller; the left and right halves of the playfield still accept input. At 8 pixels of travel, walking or climbing starts at full current speed; dragging farther does not accelerate. Return to center or lift to stop. A right-side press fires once on contact. Holding, sliding or lifting that finger never repeats a shot or changes the left finger’s steering; either finger can land first. A blocked shot is not queued. Each new run has three continues, shown after the life hearts. **Continue?** restarts the failed stage with three lives and the current score. Once all three are spent, **Play again** starts stage 1 with three lives, three continues and zero score. **Main menu** remains available; the saved best score is retained. The title screen shows the harbor without the hero, balls, HUD or controls. Open **Options** below Start Game (or from the pause screen) to toggle sound or low graphics. Normal graphics targets up to 60 FPS when the display and hardware allow. The playfield automatically uses its measured viewport size × the current device pixel ratio, including after rotation or display-density changes. This follows the active OS display resolution, not a forced panel mode. Low graphics keeps that native render resolution, targets up to 60 FPS, and uses pre-rendered Kika poses while disabling background motion, live reflections/lighting effects and world shadows; foreground animations and gameplay effects remain enabled. Balls, arrows, pickups and the player still move normally; stage timing and collisions are unchanged. The optional **Show framerate** switch displays actual rendered frames per second at the top left without changing either graphics mode. All switches are saved locally where storage is available. Android stays immersive; the browser version requests fullscreen on Start where permitted. There is no fullscreen toggle. `web/game.js` controls the size-dependent rebound heights, collisions and input.

The lives meter always has five slots (three filled at the start). Active readouts stack at the top center: **Invencible**, **Time manipulation**, **Jammed**, then **Slowed**. A bomb cascade takes over the stack, showing **PopATTACK** only on actual split waves. Other notices return if still active after the final flash. Notices have brighter glow without opaque panels. The wordmark appears with the pop frames and disappears between waves; tiny-only pickups do not flash. Reduced motion keeps the glow static.

The hero’s run alternates planted steps and tucked-knee recovery, with the two-handed launcher following each stride. A damped upper-body lean responds to starts, stops and reversals; a fall ends with knee compression proportional to landing speed. These are visual responses only, not input smoothing or different collision bounds. [Movement preview](art/hero-footwork.gif).

Options keeps the existing picture levels and offers three saved saturation presets: **Normal** (default, unchanged), **Vivid** (+15%), and **Cinematic** (−10%). In a short viewport, drag the wide gold scrollbar on the right or use the wheel over it. The setting rows themselves do not scroll on swipe or wheel. Bricks have textured tops, bevels and shaded ends; ladders stand out from the platforms on mounting brackets, with projecting treads, shaded rail sides and a wider stance at the feet. Both project shadows onto the quay in normal graphics. Kika uses the hero’s dark ink contour in every gameplay pose. Center notices have extruded edges and a quick metallic shimmer. Game Paused and Stage Clear share a 1.4-second light sweep; PopATTACK shimmers rapidly during each bomb wave (static with reduced motion).

## Full HD artwork

The ten stage backdrops are finished at 1920×1080 from the original harbor painting. Twin harpoons and the smiling brass clock use scalable vector faces in supersampled crate tiles. Ball glass is baked at 256px per sphere with smaller filtered copies for each split tier; the pop animation uses 198px frames. The hero has 256px reference-derived face/clothing maps and extra sampling during close-ups. Kika and the gulls are rendered offline with antialiased silhouettes, preserving frame timing and avoiding a full-screen sharpening pass on the phone. See the [gameplay preview](art/hd-harbor-preview.jpg).

## Item drop rates

Each range progresses linearly from stage 1 to 10. The five common boosts are twin arrows, blue shield, speed boots, clock and bomb.

| Source | Each common boost | Green aura | Extra life |
|---|---:|---:|---:|
| Balls (per stage attempt) | 11% → 25% | 5% → 11% | 1% |
| Shot gull (one exclusive roll) | 8% → 15% | 5% → 8% | 1% |
| Breakable brick (one exclusive roll) | 5% → 15% | 5% → 15% | 1% |

Successful ball boost rolls get one conditional second roll at the same rate (never for a heart). All scheduled boxes occupy different non-final pop numbers. Kika’s bites consume their pop number but never award its scheduled loot; her stage heart roll and one-drop-per-run cap are separate. Bricks have a 69% → 9% chance of no item. Collect a box in flight or within five active seconds after landing; non-life gull boxes use 32.5% of normal fall acceleration; gull hearts retain 50%. Already-active boosts award +500 instead of stacking. Collecting a heart at five lives awards +10,000. At timeout only existing heart boxes remain, only shot gulls (1%) can release new heart boxes, and flying gulls can release poop (5.15%) but no new fruit.

## Checking frame pacing

For comparable numbers run `tests/frame-pacing.mjs` with the same Chromium, `playwright-core`, machine and launch flags against both standalone HTML builds. Pass the HTML path on the command line. It samples 600 actual game paints in normal graphics after warmup, at 1920×1002 with the final stage layout, 24 balls, moving/shooting hero and shield. Compare p95/p99 paint intervals and the count above 25 ms, not just mean FPS. The separate `fullhd.mjs` suite checks the 60 FPS cap at multiple display rates. Desktop timings are not a Galaxy S21 5G measurement; repeat sustained play on the phone with Show framerate enabled and Low graphics **off**.

## Build an APK

Run `python3 tools/package.py` to combine `web/` with the original Android resources and `android/menu-audio.dex`. While the game is visible, the Android WebView keeps the screen awake; browsers request a screen wake lock where supported. The wrapper enables local menu autoplay and handles the confirmed quit action; regenerate that dex only if needed with `tools/menu_audio_dex.py` and Apktool 2.4.1. Sign and verify the result using Android SDK Build Tools and your own keystore:

```sh
apksigner sign --ks /path/to/your.keystore --out build/Pop-Panic-signed.apk build/Pop-Panic-unsigned.apk
apksigner verify --verbose build/Pop-Panic-signed.apk
```

An in-place update to the original installation requires its original signing key. No signing keys are stored here.

For offline browser play, download `PopAttack-browser.zip`, extract it, and open `PopAttack.html` in a
browser. `PopAttack.html` is byte-identical to the copy inside the zip, so it is not committed separately;
regenerate both with `python3 tools/standalone.py` after editing `web/`.

### Gameplay character models and refresh rate

**This section describes the previous renderer and is kept for history.** The painted sculpts in `concepts/painted-sculpts/` were baked into a WebGL mesh renderer (`web/sculpt.js`), which is no longer loaded. The hero is now a single still pixel-art image and Kika is switched off. Nothing here runs on the phone in the current build.

Without WebGL, or with Low graphics on, `web/sculpt-play.js` draws the same poses from the baked atlas instead. Both paths render to the actor's projected pixel size, never to a full-screen buffer. Rebuild the meshes with `PYTHONPATH=tools python3 -c "from sculpt_lod import build; build('Marcos'); build('Kika')"` (NumPy, SciPy, Pillow, xatlas, fast-simplification), then the atlas with `node tools/bake_sculpt_poses.mjs` and a `CHROME_BIN` Chromium.

The four WebGL textures ship as data URIs inside the APK's `index.html` because a `file://` WebView refuses them as cross-origin; `tools/package.py` inlines them and drops the standalone copies. The ball atlas is split so the title and menu decode a 1024×1280 preview instead of the 2048×2560 lit sheet, which is fetched during the stage countdown. All shader compilation, texture upload and palette-tile generation happen during that countdown, so no stage pays for them mid-play.

Normal and Low graphics both cap game rendering at 60 FPS without changing physics, controls or the stage clock. The Android launcher leaves refresh rate and display mode selection to the system; no phone settings changes are needed.

### Android launch troubleshooting
Install the same-signer APK over the existing game; do not clear game data. If Android returns home, open the app once more. On Android 11+ the launcher checks the system’s most recent abnormal exit for this game since its last launch. If available, it shows the reason on a native retry screen. WebView startup exceptions and renderer loss can also show this screen directly. Tap to retry with static title artwork and Low graphics for that launch only; if it recurs, report the exact text and the Android version. The diagnostic is local and does not upload logs.

With a USB-connected test device, `bash tests/android-launch.sh [apk]` installs the signed APK in place (defaults to `testbuild.apk`), force-stops it, launches it and checks for **Start Game**. This needs Android platform tools and USB debugging. A desktop run of the extracted web assets is not equivalent to this check.

## Marco's hero art

Marco is drawn from the artist's own animation sheets, not from transforms on a
still image. Two atlases are generated by `tools/build_hero_atlas.py`:

| atlas | cells | view | motion |
|---|---|---|---|
| `web/assets/hero-run.webp`  | 11 | side   | full run cycle, two-handed rifle carry |
| `web/assets/hero-idle.webp` | 11 | front  | breathing idle |

Both keep one costume and one drawing style, so run and idle read as the same
character. Rebuild with:

```bash
python tools/build_hero_atlas.py      # needs pillow + numpy
```

### Why these are not cut with a colour threshold

The sheets are painted on a **navy gradient** and Marcos wears navy jeans. A
single global threshold either amputates his legs or leaves the backdrop welded
to him, and a flood fill against one fixed colour stalls when the gradient drifts
past the threshold. The builder instead models the backdrop **per row** from each
cell's own margins — cells are cut at the gutters, so those columns are guaranteed
background — flood fills against that, and keeps the largest connected component.
The boundary ring is unpremultiplied against that row's backdrop so the sprite
carries no dark rim onto the bright quay.

### About `web/assets/marcos.glb`

There is a low-poly 3D Marcos in the repo and `web/marcos3d.js` renders it through
WebGL. Measured from the file it is **1 mesh, 1 node, 0 skins, 0 animations** — a
single frozen standing pose with no articulated parts. Worse for animation, its
29 primitives are grouped **by material, not by body part**: the `navy` primitive
spans y0.15-1.47 (legs *and* torso), `red` spans torso and both arms. There is no
limb separation to pose, so the model cannot be articulated as built — in game it
is a still figure sliding along the quay.

It stays wired up behind `MARCOS_3D` in `web/sculpt-play.js` (currently `false`).
Turn it on once the model has a skeleton and clips; the drawn sheets animate.

See `art/hero-art-comparison.png` for both at game scale 56 px.
