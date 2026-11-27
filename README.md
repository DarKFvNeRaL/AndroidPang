# POP ATTACK — AndroidPang

Branch: `arena/ae4936c0-androidpang`.

## Current state — read this first

**Kika is disabled during gameplay** (`DOG_ENABLED=false` in `web/kika-dog.js`).
Her retained gameplay logic and art do not currently have a working painter:
`prepareKika` and `drawKikaAtlas` are no-ops, so flipping the switch alone will
not restore her. Kika still appears in the title artwork.

**The default 8K build uses the original `walkingmarcostest.glb`**, the only
implemented in-game Marco model. Its 1,499,130 vertices, 41-joint rig, authored
walk and two 8192×8192 PNG textures are unchanged. Normal graphics uses the full
model and plays its walk while moving. `web/marcos3d.js` renders it to a 640×640 tile;
that wider frame prevents the long stride from clipping. The newer branch's
61.6-unit presentation size, forward lean and shield aura are retained. Idle
uses the original walk at 0.11 seconds, with both soles aligned to the ground.
Walking turns the actual rig toward the direction of travel; the left view points
the rifle toward the camera without flipping the model or changing its grip.

**Low graphics and no-WebGL use the same model.** `web/assets/hero-3d.webp` has
47 right-facing walk samples and one front idle; `hero-3d-left.webp` has 47
separately rendered left-facing walk samples. Both are lossless renders of the
same GLB at the live 640-pixel height (only transparent sides are cropped). They
also appear while the full model loads or if the GPU cannot support the live
textures (8192 pixels in the default build, 4096 in the 4K test). The left sheet
loads when a fallback is needed; Low/recovery graphics avoids loading the large
model until normal graphics is selected. No older Marco model or atlas is used.

**Separate 4K comparison:** `popattack4k.apk` downsamples the original model's
color and metallic/roughness textures to 4096×4096 with Lanczos filtering and
stores the result as PNG. Downsampling discards detail; PNG encoding preserves
the resulting 4K pixels, not the original 8K pixels. Its geometry, rig, walk,
model placement, hitbox and aura are unchanged. All other APK entries are
byte-identical except the renderer, which has a new model-length check,
4096-pixel GPU guard and matching diagnostic text. Low/no-WebGL still uses the
original unchanged fallback atlases, so compare the two live models in Normal
graphics. The original GLB and 8K APK are retained.

**Shooting-rig investigation:** the requested raised-rifle shooting animation
is not implemented or shipped. The supplied GIFs are motion references, not
3D clips, and the T-pose weight-transfer and other attempts still have visible
deformation or poor contact. The existing APKs remain unchanged. See
[`docs/marco-rig-investigation.md`](docs/marco-rig-investigation.md) for the
references, rejected trials and remaining work.

The model is in Git LFS at
`art/uploads/marcos-3d-model-pack/walkingmarcostest.glb`. The source web page
fetches it from that path; the default APK and standalone builders embed the
**same original bytes** using lossless gzip so they work offline. The separate 4K
builder derives its test model from those verified bytes instead. An LFS pointer
alone is not a build input. Kika, sounds and aura remain unchanged; the hitbox is
scaled to the larger model at the user's request.

**Marco's size and hitbox.** The branch draws a 61.6-unit tile. The body hitbox
is scaled proportionally from the previous 56-unit presentation; see *Marco's
size and hitbox* under [Art and preview](#art-and-preview).

### Known bugs and open work

| Issue | State |
| --- | --- |
| Gun hold | Part of the one supplied model; no separate gun mesh is attached. |
| Walk animation | The original rig's clip plays while moving; each direction turns without mirroring. Low/no-WebGL uses separately rendered, lossless samples of the same clip. |
| Aim / shoot / climb / hatch poses | The supplied model has no separate clips for these states. |
| Frame rate / memory on a physical phone | **Not measured.** The full model has about 500k triangles and two 8K textures (4K in the comparison APK); Low graphics avoids loading it on startup. |
| Visual checks | Both APKs were checked in desktop Chromium; the 4K test passed Normal, Low and no-WebGL checks. Android hardware remains untested. |
| Full-HD software WebGL | Both 8K and 4K live models were too slow for a timed boat-motion assertion under desktop SwiftShader; the no-WebGL full-HD suite passed. This is not a phone performance measurement. |
| High-refresh frame pacing | The existing 4 ms tolerance produces 72 paints/second in a simulated 144 Hz stream, despite the intended 60 FPS target. No scheduler behavior was changed during cleanup. |
| Ladder / glass routes | A conservative probe finds unresolved cases in some stages 5, 8 and 10 layouts; the previous APK produces identical results. The probe does not explore every fall, so this is not proof a route is impossible. Playtest before changing geometry. |
| Legacy Marco sprite generators | Unused still/run/idle sheets and their obsolete generators were retired; they did not produce the current same-model atlas. |
| Ladder latch on two-column stacks | Raised by the user in feedback, never confirmed fixed. Re-check before closing. |
| `web/bricks.js` `temporaryRule1` | Still `true`. Stage 1's leftmost glass drops a shield, rightmost drops green. Set `false` to retire it. |

## Current build

| File | Where |
| --- | --- |
| `PopAttack-test.apk` | Signed test build with the original walking GLB. **Committed on `arena/ae4936c0-androidpang`** — 98,934,871 B, sha256 `266acd96b86671a938922a3b8f8ce06f19bf22963044722f4b63b84fa9db991c`. |
| `popattack4k.apk` | Separate signed comparison build; 83,313,612 B, sha256 `937fedbf634487e9574a22e260f44100580daf92cb8d22f55db68ee74b95cab5`. |
| `PopAttack.html` / `PopAttack-browser.zip` | Offline browser outputs. The root ZIP is a recovered tracked copy, **not** the user's missing modified ZIP; do not overwrite it. See the safe output directory below. |
| `Pop-Panic.apk` | The 401 KB Android shell. Committed — `tools/package.py` repacks it, so it is a source file. |

Both APKs have the same Android application ID (`com.poppanic.arcade`), label
(`POP ATTACK`), version and test certificate. Installing one over the other
replaces the installed app; they do **not** appear side by side. A normal update
with the same signer preserves app data, including the best score. Updating a
differently signed installation requires uninstalling it first, which clears
its saved data and best score.

Downloads are private to the repo; sign in to GitHub first:
- [Original 8K APK](https://github.com/DarKFvNeRaL/AndroidPang/blob/arena/ae4936c0-androidpang/PopAttack-test.apk?raw=true)
- [4K comparison APK](https://github.com/DarKFvNeRaL/AndroidPang/blob/arena/ae4936c0-androidpang/popattack4k.apk?raw=true)

Backups of the built files are also kept on the PC at
`C:\Users\fvner\Documents\PopAttack`, along with the older `mainbuild.apk` /
`testbuild.apk` A/B pair, the title GIFs and the painted sculpt `.glb` sources.

The signed 8K and 4K APKs are separate delivery files. Generated browser builds
can be written under ignored `build/` so an existing browser ZIP is not overwritten.

**To rebuild:**

```bash
# Hydrate the requested original LFS file first (GitHub source archives can
# also contain the actual object when LFS archive inclusion is enabled).
git lfs pull --include="art/uploads/marcos-3d-model-pack/walkingmarcostest.glb"

python3 tools/package.py          # embeds the exact GLB -> build/PopAttack-unsigned.apk
python3 tools/sign_apkv2.py build/PopAttack-unsigned.apk PopAttack-test.apk \
    --key /tmp/tkey/key.pem --cert /tmp/tkey/cert.pem
python3 tools/sign_apkv2.py --verify --cert /tmp/tkey/cert.pem PopAttack-test.apk
python3 tests/test_marcos_build.py PopAttack-test.apk

# Avoid overwriting an existing browser ZIP:
python3 tools/standalone.py --output-dir build/browser
```

The builders reject an LFS pointer or a GLB whose SHA-256 differs from the
requested original. To build from an identical local copy instead, set
`MARCOS_HERO_GLB` to its path. `tools/build_marcos_game_data.py` may also write
an embedded script to `build/` for inspection; it is not necessary before the
APK or standalone builders, which create it themselves.

**Rebuild the separate 4K test without overwriting the 8K APK:**

```bash
# Requires Pillow (the shipped build used Pillow 13.0.0) and the original GLB.
python3 -m pip install 'Pillow==13.0.0' cryptography
python3 tools/build_popattack4k.py # -> build/popattack4k.glb and build/popattack4k-unsigned.apk
python3 tools/sign_apkv2.py build/popattack4k-unsigned.apk build/popattack4k-signed.apk \
    --key /tmp/tkey/key.pem --cert /tmp/tkey/cert.pem
python3 tools/sign_apkv2.py --verify --cert /tmp/tkey/cert.pem build/popattack4k-signed.apk
python3 tests/test_popattack4k.py build/popattack4k-signed.apk --pixels
```

The 4K builder reads `PopAttack-test.apk` as its source by default and rejects
an incorrect original GLB. It changes just the embedded GLB and its renderer
checks, leaving all other packaged files byte-identical. If game sources have
changed, first build an 8K APK and pass it with `--source-apk`; the 4K builder
expects a v2-only APK or an unsigned APK without `META-INF` entries. Both
builders accept `MARCOS_HERO_GLB` for the verified original model. The `--pixels`
check recomputes the 4K Lanczos pixels with the installed Pillow version; exact
binary output can also depend on the PNG/zlib version and signing key.

On Windows, run those commands with `$env:PYTHONUTF8='1'` (the stdlib builders use
`read_text()` without an encoding) and add `C:\Program Files\Git\usr\bin` to `PATH`
so the signer's `openssl` calls resolve. The test key is generated per session and
is deliberately outside the repo, e.g. `C:\Users\fvner\AppData\Local\Temp\opencode\tkey`;
a fresh key means the phone must uninstall the old build first, which clears the
saved best score.

`build/` is git-ignored, so throwaway builds can sit there. Copy anything you want
to keep into `C:\Users\fvner\Documents\PopAttack`.

`tools/standalone.py` and `tools/package.py` use the Python standard library;
`tools/build_popattack4k.py` and its model test additionally need Pillow.
`sign_apkv2.py --verify` also needs `cryptography` and must be given `--cert`.

`PopAttack.html` and unsigned APKs are ignored. The older
[`RELEASE-build-2026-11-20.md`](RELEASE-build-2026-11-20.md) describes a
historical sculpt build, not the current walking model; see `HANDOVER.md` for
current checks and risks.

Continuing development? Read [HANDOVER.md](HANDOVER.md) first.

A ten-stage, Super Pang–style harbor arcade game. The original `Pop-Panic.apk`
is retained as the Android shell input; `PopAttack-test.apk` and the 4K comparison
`popattack4k.apk` are test-signed distributables. A differently signed installation
must be uninstalled before installation, which clears its saved best score.

Every stage starts with at least one largest-size ball. All ten ball trajectory speeds are 15% lower than the S20 recovery build (`192eb74`); their relative difficulty ramp and rebound heights are unchanged. The campaign opens with one slow big ball and adds one starting ball each stage. Midnight Marina opens with ten balls, five of them large and grants 135 seconds to pop them. Balls stay still for the first half-second after the countdown. All four ball radii, including hitboxes, are 10% smaller than the previous build (largest radius 37.3635 units); the material uses 98% opacity in both graphics modes. Each child is still half its parent’s diameter. Balls rebound immediately on floor contact, and popped bubbles shed curved, reflective fragments. Each big ball splits into two medium balls, each medium into two small balls, and each small into two tiny balls. One hit pops a tiny ball: 15 hits clear the entire family. Each split slows its descendants by another 3%, with no change to other families.

The harbor progresses through ten lighting keys. Stage clear resets equipment,
fades the equipped shield aura over 1.8 seconds and starts the celebration
music after one active second. The original model has no separate salute or pet
animation, and Kika is disabled. Pause freezes the celebration, not its five-second
advance deadline; a fresh tap after that deadline advances to the next stage.
Stage ten shows the world-clear sign. Each stage has a 3–2–1 countdown, which a
play gesture can shorten to at most one second.

The player runs at **123.2 world units/second**, or **154** with speed boots.
An unshielded life loss, stage clear or timeout removes the boots; a shield hit
does not. Green protection also prevents poop jams and gull slows. A lost heart
flies to the center and breaks apart. The boost changes speed, not the model's
shoes or appearance.

The first gull enters after ten seconds of active play. Gulls can deflect balls
and slow the hero for two seconds; each bird has a single contact per target and
shared ten-second protection windows apply. Shooting one awards 150 points and
may drop a box. Gulls can also release fruit (75 points) or poop (a two-second
firing jam when collected, or 1,000 points when shot). Bombs split all non-tiny
balls one generation per second; tiny balls survive. At timeout, overtime uses
quarter base movement speed, a single arrow and no new non-life boosts.

Stage brickwork uses authored layouts. Stages 1–2 have no ladders; later stages
add climbable and stacked towers. A climbable tower rolls a left rail (45%),
right rail (45%) or both (10%). Its top deck carries the ladder ends, and lower
decks share the shaft. Hold up/down to climb or descend, release to stop, and
shuffle sideways or walk off to fall. A transfer moves the player between the
rungs and the deck; firing is disabled during that transfer. The supplied GLB
has no separate climbing, falling or hatch poses. Glass can obstruct ladders and
arrows; short glass bricks award 50 points and may drop a box, while reinforced
beams are indestructible. Only balls count toward stage clear.

Green alone grants invincibility but does not pop balls on contact. Combining
green and blue produces a gold aura: touching balls pop once per lineage during
that gold cycle. Starting ball colors are drawn without replacement from seven
ordinary colors; children inherit their parent's color except for the tiniest
tier, which is red. Extra lives are awarded at 20,000, 100,000 and 1,000,000
points, up to five hearts. Continues retain the score and reached milestones.

The shield and green/gold auras retain their existing appearance. Voice cues
play for blue shields and green auras. Ordinary duplicate active boosts award
+500 silently; green collected during a gold aura instead refills the gold timer
and plays its pickup cue. The Sound option mutes the effects.

The menu, play, stage-clear and game-over MP3s are bundled offline. The loss track plays once after the hero finishes saying “Game over,” and stops on retry or return to menu. Fruit pickups use one 84 ms bite. The Android wrapper enables autoplay for the offline menu. Browsers that block autoplay offer **Play menu music** on the title screen. Starting each stage switches to gameplay music; clearing it stops the gameplay track and leaves a one-second musical rest before the clear track, within the existing five-second transition. Pause keeps the track playing and reduces FX to 60% of the selected level; paused music is a further 2 dB quieter (about 47.7% of its unpaused level). **Quit to main menu** restarts the intro. Options has separate saved FX and Music switches and 0–100% sliders below Show framerate. With both channels enabled at 100%, music sits 4 dB below the matched FX reference; mute and backgrounding silence music. A clean shot uses a short bow snap; a jammed trigger plays a sampled error buzz. Speed boots play a 0.84-second F1 V8 acceleration and upshift edited from a single-car track recording. Resuming freezes the simulation for one second. The analog and fire indicators stay fixed in the black strip. Field gestures and two-finger input still work.

All effects use a sample bank rather than oscillator beeps. Hits, gulls, the bow release, bark, fruit crunch and clock tick have dedicated clips. The hero says “Game over” during the final crying pose. Clips have matched active loudness and peak control; a shared compressor handles overlapping voices. See [audio credits](web/assets/foley-license.txt). `tools/build_foley.py` rebuilds the bank from `art/audio-sources` (miniaudio, numpy, scipy).

Game Over, Game Paused and Stage Clear use baked extruded neon letters; reduced motion keeps a static glow. Normal graphics includes one-bounce **baked water reflections** from the harbor sky, a live boat reflection, stage lighting and ground-plane cast shadows for the hero, balls, gulls and drops: five progressively blended detail levels, with direction and length set by the stage light. All ten harbors now also have a smaller right-bank village. Single-bounce reflection rays are baked for its glass, terracotta roofs and curved dome using each stage’s sun or moon; broken reflections carry the village colors onto the water. In stages 6–7, low sunlight catches individual panes, roof tile ridges and the domes on both banks in amber. Stages 8–10 use cooler silver-blue glints. These highlights are visible in the still panoramas. Rebuild the panoramas with `python3 tools/harbor_clock.py`, then the animated water atlas with `python3 tools/harbor_reflection.py` (Pillow and NumPy). No hardware ray tracing is required.

Start Game opens a six-second **World 3 — Earth** arrival sequence before the stage 1 countdown. Continues return directly to their stage. Quit to main menu from Pause asks for confirmation; cancel keeps the game paused. Quit game, below Options, asks for confirmation before destroying the WebView and removing the Android game task from Recents. In browsers that cannot close their own tab, it silences the game and shows a close-tab message. Two compact brushed-metal time-circuit panels sit at mirrored insets (including cutout clearance) over the harbor without a full-width shaded strip. The HUD is 40% smaller than the previous version. Pause sits inside the Lives/Continues housing, enlarged 20% independently of the meters. The optional FPS badge sits inside the Score/Stage/Time housing at its original display size; only the current stage number is displayed. Red nameplates identify Score, Stage, Time, Lives and Continues; a bundled seven-segment font lights the numeric readouts, while Lives keeps its pixel hearts. Fruit, poop and non-life gull boxes fall 35% slower than the previous build. Heart boxes, expiry times and non-gull loot are unchanged.

The 64-frame, 25 fps animated title mascot ships as `Pop-Panic-title-marcos.gif` in the PC folder (1920×1080). The menu uses the same frames, cropped and encoded in WebP, with a still for reduced motion. Vera runs the same 64-frame loop at the same phase (`tools/title_motion.py` holds the shared curves), so the two badges bob and sway together. The title portrait and its tether launcher are baked artwork, separate from the gameplay GLB. The sculpted-look portrait casts a soft shadow on the badge; its rounded gold rim reflects two studio lights. These effects are baked, not rendered on the phone. Rebuild from `art/title-heroes/marcos-sculpt.png` with `tools/title_marcos.py` (Pillow, NumPy and Node.js).

The yellow, red and blue **POP ATTACK** title has ink outlines and a beveled face that rocks in perspective. Its neon glow follows the lettering colors; GAME PAUSED, GAME OVER and STAGE CLEAR use the same yellow/red/blue treatment. Reduced motion shows it still. Rebuild the transparent wordmark with `python3 tools/attack_title.py`. The title screen places the hero on the left and Kika on the right, facing him, tilting her head and wagging her tail. `Pop-Panic-title-kika.gif` is the 640×640 transparent, 25 fps loop. It and the menu WebP/still are committed outputs; the one-off keying script that produced them is no longer kept.

## Art and preview

With the LFS model hydrated, run `python3 -m http.server 8000` at the repository root and open `/web/`. The model path is outside `web/`, so serving only that directory cannot provide it. For offline `file://` play, use the generated standalone HTML.

### Rebuilding the shipped art

The generated WebP art is committed, so no bake is needed to play or build. The one tool per asset family:

| Output in `web/assets/` | Tool | Needs |
| --- | --- | --- |
| `hero-3d.webp`, `hero-3d-left.webp` (same-model fallbacks) | Committed lossless renders of `walkingmarcostest.glb` | three.js renderer |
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

**How the hero is drawn.** `web/sculpt-play.js` composites the live model from
`web/marcos3d.js` in Normal graphics (the separate 4K APK uses an adapted copy
of that renderer and the downsampled model). The original-model lossless atlas
is used in Low graphics and when WebGL is unavailable. The older still/run/idle
art and `web/sculpt.js` / `web/hero3d.js` are retired. Kika remains disabled;
restoring her needs a working renderer as well as her switch.

**Marco's size and hitbox.** `heroSize` in `web/sculpt-play.js` is **61.6**
field units. `web/game.js` scales the former 56-unit model's body collision
bounds by the same 10%: `heroHeight=57.2`, half-width `11.88`, head inset `5.5`
and foot inset `2.2`. The resulting rectangle extends from 51.7 units above the
feet to 2.2 units above them; the model's hair tips and rifle are not intended
as hit zones. `heroHeight` also anchors pickup, shot and other existing game
calculations. Any future size change should review these values together.

**Aura.** `drawShieldLayer()` in `web/boosts.js` scales the flame by
`heroSpriteSize/55`, but `heroSpriteSize` is not assigned, so its envelope
remains **47 wide × 58 tall**. The 61.6-unit tile contains transparent space,
but the long stride or rifle can extend beyond the unchanged aura.

`ball-preview.webp` is the half-size title/menu sheet; the full material atlas is
loaded during the countdown. The APK and standalone embed the exact GLB losslessly.
Tap the right half of the screen or press Space for a single arrow; a fresh press
is required after its arrow and rope disappear. Twin arrows add a second independent
slot. Each arrow travels straight up at 321.4 units/second.

A clock halves ball speed for **three seconds**. Green grants **four active-play
seconds** of invincibility; combining it with a blue shield forms a four-second
gold aura. The shield absorbs one ball hit and grants one second of protection.
Boosts expire after five seconds on the ground and reset between stages. See the
drop table below for roll rates and duplicate rules.

Drag on the left to move with the fixed eight-way stick; an eight-pixel drag
starts full-speed movement. A right-side press fires once. The two fingers do
not steal each other's roles. Options can reverse the controls and save graphics,
audio, picture and framerate preferences. Low graphics uses the same-model
Marco atlas and disables background motion and world shadows; gameplay remains
the same. Show framerate is on by default and displays rendered FPS. Both graphics
modes target 60 FPS, with the high-refresh caveat above. Canvas resolution follows
the viewport and device pixel ratio. Android stays immersive; browsers request
fullscreen on Start where supported.

The lives meter always has five slots (three filled at the start). Active readouts stack at the top center: **Invencible**, **Time manipulation**, **Jammed**, then **Slowed**. A bomb cascade takes over the stack, showing **PopATTACK** only on actual split waves. Other notices return if still active after the final flash. Notices have brighter glow without opaque panels. The wordmark appears with the pop frames and disappears between waves; tiny-only pickups do not flash. Reduced motion keeps the glow static.

Marco uses the supplied model's authored walk while moving and a frame from that clip for idle. The older [movement preview](art/hero-footwork.gif) shows a superseded version, not the current model.

Options keeps the existing picture levels and offers three saved saturation presets: **Normal** (default, unchanged), **Vivid** (+15%), and **Cinematic** (−10%). In a short viewport, drag the wide gold scrollbar on the right or use the wheel over it. The setting rows themselves do not scroll on swipe or wheel. Bricks have textured tops, bevels and shaded ends; ladders stand out from the platforms on mounting brackets, with projecting treads, shaded rail sides and a wider stance at the feet. Both project shadows onto the quay in normal graphics. Center notices have extruded edges and a quick metallic shimmer. Game Paused and Stage Clear share a 1.4-second light sweep; PopATTACK shimmers rapidly during each bomb wave (static with reduced motion).

## Full HD artwork

The ten stage backdrops are finished at 1920×1080 from the original harbor painting. Twin harpoons and the smiling brass clock use scalable vector faces in supersampled crate tiles. Ball glass is baked at 256px per sphere with smaller filtered copies for each split tier; the pop animation uses 198px frames. Normal graphics uses the original animated GLB with its two 8192px textures in the default build, or 4096px textures in the separate comparison build; the gulls use baked art. See the [gameplay preview](art/hd-harbor-preview.jpg).

## Item drop rates

Each range progresses linearly from stage 1 to 10. The five common boosts are twin arrows, blue shield, speed boots, clock and bomb.

| Source | Each common boost | Green aura | Extra life |
|---|---:|---:|---:|
| Balls (per stage attempt) | 11% → 25% | 5% → 11% | 1% |
| Shot gull (one exclusive roll) | 8% → 15% | 5% → 8% | 1% |
| Breakable brick (one exclusive roll) | 5% → 15% | 5% → 15% | 1% |

Successful ball boost rolls get one conditional second roll at the same rate (never for a heart). All scheduled boxes occupy different non-final pop numbers. Kika is disabled, so her bite-heart roll cannot occur. Bricks have a 69% → 9% chance of no item. Collect a box in flight or within five active seconds after landing; non-life gull boxes use 32.5% of normal fall acceleration; gull hearts retain 50%. Ordinary duplicates award +500 instead of stacking; green on gold refills the timer without points. Collecting a heart at five lives awards +10,000. At timeout only existing heart boxes remain, only shot gulls (1%) can release new heart boxes, and flying gulls can release poop (5.15%) but no new fruit.

## Checking frame pacing

For comparable numbers run `tests/frame-pacing.mjs` against two extracted APK
`assets/index.html` files or standalone HTML files with the same Chromium,
`playwright-core`, machine and launch flags. It samples 600 actual game paints
after warmup in a 1920×1080 viewport with the final-stage layout and 24 starting
balls. Normal graphics is required. Set `BENCH_ATLAS=1` to intentionally measure
the same-model fallback when WebGL is disabled. Compare p95/p99 paint intervals
and frames above 25 ms; desktop numbers are not phone measurements.

`tests/fullhd.mjs` runs gameplay checks and a conservative stage-reachability
probe. The probe prints unresolved routes as warnings because it does not model
every possible fall; set `STRICT_STAGE_REACHABILITY=1` to fail on them. The
existing 144 Hz scheduler discrepancy is also covered and documented above.
`tests/marcos-walking.mjs` checks Normal, Low and no-WebGL gameplay;
`tests/marcos-4k-capabilities.mjs` accepts extracted 4K and 8K APK paths and
emulates texture limits. `tests/capture-marcos-frames.mjs` captures matching
poses for visual comparisons. These browser tests need `playwright-core` and a
Chromium executable; software WebGL performance is not phone performance.

## Build an APK

Run `python3 tools/package.py` to combine `web/` with the original Android resources and `android/menu-audio.dex`. While the game is visible, the Android WebView keeps the screen awake; browsers request a screen wake lock where supported. The wrapper enables local menu autoplay and handles the confirmed quit action; regenerate that dex only if needed with `tools/menu_audio_dex.py` and Apktool 2.4.1. Sign and verify the result using Android SDK Build Tools and your own keystore:

```sh
apksigner sign --ks /path/to/your.keystore --out build/PopAttack-signed.apk build/PopAttack-unsigned.apk
apksigner verify --verbose --print-certs build/PopAttack-signed.apk
```

An in-place update to the original installation requires its original signing key. No signing keys are stored here.

For offline browser play, generate a fresh standalone HTML and ZIP using the safe
output directory described above. The root ZIP is the recovered tracked copy,
not the user's missing modified version; do not overwrite it or claim the missing
version has been recovered. The generated HTML is identical to its ZIP copy.

### Gameplay character models and refresh rate

Normal graphics uses the original animated GLB in the default build; the 4K
comparison uses the same model with downsampled textures. Low and no-WebGL use
the same original-model atlases described above. The former painted-sculpt
renderer and its mesh/pose baking commands are historical and do not produce
the current hero. Kika remains switched off.

The ball atlas is split so the title and menu decode a 1024×1280 preview
instead of the 2048×2560 lit sheet, which is fetched during the stage countdown.

Normal and Low graphics target 60 FPS without changing physics, controls or the stage clock, subject to the 144 Hz caveat above. The Android launcher leaves display mode selection to the system.

### Android launch troubleshooting
Install the same-signer APK over the existing game; do not clear game data. If Android returns home, open the app once more. On Android 11+ the launcher checks the system’s most recent abnormal exit for this game since its last launch. If available, it shows the reason on a native retry screen. WebView startup exceptions and renderer loss can also show this screen directly. Tap to retry with static title artwork and Low graphics for that launch only; if it recurs, report the exact text and the Android version. The diagnostic is local and does not upload logs.

With a USB-connected test device, `bash tests/android-launch.sh [apk]` installs the signed APK in place (defaults to the repository-root `PopAttack-test.apk`), force-stops it, launches it and checks for **Start Game**. This needs Android platform tools and USB debugging. A desktop run of the extracted web assets is not equivalent to this check.

## Retired Marco sprite sheets

The former still/run/idle sprites and their generators are no longer in the
working tree; their history remains in Git. They were not used by the current
game and cannot regenerate the same-model fallback atlas.

### About the current hero GLB

The only implemented Marco is derived from the original LFS
`art/uploads/marcos-3d-model-pack/walkingmarcostest.glb`. Its full geometry,
8192² textures, skin and walk clip are embedded losslessly in default offline
builds. The separate 4K test downscales only the textures as described above.
The previous `hero_upper.glb` and old gameplay fallback are no longer shipped.
