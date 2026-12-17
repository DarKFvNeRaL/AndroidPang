# POP ATTACK — AndroidPang

## Current state — read this first

**Development prototype (2026-12-16):** the current working source includes
five worlds, including playable Mars and Moon drafts, and the updated local
background effects. `DEV_UNLOCK_ALL_WORLDS` is intentionally enabled for
verification and must be disabled for a production build. Mars/Moon still use
1376×768 placeholder backdrops and need gameplay, visual and physical-device
validation; no new APK or release was built. See the latest [handover](HANDOVER.md)
and [development notes](design/README-mars-moon.md). The V6 official release
below remains protected, but the current source is now ahead of that release.

**Official release: version 6 — `PopAttackV6` (2026-12-12)**: V5 plus the
PopAttackV5-tweak1 work (cosmic title screen, Marcos's medallion bag, no 2 s
immunity after a green aura ending, an animated 9-step "How to play" with Kika,
and the World 3 / Earth intro in the logo colours). Its released source is the
base of the current development prototype (name new builds
`PopAttackV6-tweakN`). Full list: [CHANGELOG-V6.md](CHANGELOG-V6.md). V6 is not
phone-tested yet.

**Previous official release: version 5 — `PopAttackV5official` (2026-12-10)**, the
PopAttackV4-tweak2 round 17 build (byte-identical; tested and approved by the
user on their phone). Its release stays. The `PopAttackV2NewModels.apk` release asset is kept
too: every build uses it as the Android shell. Never overwrite, re-sign,
rename or remove these release assets without an explicit user request; new
builds get distinct names (e.g. `PopAttackV6-tweak1`).

**Repo clean-up (2026-12-12, user request):** the old non-release tags
(`title-build-*`, `marco-sheet-build-2026-11-20`, `kika-classic-baseline`,
`hero-art-r2`, `build-2026-11-20`) and the `archive` and
`arena/ae4936c0-androidpang` branches were deleted. Every one of those commits
except the archive branch's was already in `main` history; the archive files
were moved to [`docs/history/`](docs/history/). Releases kept: `v6`,
`v5-official` and `v2-newmodels`.

**Release clean-up (2026-12-10, user request):** the V3 and V4 releases, the V2 browser zip and the old test releases (`v4-tweak2`, `v4-tweak2-r17`, `arena-player-2026-11-29`, `hd720-horizontal-test`) were deleted from GitHub. Only `v5-official` (APK + browser zip) and the `v2-newmodels` APK remain; the V2 APK stays because every build uses it as the Android shell. The V3/V4 source stays in Git history (`7d27d72`, `e96b87f`), and their hashes stay pinned in `tools/version2.py` so a recovered copy can still be checked.

### Releases

Binaries are **GitHub Release assets**, not committed files
(<https://github.com/DarKFvNeRaL/AndroidPang/releases>). The SHA-256 values
below (also pinned in `tools/version2.py`) are the protection: check a download
with `sha256sum` before using it.

| Release | File | Size | SHA-256 |
| --- | --- | ---: | --- |
| [`v6`](https://github.com/DarKFvNeRaL/AndroidPang/releases/download/v6/PopAttackV6.apk) | `PopAttackV6.apk` | 44,219,957 bytes | `fe236777c1c0c130898c089362a2c88f04101133801405d453dea870a3a2d3d0` |
| [`v6`](https://github.com/DarKFvNeRaL/AndroidPang/releases/download/v6/PopAttackV6-browser.zip) | `PopAttackV6-browser.zip` | 46,170,295 bytes | `d08f5e2d25634c8c41da55141f6e45f4a651380f7e85de3e3784d9d9027d5647` |
| [`v5-official`](https://github.com/DarKFvNeRaL/AndroidPang/releases/download/v5-official/PopAttackV5official.apk) | `PopAttackV5official.apk` | 44,056,564 bytes | `500a0eafd3ebb12ee06e2857d51fbb4916b0315b6db7b96d1f96309ac7cb7c79` |
| [`v5-official`](https://github.com/DarKFvNeRaL/AndroidPang/releases/download/v5-official/PopAttackV5official-browser.zip) | `PopAttackV5official-browser.zip` | 46,006,631 bytes | `1090f796a06d3f796e96301277b7d66f26c243c6cf58234c0f27c723b54d1dec` |
| [`v2-newmodels`](https://github.com/DarKFvNeRaL/AndroidPang/releases/download/v2-newmodels/PopAttackV2NewModels.apk) | `PopAttackV2NewModels.apk` | 55,920,785 bytes | `0ab36b33897cff3c32bf7df409b81ebec5a71a22150d8ae3a58bfea6ce854f7a` |

V6 = V5 + a cosmic title screen (stars, comets, galaxy; Yamcha and Kika on an
asteroid), Marcos's shoulder bag back on the title medallion, no 2 s immunity
after a green aura ending, an animated, skippable 9-step tutorial after START
GAME (mini Marcos, logo lettering, blue/red/yellow buttons, step 9 "Meet
Kika", corrected "All the details"), and WORLD 3 / EARTH in yellow, red and
blue. Gameplay is otherwise identical to V5 (`opt-replay` identical). Details:
[CHANGELOG-V6.md](CHANGELOG-V6.md).

V5 = V4 + authored, logical stage maps (redesigned for stages 2–10), one gold
brick on stage 5 that always drops an extra life, items that land on wooden
decks, a 15 % gentler difficulty with an extra late-stage ease, a 5 % smaller
hazard box, a ladder-shaped climbing hitbox, a 10 % slower beam, a guaranteed
twin beam from bombs, an aura-sized gold hitbox, an arcade loading screen with
the next stage pre-built during the clear freeze, solid ladder hatches for
balls, 2 s immunity rules, and FPS-stability work (no mid-play image decodes,
55 % less garbage) with identical visuals and gameplay. Full list, numbers and
verification: [CHANGELOG-V5.md](CHANGELOG-V5.md).

V4 = V3 + optimizations (Basis textures, Opus audio, lazy loading, cached
backgrounds/bricks, jitter-tolerant 60 FPS cap), Marcos and Kika silhouette
shadows at 68 %, Kika's shadow meeting her paws, a 25 % faster climb animation
and Marcos 5 % smaller (drawing and hitbox). Details, measurements, rules and
known issues: [HANDOVER.md](HANDOVER.md).

All builds since V2 use the V2 Android shell and the **same key** (certificate
`android/version2-cert.der`), so they install as updates over V2 and keep high
scores. The browser ZIP holds one offline `PopAttack.html`; extract it and open
it in a browser.

Older history (the full handover log, pre-V2 test builds and their hashes)
is in [`docs/history/`](docs/history/) (moved from the `archive` branch,
deleted 2026-12-12). Older commits on `main` still contain the committed binaries.

## Build, test and sign

The checked-in atlases are sufficient to package or preview; Python's standard
library handles the normal packaging/export steps. The first build downloads the
V2 Android shell from the `v2-newmodels` release into `build/shell/`
(gitignored) and refuses it unless its SHA-256 matches; to work offline, put a
verified copy there (`python3 tools/version2.py` fetches it):

```bash
python3 tools/package.py                 # build/PopAttack-unsigned.apk
python3 tools/standalone.py              # build/browser/PopAttack.html and ZIP
python3 tools/preview_game.py --host 0.0.0.0 --port 3004
```

The package tool verifies the V2 shell's hash and copies its non-asset Android shell with
`android/menu-audio.dex`, adding the editable `web/` resources. The browser
exporter writes under `build/` by default and refuses the repository root.
Both tools refuse to write over the protected V2/V3/V4/V5/V6 file names, including linked aliases. `build/` is
disposable; neither command changes the delivered pair. Energy textures and
crate icons are embedded for restricted offline `file://` origins. To change
the native shell itself, `tools/menu_audio_dex.py` uses `android/base-shell.dex`
and `tools/native_shell.py`; it additionally needs Java and apktool 2.4.1.
Routine builds do not need the Android SDK. `web/sample-bank.js` is a
generated intermediate (not committed): `tools/build_foley.py` writes it, then
`tools/build_opus_audio.py` builds the shipped `web/sample-bank-opus.js`.
To serve built APKs/ZIPs from `build/` for download: `python3 .serve/serve.py [port]`.

For Python 3.11 asset regeneration and signature tests, and Node 20+ browser
tests, install the pinned development dependencies (Chromium itself is separate):

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
npm ci
python tools/build_matched_walk.py --check
python tools/build_character_match.py --check
python tools/build_energy_assets.py --check
python tools/build_speed_aura.py --check
python -m unittest discover -s tests -p 'test_*.py'
```

Build the unsigned APK and browser export first: the Python suite checks their
contents. Set `VERIFY_V1_SOURCE_PARITY=1` for the optional cleanup comparison;
future intended game changes will naturally invalidate that comparison. Set
`CHROME_BIN` to a local Chromium executable before running, for example:

```bash
export CHROME_BIN=/path/to/chromium
node tests/gull-ladder-character-match.mjs build/browser/PopAttack.html
node tests/matched-walk-shot-lock.mjs build/browser/PopAttack.html
node tests/energy-player.mjs build/browser/PopAttack.html
```

Some headless hosts need extra Chromium flags in `CHROME_ARGS` as a JSON array;
do not assume sandbox or SwiftShader performance represents a phone.

To make a *new* signed APK, install OpenSSL, keep the private key outside Git
and use a distinct output name. `android/version2-cert.der` is the public
certificate of the V2 key (used by V2, V3, V4, V5, V6 and their tweaks), not a key:

```bash
python tools/sign_apkv2.py build/PopAttack-unsigned.apk build/PopAttackV6-tweakN.apk \
  --key /secure/path/key.pem --cert /secure/path/cert.pem
python tools/sign_apkv2.py --verify build/PopAttackV6-tweakN.apk --cert android/version2-cert.der
```

Only the same private key can update an existing install; with a different key
Android requires uninstalling first, **clearing its data and high score**. The
key is held by the owner outside the repository. Never commit keys.

## Game mechanics

**Campaign puzzle revision (development):** The 50 layouts have an intent inventory; Mars and Moon layouts have been revised, and Mercury 7 has a new climb/drop route. Moon 3 includes a breakable-pane ball chamber; Mars 5 and Moon 2 have fixed, optional gold lives accessible from a lower terrace. Ball/stone pace now rises across world transitions as well as within each world. These are still development designs: a 50-stage human playthrough and difficulty balancing remain outstanding. See `design/campaign-puzzle-audit/review.md` for stage intentions and test limits.

**Mercury development prototype:** The four hazard sizes are spinning chrome hexagonal stones. They move without gravity along straight paths and ricochet off solid surfaces; stones pass through each other. Splits still produce two smaller hazards, leaving on mirrored paths, and power-ups use the existing rules. Collision uses the rotating hexagonal outline; movement is sub-stepped for rotation. This is a prototype requiring human playthrough and Android performance testing. Other worlds retain ball physics.

A ten-stage, Super Pang–style harbor arcade game.

**V6 changes (take precedence over everything below).** Detailed in
[CHANGELOG-V6.md](CHANGELOG-V6.md).
- **Immunity:** no aura ending grants the 2 s immunity any more; when a green
  aura runs out Marcos can be hit straight away. The 2 s with the ring follows
  a broken shield, a lost life or the timer reaching 0.
- **Tutorial:** START GAME on a fresh run (also Play again, Enter) opens an
  animated 9-step "How to play" (`web/tutorial.js`, `web/tutorial-sprite.js`),
  skippable at any time; LET'S POP! on the looping last step starts the game.
  Continue? and Resume skip it; Options → How to play opens it alone.
  Automated browsers skip it unless the URL has `?tutorial`.
- **Title and intro:** cosmic title screen; World 3 / EARTH intro in the logo
  colours with "01 — 10".

**V5 rules (take precedence over older text below).** Each is detailed in
[CHANGELOG-V5.md](CHANGELOG-V5.md).
- **Maps:** authored per stage (`stageMaps` in `web/bricks.js`), nothing rolled;
  positions are width fractions plus pixel offsets, so pieces keep touching on
  any screen shape. Only stage 5 has a gold brick (80 % opacity, gold shards):
  it can only be shot from the ladderless garden and always drops an extra
  life, overtime included.
- **Pace:** ball pace per stage 0.56, 0.611, 0.629, 0.650, 0.672, 0.686, 0.700,
  0.713, 0.726, 0.739 (15 % gentler than V4, then −2 % at S3 … −9 % at S10;
  gulls eased by the same factors).
- **Marcos:** the hazard box is 5 % smaller on the same feet line (drawn size,
  head clearance and pickup reach unchanged); on a ladder he uses two boxes
  shaped like the climbing pose. The walk animation is 25 % slower and the climb
  animation 15 % faster, at unchanged speeds.
- **Beams:** 289.26 units/s; a beam frees its slot on contact; a straight-up
  beam ignores everything at or below its start line (glass underfoot never
  breaks); it passes a ladder hatch only while Marcos is on that ladder.
- **Items:** land on the first wooden deck below them (glass doesn't catch
  them); intact glass holds items, and shooting the glass drops them. A caught
  bomb guarantees one extra twin-beam item from one of its splits.
- **Gold aura:** pops balls with a hitbox matching the drawn flame; when gold
  ends the blue shield stays, with no extra immunity.
- **Immunity:** 2 s, with the ring, after a broken shield, a lost life or the
  timer reaching 0 (V5 also gave it after a green ending; removed in V6).
- **Balls:** decks are fully solid for balls, including ladder hatches;
  rails and rungs don't bounce them.
- **Loader:** an arcade loading screen (Kika drawn in code); the next stage
  is built during the 5 s clear freeze, so "Next stage" never waits.
- **Kika:** on her normal schedule; at stage clear she walks (not leaps) to her
  spot when it is within 80 px.

Every stage starts with at least one largest-size ball. All ten ball trajectory speeds are 15% lower than the S20 recovery build (`192eb74`); their relative difficulty ramp and rebound heights are unchanged. The campaign opens with one slow big ball and adds one starting ball each stage. Midnight Marina opens with ten balls, five of them large and grants 135 seconds to pop them. Balls stay still for the first half-second after the countdown. All four ball radii, including hitboxes, are 10% smaller than the previous build (largest radius 37.3635 units); the material uses 98% opacity in both graphics modes. Each child is still half its parent’s diameter. Balls rebound immediately on floor contact, and popped bubbles shed curved, reflective fragments. Each big ball splits into two medium balls, each medium into two small balls, and each small into two tiny balls. One hit pops a tiny ball: 15 hits clear the entire family. Each split slows its descendants by another 3%, with no change to other families.

The harbor progresses through ten lighting keys. Stage clear resets equipment,
fades the equipped shield aura over 1.8 seconds and starts the celebration
music after one active second. Kika is enabled again (since V4-tweak1). Pause freezes the transition,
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
quarter base movement speed, a single beam and no new non-life boosts.

Stage brickwork uses authored maps (V5: one fixed layout per stage, see the
V5 rules above). A tower's top deck carries the ladder ends, and lower
decks share a continuous shaft. Hold up/down to climb or descend; release to
stop. At a lower deck's height, hold inward to step onto it without a hatch;
shuffling off elsewhere falls. A top-latch transfer moves the player between
rungs and the top deck and temporarily disables firing. Glass can obstruct
ladders and beams; short glass bricks award 50 points and may drop a box,
while reinforced beams are indestructible. Only balls count toward stage clear.

Green alone grants invincibility but does not pop balls on contact. Combining
green and blue produces a gold aura: touching balls pop once per lineage during
that gold cycle. Starting ball colors are drawn without replacement from seven
ordinary colors; children inherit their parent's color except for the tiniest
tier, which is red. Extra lives are awarded at 20,000, 100,000 and 1,000,000
points, up to five hearts. Continues retain the score and reached milestones.

The shield and green/gold effects remain visible around the player, and an
orange recolor of the shield aura surrounds the character while a clock's
time manipulation is active. When several apply, one aura shows at a time in
the order blue < orange < green < gold. The three persistent boosts — blue
shield, twin beams and speed boots — also light up as GEAR chips in the
top-left HUD frame next to TIME; timed boosts keep their center-screen
readouts.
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

### Maintaining the shipped art

The generated runtime assets are checked in; regenerating art is **not**
required to play or package. Activate the Python development environment below
before running the generators. Not every shipped image has a source generator;
retain checked-in images such as `kika-motions.webp` even though Kika gameplay
is disabled, because they are still referenced by the game.

| Source or output | Generator | Dependencies |
| --- | --- | --- |
| Supplied 24-frame walk → `art/energy-character/matched-walk/` | `tools/build_matched_walk.py` | Pillow, NumPy, OpenCV |
| Provisional pose keys → `art/energy-character/character-match/` | `tools/build_character_match.py` | Pillow, NumPy, OpenCV |
| Those sheets → `hero-energy-*.webp` and `energy-motion-data.js` | `tools/build_energy_assets.py` | Pillow, NumPy, OpenCV |
| `speed-aura-red.webp` | `tools/build_speed_aura.py` | Pillow, NumPy |
| `time-aura-orange.webp` | `tools/build_time_aura.py` | Pillow, NumPy |
| `ball-materials.webp`, `pop-frames.webp`, `ball-preview.webp` | `tools/bake_materials.mjs` | Chromium, playwright-core, Pillow |
| `neon-*.webp`, `circuit-metal.webp`, `quay-circuit.ttf` | `tools/neon_title.py`, `tools/circuit_hud.py` | Pillow, NumPy, SciPy, fontTools |
| `gull-*.webp`, `dolphin-*.webp` | `tools/gull_atlas.py`, `gull_items.py`, `gull_shadows.py`, `dolphin_coat.py`, `dolphin_spray.py` | Pillow, NumPy, SciPy |
| `harbor-01…10.webp`, `tide.webp`, `water-reflections.webp` | `tools/harbor_clock.py`, `harbor_water.py`, `harbor_reflection.py` (keep `coast.webp`) | Pillow, NumPy |
| Title wordmark and Vera/Yamcha art | `tools/attack_title.py`, `title_vera.py`, `title_yamcha.py` | Pillow, NumPy |
| `gold-aura.webp`, `sample-bank.js` | `tools/lightning_aura.py`, `tools/build_foley.py` | Pillow, NumPy, SciPy, miniaudio |

The first five generators support `--check` without writing. For the character,
run them in the order shown; the approved walk is not to be altered. The rear
climb/descent drawings place the hands 15% closer together and the boots 20%
wider apart than the original rear study, per review; the torso is untouched.
Artwork
regeneration may vary with image-library versions and platforms. See the
latest handover for the tested environment and remaining pose limitations.

**Animated player and hitbox.** `web/energy-player.js` routes the current 2D
poses; `web/energy-lighting.js` applies inferred normal-map lighting with a
cool rim light and beam-tinted spill, and `web/energy-effects.js` paints the
separate beam. Every cycle carries 48 baked frames (24-frame `-low` variant),
both at the logical 384×640 cell density; the idle breathes on a three-second
cycle and leaving a deck or ladder plays a dedicated flailing fall cycle.
The cast shadow pools under the actual boot span of the current frame with a
small contact-occlusion ellipse per boot, and standing poses add a faint
quay reflection. Collision dimensions in
`web/game.js` remain `heroHeight=57.2`, half-width `11.88`, head inset `5.5`
and foot inset `2.2`. Pickups, aura and damage feedback remain; diagonal
beam origins use the leading-hand landmark, while every vertical beam starts
at the player's local feet/rung line.

`ball-preview.webp` is the half-size title/menu sheet; the full material atlas
is loaded during the countdown. Tap the right half of the screen or press Space
for one beam; a fresh press is required after that beam retracts. Twin beams
add a second independent slot: the main beam is Ferrari red, the second dark
pine green, and each beam's light spill tints the character accordingly. Each beam advances at 289.26 units/second (V5) along
its chosen vertical or diagonal path.

A clock halves ball speed for **three seconds**. Green grants **four active-play
seconds** of invincibility; combining it with a blue shield forms a four-second
gold aura. The shield absorbs one ball hit and grants two seconds of protection with the ring (V5).
Boosts expire after five seconds on the ground and reset between stages. See the
drop table below for roll rates and duplicate rules.

Drag on the left to move with the full 360° proportional stick: past an
eight-pixel dead zone the exact drag direction is kept and movement speed
ramps to full strength over a further 34 pixels, so walking and climbing
scale with the push. Firing keeps the three fixed directions. A right-side
press fires once. Hold the stick clearly up-left or up-right while pressing
Fire for a 45° shot; otherwise it fires straight up. Keyboard players can hold ↑/E with ←/→ or A/D while pressing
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

The ten stage backdrops are finished at 1920×1080 from the original harbor painting. The double-beam pickup uses a red+green vector face in supersampled crate tiles; the time pickup uses an orange recolor of the blue aura art (`tools/build_time_aura.py`, matching the fruit pigment `#ff9512`), and its **Time manipulation** readout uses the same orange. The slowdown mechanic and its three-second duration are unchanged. Ball glass is baked at 256px per sphere with smaller filtered copies for each split tier; the pop animation uses 198px frames. The gulls and other effects use baked art.

## Item drop rates

Each range progresses linearly from stage 1 to 10. The five common boosts are twin beams, blue shield, speed boots, clock and bomb.

| Source | Each common boost | Green aura | Extra life |
|---|---:|---:|---:|
| Balls (per stage attempt) | 11% → 25% | 5% → 11% | 1% |
| Shot gull (one exclusive roll) | 8% → 15% | 5% → 8% | 1% |
| Breakable brick (one exclusive roll) | 5% → 15% | 5% → 15% | 1% |

Successful ball boost rolls get one conditional second roll at the same rate (never for a heart). All scheduled boxes occupy different non-final pop numbers. Kika is enabled again (since V4-tweak1); her heart roll applies only to her tiny-ball bites. Bricks have a 69% → 9% chance of no item. Collect a box in flight or within five active seconds after landing; non-life gull boxes use 32.5% of normal fall acceleration; gull hearts retain 50%. Ordinary duplicates award +500 instead of stacking; green on gold refills the timer without points. Collecting a heart at five lives awards +10,000. At timeout only existing heart boxes remain, only shot gulls (1%) can release new heart boxes, and flying gulls can release poop (5.15%) but no new fruit.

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
