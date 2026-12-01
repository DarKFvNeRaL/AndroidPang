# POP ATTACK — AndroidPang

Branch: `arena/ae4936c0-androidpang`.

## Current state — read this first

**Current development baseline: the energy-character build.** The user loves
this version and explicitly chose it as the starting point for future
POP ATTACK development, while acknowledging that improvements are still
needed. Its APK/ZIP filenames retain `WIP` to preserve the original artifacts;
they are the accepted baseline, not a separate throwaway test. See
[DEVELOPMENT_BASELINE.md](DEVELOPMENT_BASELINE.md) for the pinned source and
build hashes. Earlier rifle-character games and review files remain preserved.

The current **gull-ladder-match test** keeps foreground gulls entirely above
standing-head height, including while they spawn or dive. This is a fixed
standing-height limit, not one that follows the player up a ladder. Climbing
can start anywhere inside the 36-unit ladder frame without changing the player's
horizontal position; sideways deck exits and top transfers remain available.

New front-facing idle, shooting, rear climb/descent and turning poses are
best-effort generated approximations of the supplied side-view walking art.
They are not exact unseen views of a complete character model. The prior
idle/shoot/climb artwork is preserved separately for comparison and recovery.

The accepted **matched-walk gait** uses the supplied 24-frame 2D walk drawings,
cleaned, registered and mirrored for both directions. Its distance-driven
cycle is 81.9 world units: about 0.665 seconds at the unchanged 123.2-unit/s
base speed, twice the prior duration. Speed boots retain their 154-unit/s speed
and advance the same cycle accordingly. Walk frames are shown without optical
flow or limb deformation; small rigid registration shifts reduce estimated foot
drift, but cannot fully lock the feet at this speed and cadence.

Every successful shot still fires immediately from a fixed launch point, and
pauses player-controlled walking, climbing and ladder shuffling for its 0.42 s
animation. Gravity, landings, collisions and the rest of the game continue;
held input resumes afterward. Repeated successful shots refresh the pause, but
jammed, slot-blocked and transfer-blocked attempts do not. Releasing left/right
faces idle unless the player is shooting or climbing. Straight-up shots use both
hands, while the diagonal poses use the corresponding hand.

A continuous ladder passes intermediate decks; stop at deck height and hold
toward the deck to step off, or keep climbing to the top latch. Beams pass
through a clear lower shaft but still hit solid deck, glass and other targets;
ladder shots remain vertical. A bomb splits eligible balls and flashes
PopATTACK on collection, then repeats once per second. Speed boots retain their
mechanics but add animated amber boot flames and a red-aura pickup icon; the
Time manipulation text is red. Twin-shot slots, title hero and other
established mechanics remain; Kika is disabled. Accepted idle/shoot sheets,
metadata and earlier builds remain separate and unchanged. The matched-walk
atlas comes from the supplied native 2D source; the pack's 4× versions are
upscaled, not new native detail. The walk, raise keys, ladder grips and boot
anchors still need device review; character cells are 384×640 rather than
full-HD art.

The current source and separately named **gull-ladder-match test** retain the
baseline's normal/occlusion maps, stage/blue lighting, shadows and 2D parallax.
Flow is deliberately disabled for the approved walk and the new matched poses
to preserve their actual drawings; older, inactive atlases remain as backups.
These are approximations from 2D images, not 3D meshes or physically accurate
illumination. GPU-backed devices use the WebGL shader; recognized software
renderers use a full-source-resolution worker where available, falling back to
WebGL if the worker is blocked. The asynchronous
worker can briefly show the correct unlit pose, or a recently lit frame of the
same pose, while a new result is pending. Low graphics or unavailable WebGL
uses the original color art without dynamic character lighting.

The game and structure-shadow backing buffers follow native pixel density up to
1920×1080 landscape or 1080×1920 portrait, with the same aspect ratio and no
forced upscaling. Source sprite atlases can be larger; browser/WebView CSS and
compositor allocations are not under this cap and have not been audited.
The scheduler targets 60 FPS, including high-refresh displays; **stable 59–60 FPS
is not established**. An earlier motion-revisions APK's short headless
SwiftShader sample at 1920×1025, with speed flames and diagonal shots active,
measured 58.07 FPS Normal and 56.69 FPS Low over 120 frames. Directional-build
samples varied widely and sometimes stalled for seconds. Those are previous
builds, not measurements of the current APK or phone benchmarks.
Physical Android installation, GPU performance and memory have not been tested.
See [HANDOVER.md](HANDOVER.md) for limitations.

### Current and previous separate builds

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-energy-gull-ladder-match-test.apk` (current test) | 49,465,169 B | `abfc58f89225686b3223bdacece6e864526073fc014f3d2daa628cf259887124` |
| `PopAttack-energy-gull-ladder-match-test-browser.zip` (current test) | 49,974,487 B | `7fec6ec2c0477c73ecb1ec19cb9839ba41d9d63ec36888aa8d71820fbed12165` |
| `PopAttack-energy-matched-walk-test.apk` (previous test) | 49,575,490 B | `468534db2026139bb5b1b98101ebfc5625dd51849995a2c1de8090382a3697ec` |
| `PopAttack-energy-matched-walk-test-browser.zip` (previous test) | 50,084,033 B | `25dfcaa2dc9aef95557a326be4cc2a37d2d5dcb64a3f0d23e3c52210f2ac48b1` |
| `PopAttack-energy-motion-revisions-test.apk` (previous test) | 49,838,823 B | `ca3d408854715a06d9937ff888fef916902715cdd54eb569b5852e2f999c2513` |
| `PopAttack-energy-motion-revisions-test-browser.zip` (previous test) | 50,348,607 B | `937e88d14a07a5b016b0c92b32d90797fcedf7da06b53d0ef24e3c6b7fe77ec1` |
| `PopAttack-energy-directional-beams-test.apk` (previous test) | 49,420,221 B | `bc3812bbb0e0fcf67a33285363449a74ccfab5fd17ab9a6e53aeae7fff016aba` |
| `PopAttack-energy-directional-beams-test-browser.zip` (previous test) | 49,928,782 B | `fa7e9062e1042ba82544117a690f920a52328bf4c734d8e4f8e56d392b7b2d8e` |
| `PopAttack-energy-1080p-performance-test.apk` (previous test) | 46,250,500 B | `2d0b298b0f56c39a08e8fe83e58a7cc5421be69ca90c7c5213d80131626f4ae8` |
| `PopAttack-energy-1080p-performance-test-browser.zip` (previous test) | 46,759,635 B | `61d6781c15ece04ad77d0a014a736c2a4cc55ddcf4d05d4a05255944017e9273` |
| `PopAttack-energy-character-WIP.apk` (accepted baseline) | 46,239,845 B | `617e159897ccd24df58fdc750b96c3ed30ec63b39d4352bccd3f7790be910c42` |
| `PopAttack-energy-character-WIP-browser.zip` (accepted baseline) | 46,753,843 B | `ee8bed66f72f9a7a73c362f51d64f5029a4c23531b621328458ce4640fda3f26` |
| `Energy-character-motion-WIP-v2.zip` (separate study) | 12,403,474 B | `487e3e7eb6abb2471374edd4c35555d2016bffccd4f04b86e2c3b5cd30ca54ca` |
| `PopAttack-motion-browser.zip` (previous rifle version) | 41,631,978 B | `04e890134f11405af3877149468c2ea6a8417da8aaa6762e31283f13145f18b9` |
| `PopAttack-motion.html` (previous rifle version) | 55,683,051 B | `44a39d63ed06c96d1386c9e0e6df4f02e278a2c82433c90c24a2833edf9f4dc6` |
| `PopAttack-2d-character-v4.apk` (previous) | 35,700,785 B | `af97de3a2331d883fbdff99803ea6f8812ee951825661b8ee9b34d27ea7abbf7` |
| `PopAttack-2d-character-v4-browser.zip` (previous) | 36,216,241 B | `d9c9df7a4ca69d399384b984d0c1dc25f7fc61ea34951913d360be69236637dc` |

The browser ZIP contains one offline `PopAttack.html`; extract it and open it
in a browser. The current APK has a verified v2 test signature,
and its certificate matches the matched-walk, motion-revisions, directional, performance,
accepted energy and previous v4 APKs (SHA-256 fingerprint
`78fb04883e76e13daae37b06641e9ee7d586d9b700af7d8fa71ea7b70f853cbc`).
The private test key is temporary and is not stored in Git; it must be backed
up securely outside the repository to preserve in-place updates. The original
8K/4K key is unavailable, and the arena-player APK used a different certificate.
Android will require a differently signed installation to be uninstalled first,
**clearing its saved data and high score**. No physical Android installation or
performance test has been made.

### Preserved backups

The original `Pop-Panic.apk`, 8K/4K APKs, recovered root browser ZIP, and
no-player, walking, static, animated and arena-player APK/ZIP pairs are
preserved. The initial 2D pair, the previous v2 pair and the intermediate v3
pair are preserved too. Their hashes are recorded in `tests/test_build_safety.py`;
never overwrite or delete them.

### Build and run

The checked-in WebP atlases are sufficient to run and package the baseline;
these commands use Python's standard library and write only under `build/`:

```bash
python3 tools/standalone.py --output-dir build/energy-gull-ladder-match-browser
python3 tools/package.py
python3 tools/preview_game.py --host 0.0.0.0 --port 3012
```

Open `build/energy-gull-ladder-match-browser/PopAttack.html` directly, or visit the
HTTP server. The exporter refuses the repository root to protect the original
ZIP. `tools/package.py` creates `build/PopAttack-unsigned.apk`; sign a separately
named copy with `tools/sign_apkv2.py` and verify it. Never commit signing keys
or overwrite a preserved artifact. Energy textures and crate icons are embedded
in the APK HTML so worker/WebGL uploads and crate snapshots work with restricted
`file://` origins; no network or relaxed native file permissions are required.

To regenerate the separate pose study, run `python3 tools/build_character_match.py`,
then `python3 tools/build_energy_assets.py` (Pillow, NumPy and OpenCV required).
Both accept `--check` to compare generated files without writing. The approved
walking sheet is independently reproduced by `tools/build_matched_walk.py`; do
not change its frames or cadence. The older separate gait/hand/aura revisions
can be regenerated with `python3 tools/build_energy_revision.py`; their files
remain independent from the current pose study.
Signing also requires Python's `cryptography` package and a private key stored
outside the repository. See
`research/energy-animation/README.md` before rebuilding the underlying study:
its default build preserves the accepted idle and shooting sheets, whereas
`--all` overwrites them. The earlier rifle art and its independent viewer are
still available in `research/animation-study/` and `web/marcos-player.js`.

The old 144 Hz / 72 FPS scheduling error is fixed in the current source. The
limited glass-reachability probe still warns about some routes in stages 6, 8,
9 and 10 at narrow widths; it is not proof that they are unreachable. One
stacked-landing case was separately cleared by firing from beside the beam on
the ground. Only balls count toward stage clear. See [HANDOVER.md](HANDOVER.md)
for current checks and historical context.

A ten-stage, Super Pang–style harbor arcade game. The original `Pop-Panic.apk`
is retained as the Android shell input. A differently signed installation must
be uninstalled before installation, which clears its saved best score.

Every stage starts with at least one largest-size ball. All ten ball trajectory speeds are 15% lower than the S20 recovery build (`192eb74`); their relative difficulty ramp and rebound heights are unchanged. The campaign opens with one slow big ball and adds one starting ball each stage. Midnight Marina opens with ten balls, five of them large and grants 135 seconds to pop them. Balls stay still for the first half-second after the countdown. All four ball radii, including hitboxes, are 10% smaller than the previous build (largest radius 37.3635 units); the material uses 98% opacity in both graphics modes. Each child is still half its parent’s diameter. Balls rebound immediately on floor contact, and popped bubbles shed curved, reflective fragments. Each big ball splits into two medium balls, each medium into two small balls, and each small into two tiny balls. One hit pops a tiny ball: 15 hits clear the entire family. Each split slows its descendants by another 3%, with no change to other families.

The harbor progresses through ten lighting keys. Stage clear resets equipment,
fades the equipped shield aura over 1.8 seconds and starts the celebration
music after one active second. Kika is disabled. Pause freezes the transition,
not its five-second advance deadline; a fresh tap after that deadline advances to the next stage.
Stage ten shows the world-clear sign. Each stage has a 3–2–1 countdown, which a
play gesture can shorten to at most one second.

The player runs at **123.2 world units/second**, or **154** with speed boots.
An unshielded life loss, stage clear or timeout removes the boots; a shield hit
does not. Green protection also prevents poop jams and gull slows. A lost heart
flies to the center and breaks apart. The distance-driven gait cycles faster
with the boots while retaining the same stride length.

The first gull enters after ten seconds of active play. Gulls can deflect balls
and slow the hero for two seconds; each bird has a single contact per target and
shared ten-second protection windows apply. Shooting one awards 150 points and
may drop a box. Gulls can also release fruit (75 points) or poop (a two-second
firing jam when collected, or 1,000 points when shot). Bombs split all non-tiny
balls immediately, then one generation per second; tiny balls survive. At timeout, overtime uses
quarter base movement speed, a single arrow and no new non-life boosts.

Stage brickwork uses authored layouts. Stages 1–2 have no ladders; later stages
add climbable and stacked towers. A climbable tower rolls a left rail (45%),
right rail (45%) or both (10%). Its top deck carries the ladder ends, and lower
decks share a continuous shaft. Hold up/down to climb or descend; release to
stop. At a lower deck's height, hold inward to step onto it without a hatch;
shuffling off elsewhere falls. A top-latch transfer moves the player between
rungs and the top deck and temporarily disables firing. Glass can obstruct
ladders and arrows; short glass bricks award 50 points and may drop a box,
while reinforced beams are indestructible. Only balls count toward stage clear.

Green alone grants invincibility but does not pop balls on contact. Combining
green and blue produces a gold aura: touching balls pop once per lineage during
that gold cycle. Starting ball colors are drawn without replacement from seven
ordinary colors; children inherit their parent's color except for the tiniest
tier, which is red. Extra lives are awarded at 20,000, 100,000 and 1,000,000
points, up to five hearts. Continues retain the score and reached milestones.

The shield and green/gold effects remain visible around the player.
Non-spoken cues play for blue shields and green auras. Ordinary duplicate active boosts award
+500 silently; green collected during a gold aura instead refills the gold timer
and plays its pickup cue. The Sound option mutes the effects.

The menu, play, stage-clear and game-over MP3s are bundled offline. The loss track plays once after a short knockout delay and stops on retry or return to menu. Fruit pickups use one 84 ms bite. The Android wrapper enables autoplay for the offline menu. Browsers that block autoplay offer **Play menu music** on the title screen. Starting each stage switches to gameplay music; clearing it stops the gameplay track and leaves a one-second musical rest before the clear track, within the existing five-second transition. Pause keeps the track playing and reduces FX to 60% of the selected level; paused music is a further 2 dB quieter (about 47.7% of its unpaused level). **Quit to main menu** restarts the intro. Options has separate saved FX and Music switches and 0–100% sliders below Show framerate. With both channels enabled at 100%, music sits 4 dB below the matched FX reference; mute and backgrounding silence music. A clean shot uses a short bow snap; a jammed trigger plays a sampled error buzz. Speed boots play a 0.84-second F1 V8 acceleration and upshift edited from a single-car track recording. Resuming freezes the simulation for one second. The analog and fire indicators stay fixed in the black strip. Field gestures and two-finger input still work.

All effects use a sample bank rather than oscillator beeps. Hits, gulls, the bow release, bark, fruit crunch and clock tick have dedicated clips. Clips have matched active loudness and peak control; a shared compressor handles overlapping voices. See [audio credits](web/assets/foley-license.txt). `tools/build_foley.py` rebuilds the bank from `art/audio-sources` (miniaudio, numpy, scipy).

Game Over, Game Paused and Stage Clear use baked extruded neon letters; reduced motion keeps a static glow. Normal graphics includes one-bounce **baked water reflections** from the harbor sky, a live boat reflection, stage lighting and ground-plane cast shadows for balls, gulls and drops: five progressively blended detail levels, with direction and length set by the stage light. All ten harbors now also have a smaller right-bank village. Single-bounce reflection rays are baked for its glass, terracotta roofs and curved dome using each stage’s sun or moon; broken reflections carry the village colors onto the water. In stages 6–7, low sunlight catches individual panes, roof tile ridges and the domes on both banks in amber. Stages 8–10 use cooler silver-blue glints. These highlights are visible in the still panoramas. Rebuild the panoramas with `python3 tools/harbor_clock.py`, then the animated water atlas with `python3 tools/harbor_reflection.py` (Pillow and NumPy). No hardware ray tracing is required.

Start Game opens a six-second **World 3 — Earth** arrival sequence before the stage 1 countdown. Continues return directly to their stage. Quit to main menu from Pause asks for confirmation; cancel keeps the game paused. Quit game, below Options, asks for confirmation before destroying the WebView and removing the Android game task from Recents. In browsers that cannot close their own tab, it silences the game and shows a close-tab message. Two compact brushed-metal time-circuit panels sit at mirrored insets (including cutout clearance) over the harbor without a full-width shaded strip. The HUD is 40% smaller than the previous version. Pause sits inside the Lives/Continues housing, enlarged 20% independently of the meters. The optional FPS badge sits inside the Score/Stage/Time housing at its original display size; only the current stage number is displayed. Red nameplates identify Score, Stage, Time, Lives and Continues; a bundled seven-segment font lights the numeric readouts, while Lives keeps its pixel hearts. Fruit, poop and non-life gull boxes fall 35% slower than the previous build. Heart boxes, expiry times and non-gull loot are unchanged.

The title keeps the original animated hero in its restored position, Vera's animated medallion and the two dogs. The yellow, red and
blue **POP ATTACK** wordmark rocks in perspective; reduced motion shows still
art. Rebuild the wordmark with `python3 tools/attack_title.py`.

## Art and preview

Run `python3 tools/preview_game.py --port 3004` to serve only the game files.
In Arena, open the embedded Live Preview rather than a raw sandbox URL, which
may require a protected gateway header. For offline `file://` play, use the
generated standalone HTML.

### Rebuilding the shipped art

The generated WebP art is committed, so no bake is needed to play or build. The one tool per asset family:

| Output in `web/assets/` | Tool | Needs |
| --- | --- | --- |
| `hero-energy-*.webp`, `energy-motion-data.js` | `tools/build_energy_assets.py` from the preserved study, directional sheets and provisional transitions | Pillow, NumPy, OpenCV |
| Directional walk/two-hand source sheets | `tools/build_directional_energy.py` (keeps accepted study sheets separate) | Pillow, NumPy, SciPy |
| `hero-motion-*.webp` and `marcos-motion-data.js` (preserved rifle build) | `research/animation-study/build_preview_assets.py`, then `tools/install_motion_assets.py` | Pillow, NumPy, SciPy for generation; standard library for copying |
| `hero-2d-*.webp` (preserved v4 art) | `tools/build_hero_2d.py` | Pillow, NumPy, SciPy |
| `ball-materials.webp`, `ball-preview.webp` | `tools/bake_materials.mjs` | Chromium + playwright-core |
| `kika-motions.webp`, `dog-sit.webp` | `tools/kika_atlas.py` | Pillow, NumPy |
| `neon-*.webp`, `pop-attack.webp`, `world-clear.webp` | `tools/neon_title.py`, `tools/circuit_hud.py` | Pillow, NumPy |
| `gull-*.webp` | `tools/gull_atlas.py`, `tools/gull_items.py` | Pillow, NumPy |
| `dolphin-*.webp` | `tools/dolphin_coat.py`, `tools/dolphin_spray.py` | Pillow, NumPy |
| `harbor-01…10.webp` | `tools/harbor_clock.py` (+ `harbor_village.py`, `harbor_water.py`) | Pillow, NumPy |
| `water-reflections.webp` | `tools/harbor_reflection.py` | NumPy |
| `gold-aura.webp`, `aura.webp` | `tools/lightning_aura.py` | Pillow, NumPy |
| `samples` in `sample-bank.js` | `tools/build_foley.py` | miniaudio, NumPy, SciPy |

**Animated player and hitbox.** `web/energy-player.js` routes the WIP 2D
poses; `web/energy-lighting.js` applies inferred normal-map lighting and
`web/energy-effects.js` paints the separate beam. Collision dimensions in
`web/game.js` remain `heroHeight=57.2`, half-width `11.88`, head inset `5.5`
and foot inset `2.2`. Pickups, aura and damage feedback remain; beam origins
now use the selected hand landmark or the existing ladder muzzle.

`ball-preview.webp` is the half-size title/menu sheet; the full material atlas
is loaded during the countdown. Tap the right half of the screen or press Space
for one beam; a fresh press is required after that beam retracts. Twin arrows
add a second independent slot. Each beam advances at 321.4 units/second along
its chosen straight or diagonal path.

A clock halves ball speed for **three seconds**. Green grants **four active-play
seconds** of invincibility; combining it with a blue shield forms a four-second
gold aura. The shield absorbs one ball hit and grants one second of protection.
Boosts expire after five seconds on the ground and reset between stages. See the
drop table below for roll rates and duplicate rules.

Drag on the left to move with the fixed eight-way stick; an eight-pixel drag
starts full-speed movement. A right-side press fires once. Hold up-left or
up-right on the stick while pressing Fire for a 45° shot; otherwise it fires
straight up. Keyboard players can hold ↑/E with ←/→ or A/D while pressing
Space. The shot direction is fixed at launch and a ladder forces vertical fire.
The two fingers do not steal each other's roles. Options can reverse the controls and save graphics,
audio, picture and framerate preferences. Low graphics disables background
motion, world shadows and dynamic character lighting; gameplay remains the
same. Show framerate is on by default and displays rendered FPS. Both graphics
modes target 60 FPS, but measured performance is not guaranteed (see above).
The game canvas follows viewport and device pixel ratio up to the Full HD cap.
Android stays immersive; browsers request fullscreen on Start where supported.

The lives meter always has five slots (three filled at the start). Active readouts stack at the top center: **Invencible**, **Time manipulation**, **Jammed**, then **Slowed**. A bomb cascade takes over the stack, showing **PopATTACK** only on actual split waves. Other notices return if still active after the final flash. Notices have brighter glow without opaque panels. The wordmark appears with the pop frames and disappears between waves; tiny-only pickups do not flash. Reduced motion keeps the glow static.

Options keeps the existing picture levels and offers three saved saturation presets: **Normal** (default, unchanged), **Vivid** (+15%), and **Cinematic** (−10%). In a short viewport, drag the wide gold scrollbar on the right or use the wheel over it. The setting rows themselves do not scroll on swipe or wheel. Bricks have textured tops, bevels and shaded ends; ladders stand out from the platforms on mounting brackets, with projecting treads, shaded rail sides and a wider stance at the feet. Both project shadows onto the quay in normal graphics. Center notices have extruded edges and a quick metallic shimmer. Game Paused and Stage Clear share a 1.4-second light sweep; PopATTACK shimmers rapidly during each bomb wave (static with reduced motion).

## Full HD artwork

The ten stage backdrops are finished at 1920×1080 from the original harbor painting. Twin harpoons and the smiling brass clock use scalable vector faces in supersampled crate tiles. Ball glass is baked at 256px per sphere with smaller filtered copies for each split tier; the pop animation uses 198px frames. The gulls and other effects use baked art.

## Item drop rates

Each range progresses linearly from stage 1 to 10. The five common boosts are twin arrows, blue shield, speed boots, clock and bomb.

| Source | Each common boost | Green aura | Extra life |
|---|---:|---:|---:|
| Balls (per stage attempt) | 11% → 25% | 5% → 11% | 1% |
| Shot gull (one exclusive roll) | 8% → 15% | 5% → 8% | 1% |
| Breakable brick (one exclusive roll) | 5% → 15% | 5% → 15% | 1% |

Successful ball boost rolls get one conditional second roll at the same rate (never for a heart). All scheduled boxes occupy different non-final pop numbers. Kika is disabled, so her bite-heart roll cannot occur. Bricks have a 69% → 9% chance of no item. Collect a box in flight or within five active seconds after landing; non-life gull boxes use 32.5% of normal fall acceleration; gull hearts retain 50%. Ordinary duplicates award +500 instead of stacking; green on gold refills the timer without points. Collecting a heart at five lives awards +10,000. At timeout only existing heart boxes remain, only shot gulls (1%) can release new heart boxes, and flying gulls can release poop (5.15%) but no new fruit.

## Verification and frame pacing

`tests/directional-energy.mjs` checks all three fixed-at-launch paths, trusted
touch and keyboard input, the visible gap, collision order, ladder cases,
twin slots and the new animation poses. `tests/energy-player.mjs` checks Normal,
Low and fallback paths, actual shader pixels, movement, pause, ladder,
fall/landing, hit and clear. Run them against a source HTTP URL, extracted APK
`assets/index.html` or standalone HTML; they require `playwright-core` and a
Chromium executable. `tests/fullhd.mjs` exercises wider
gameplay and a conservative stage-reachability probe. The probe prints
unresolved routes as warnings; set `STRICT_STAGE_REACHABILITY=1` to fail on
them. `tests/native-display.mjs`, `frame-scheduler.mjs`, `crate-cache.mjs`,
`energy-worker-scheduling.mjs`, `energy-lighting-parity.mjs` and
`parallax-layer.mjs` cover the cap, scheduling, cached art and lighting paths.
For comparable desktop paint measurements, run `tests/frame-pacing.mjs`
against extracted APK assets or a standalone HTML with the same browser,
machine and launch flags; set `BENCH_LOW=1` for Low. By default it waits for
image warmup before sampling. Set `BENCH_REAL_START=1` to use the actual world
briefing and countdown, `BENCH_DIAGONAL=1` to exercise aimed shots, and
`BENCH_DETAIL=1` for cache and stall information. Local-file tests run offline;
desktop software numbers are not a physical-phone
performance measurement.

### Android launch troubleshooting

`bash tests/android-launch.sh [apk]` installs and cold-launches the named APK on
a USB-connected Android device. A differently signed installed build must be
uninstalled first, clearing its app data. A desktop browser test is not an
Android installation or performance test.
