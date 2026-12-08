# POP ATTACK — AndroidPang

Branch: `arena/ae4936c0-androidpang`.

## Current state — read this first

**Official release: version 4 — `PopAttackV4official` (2026-12-08).** The
user designated the PopAttackV3-tweak7 build (byte-identical) the new
official, untouchable release; the source on `main` matches it. Versions 3
(`PopAttackV3official`) and 2 (`PopAttackV2NewModels`) stay in `main` and stay
untouchable too. Do not overwrite, re-sign, rename or remove any of these
files without an explicit user request; future builds must have distinct
names (e.g. `PopAttackV4-tweak1`).

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttackV4official.apk` | 44,040,010 bytes | `171868e669324b448e68310e6c5ab288235dcb56383ccba85ff586a47d937d40` |
| `PopAttackV4official-browser.zip` | 45,990,854 bytes | `41da653666d42282f72e3ec270cf1dc29b14eeb43893d4de6315d190c6b73119` |
| `PopAttackV3official.apk` | 55,721,619 bytes | `c15fbd3f8dce50befa53cbf03e9d1779778bd2640c56d8b539cd6978760040f5` |
| `PopAttackV3official-browser.zip` | 56,200,655 bytes | `fdcd89346ff2ebaee012fbbb48f877551e9f1eb75a9a40c567da230a595105f3` |
| `PopAttackV2NewModels.apk` (V2) | 55,920,785 bytes | `0ab36b33897cff3c32bf7df409b81ebec5a71a22150d8ae3a58bfea6ce854f7a` |
| `PopAttackV2NewModels-browser.zip` (V2) | 56,402,088 bytes | `4cd49275757f175703f8687b2c264771a80f1d4bc6504b34c64f1fcae30af4a9` |

V4 = V3 + optimizations (Basis textures, Opus audio, lazy loading, cached
backgrounds/bricks, jitter-tolerant 60 FPS cap), Marcos and Kika silhouette
shadows at 68 %, Kika's shadow meeting her paws, a 25 % faster climb animation
and Marcos 5 % smaller (drawing and hitbox); APK 44.0 MB (V3 55.7 MB). Details,
measurements, rules and known issues: the latest [handover](HANDOVER.md) entry.

V3 and V4 are built from the V2 Android shell and signed with the **same key**
as V2 (certificate `android/version2-cert.der`), so they install as updates
over V2 (keep high scores). V1 installs still need uninstalling first. The browser
ZIP holds one offline `PopAttack.html`; extract it and open it in a browser.
V3 = V2 + Marcos tweaks (size, speed, fall frames, south shadow, diagonal-shot
light, stage-1 ladder) + Kika rebuilt from the user's clean frames; details
and known issues are in the latest [handover](HANDOVER.md) entry. Everything
below this block predates V2 and is kept as history; where it mentions v1
artifacts, read v3.

### Older notes (pre-V2)

The current separately named test build is the **ladder, kiting and
low-gull** pass: analog ladder entry now requires a near-full straight-up
push (≥95% strength, within ±8°); the post-shot movement lock is 0.05 s
instead of .21/.42 s, while the shot poses keep their visual durations;
touch release snaps the control back to neutral; every vertical beam starts
at the player's local feet/rung line; gulls can dive to within 14 units of
the quay. The 45° diagonal remains movement-driven and still launches from
the leading palm.

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-ladder-kite-test.apk` | 54,214,973 bytes | `09555016a0856d77aae5280d5bf2028338b958b00ef5fd0cc58c1c8ccc8a0ded` |
| `PopAttack-ladder-kite-test-browser.zip` | 54,680,387 bytes | `ca70a8bee673282f20c1852236875d7bdf15716ce35751131bc4df03479d6686` |

The previous separately named test build is the **diagonal shot** pass
(user-confirmed): the beam direction follows movement — standing still
fires the vertical two-handed shot, while walking fires a 45-degree
diagonal beam in the walking direction from the leading one-arm pose, whose
art is baked to its authored ~59-degree diagonal angle so the arm points
along the beam. Its original .21/.42 s input locks are superseded by the
shorter recovery in the current pass. No new animations; the 86-degree
near-vertical variant and horizontal cycle remain unshipped:

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-diagshot-test.apk` | 54,214,636 bytes | `4b9b11394e3ba3b211e7432a75d80521fcd6dbc59af03613a565a7ddc344cfae` |
| `PopAttack-diagshot-test-browser.zip` | 54,680,032 bytes | `98c1010526cc19bf9986a0adabf2500a673df048953f83af017373587d71f30d` |

An earlier separately named test build is the **leading-arm** correction
pass: it established the viewer-leading one-arm animation (left walking raises
the viewer-left arm; right walking raises viewer-right). That build still
used vertical beams from the raised palm; it remains unchanged:

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-leadarm-test.apk` | 54,381,587 bytes | `88a595f474a619cdac6583c8f1fc152d07a54936f9ed3919a7e2a58a61b21fca` |
| `PopAttack-leadarm-test-browser.zip` | 54,846,827 bytes | `f1e0013d7139f81bc695f89599a5e0883aa334af7757175410f660d9cc1277d2` |

An earlier separately named test build is the **vertical-only shot**
pass. At the user's direction, every launched beam is vertical again (the
stick still aims movement exactly as before, but the fired ray always goes
straight up): shooting while standing plays a smoother two-handed raise that
now holds 0.42 s, while shooting on the move plays the one-arm pose — the
existing diagonal animation re-baked with the arm raised to 86° — for
0.21 s (that build used the trailing arm; the current leading-arm build
corrects the side). The unused horizontal-shot atlases were dropped from the
package (≈3.2 MB smaller APK), the walk cycle's arm swing was damped 20 %
via a user-approved optical-flow raster warp, and the software-lighting
worker's LRU budgets were raised to 32 MB (frames) / 56 MB (atlases) so a
whole stage's pose rotation stays resident — sandbox pacing shows p95 frame
interval 22.1 → 18.5 ms with zero mid-play cache evictions, at identical
visual quality:

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-vertical-test.apk` | 54,381,584 bytes | `27112b9b88a2eaf8147236bdae98c97af516d260869ec3548d2dc29d8b4a1ec3` |
| `PopAttack-vertical-test-browser.zip` | 54,846,825 bytes | `5c0c40bcc7b3aeca327a4c8840717fe6995cdb221378e7522f1b557c7afd85a0` |

An earlier separately named test build is the **aim + fall + latch**
pass. It reworks the aim zones to the user's protractor convention measured
from the horizon per side (0–20° above level fires horizontal, 20–70°
diagonal, 70–90° vertical; level and the entire lower half fire horizontal
toward that side), makes walking and ladder movement constant-speed (stick
deflections under 25% stand still, anything beyond moves at full speed —
the full analog vector still aims), removes the 720p renderer option
entirely (the buffer always tracks the native resolution up to Full HD),
slows the top-hatch mount to 0.6 s with an engine-drawn full-shaft-width
latch lid that is thrown open, held, and slammed shut in sync with the
transfer plus a re-baked 1.5×-amplitude 12-frame mount, and replaces the
fall cycle with a rotation-based windmill flail (asymmetric arm sweeps
about the shoulders, bicycle-kick legs, torso wobble — pose strip approved
by the user before the 48-frame bake):

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-aimfall-test.apk` | 57,597,506 bytes | `659d94152b69e31ee9158946cca73324c5d09e774e4edbc21b74c6040bbd647c` |
| `PopAttack-aimfall-test-browser.zip` | 58,061,894 bytes | `d11cd0ecadea1a1629f238bf3ed49d25eb8f4aa87768256928e206279e274413` |

An earlier separately named test build is the **HD-720 + horizontal shot**
pass: with explicit user approval, all gameplay art now ships at 720p-class
density (hero atlases at 192×320 per cell, halved sprite sheets and
1280-wide lossy backgrounds) while the render buffer stays at the phone's
native resolution up to Full HD; a new Options toggle ("720p renderer") caps
the buffer at 1280×720 for weaker devices. It adds a baked 48-frame
horizontal shot cycle (arm level at ±90°, fired from the leading palm), the
three user-specified aim zones (0–15° vertical, 15–80° diagonal, 80° and the
entire lower half horizontal; keys and stick combine additively), a 15%
visual trim on every aura except the golden bolt aura, and a 12-frame
hatch-latch opening animation scrubbed by the existing 0.46 s deck mount:

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-hd720-horizontal-test.apk` | 56,264,320 bytes | `8c29869b0db71e122fe444103b8941b3cc5b0dd55c5a182d633e3d9c72018e26` |
| `PopAttack-hd720-horizontal-test-browser.zip` | 56,728,272 bytes | `c60ea7951756da9630da529f3d203638d46a601ac8d153314a2c5ff27b4733e9` |

An earlier separately named test build is the **Full HD performance** pass:
with explicit user approval, every hero-energy texture atlas was re-encoded
from the 2× (768×1280-per-cell) density down to the logical 1080p-class
384×640 density — the full variant keeps all 48 baked frames per cycle and
the `-low` variant keeps 24 — and all atlases are now lossless WebP (the 2×
set needed lossy compression to fit; at 1× lossless is smaller than the old
lossy files). Decoded-pixel footprint and per-frame GPU texture uploads
dropped 4×, the WebGL lighting canvas shrank from 768×1280 to 384×640, and a
CPU allocation-churn pass removed per-frame garbage from the hot paths
(lighting change detection, light-parameter scratch reuse, cached image
triples, shadow boot-span math, sun-normal scratch). No gameplay, lighting
model, effect or animation was changed; software/WebGL lighting parity is
0.15/255 MAE:

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-fullhd-perf-test.apk` | 85,717,197 bytes | `f8ede8a85c80b1e7edadb73e1316db1925b594430320dd008a90f0a7fe3fb070` |
| `PopAttack-fullhd-perf-test-browser.zip` | 86,225,509 bytes | `d6b039ce55d80a12ac43b053c6bed878a5051ad8f76732615c5a22c3ebe4ec06` |

An earlier separately named test build is the **beam overhaul** pass:
Ferrari-red main beam with a dark pine-green twin beam (matching double-beam
crate icon and "beam" wording), a persistent top-left GEAR chip row (blue
shield, twin beams, speed boots) inside the HUD frame next to TIME, 48 baked
in-between frames per cycle at 2× cell resolution (768×1280) with a
half-density `-low` fallback set, rim-lit shader with beam-tinted spill,
boot-span cast shadows with per-boot contact occlusion, a quay reflection, a
dedicated flailing fall cycle, a breathing idle, a full 360° proportional
analog stick (firing keeps its three fixed directions), a rear pose with
hands 20% closer and boots 30% wider than the original drawing, and an orange
time-manipulation aura ranked blue < orange < green < gold:

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-beam-overhaul-test.apk` | 88,526,499 bytes | `c76fb6e6b3773552436386e4baf7f085fae0bed37d299c1df497c8fd14b60d1d` |
| `PopAttack-beam-overhaul-test-browser.zip` | 89,036,186 bytes | `d7fbfa5cceb0adec5a286bb89c726f26757326c4da20eb84514ac484e851c3de` |

The previous separately named test build (shorter shot lock, fixed-origin
palm beams, faster idle-to-walk turn, painted-rail ladder strafing, orange
time pickup, half-speed climb animation and adjusted rear pose) remains
byte-for-byte unchanged:

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-beam-ladder-refine-test.apk` | 49,446,167 bytes | `f3a80956a620f614387ae9cef5d8d2b5e6d0c0607f32219322e36a1b91ca3505` |
| `PopAttack-beam-ladder-refine-test-browser.zip` | 49,955,063 bytes | `ee20dbb2cd011944514a3cd26672abe6114be1c5b389854fe960022952c8afe9` |

Both test builds are v2 signed with the same certificate as v1, so they
install as updates over a v1 installation (same app ID and display name).

The walk uses the supplied side-view 2D artwork, cleaned, registered and
mirrored. It plays as **48 frames** per cycle (the 24 supplied drawings plus
24 baked optical-flow in-betweens); Low graphics and the software-lighting
worker use a 24-frame `-low` variant of every state. With user approval both
variants are encoded at the logical 384×640 cell density (1080p-class) since
the Full HD performance pass — the former 2× upscale was decode/upload cost
without visible benefit at gameplay size. Its distance-driven cycle is 81.9 world units, about
0.665 s at the 123.2-unit/s base speed; speed boots retain their 154-unit/s
speed. Since the vertical-only pass the walk's arm swing is damped 20 % by a
baked optical-flow warp (no other frames are optically warped). Shots launch
immediately; controlled movement pauses for only 0.05 s, while the visual
shot pose continues for .21 s (one-arm) or .42 s (two-hand). Gravity,
collisions and the rest of the game continue throughout. Beam direction
follows movement only: standing still (or on a ladder) fires vertical,
walking fires the 45° diagonal in the walking direction. Vertical beams
start at the player's feet/surface line; diagonals still launch from the
leading palm. The body stays anchored and each beam remains on its launch ray.
The idle-to-walk turn takes 0.14 s (1.5× faster) without changing walking
speed or other transitions. Foreground gulls can dive down to a center 14
units above the quay, independent of the player's height. Analog ladder
entry requires near-full straight-up deflection (≥95%, within ±8°); the
keyboard up command remains direct. Once attached, normal up/down climbing
and left/right rung strafing remain available. The touch stick axes and thumb
snap neutral on release. Intermediate-deck side exits and top transfers remain
supported. Climb/descent movement speed is unchanged, but the rung-stride
animation plays at half its former visual cadence.

The front-facing idle, shots, rear climb/descent and transitions are provisional
best-effort matches, not exact unseen views of a complete model. Foot locking,
ladder grips, hand positions and transitions need device review. The current
normal/occlusion maps and stage/blue lighting are inferred from 2D images. A
software-lighting worker may briefly show an unlit or older same-pose frame;
Low graphics or unavailable WebGL uses the color art without dynamic lighting.
Kika remains disabled in gameplay.

The render buffers follow device pixel density up to 1920×1080 landscape or
1080×1920 portrait; that is not a cap on browser/WebView compositor allocations.
The scheduler targets 60 FPS, but stable 59–60 FPS has not been established.
Physical Android installation, GPU performance and memory have not been tested.
The Full-HD narrow-stage reachability probe runs clean at every tested width
as of 2026-12-02; it previously warned about stages 6, 8--10 at widths
160--402 because it did not model the post-shot mount lock, intermediate
shaft landings or fall routes.

### Cleanup and scope

Superseded release files, unused prototypes and local recovery/draft copies
were removed from this branch and sandbox as requested. Build inputs, the
supplied native walk atlas, current pose sources, referenced art and applicable
licenses remain. Other branches and past Git commits were not altered, so old
files may still exist in history. Historical handover entries are not a current
inventory. The package output is a new build, not a byte-identical v1 rebuild:
only inactive motion metadata was pruned from the otherwise matching v1 game
inputs at cleanup time.

## Build, test and sign without touching v1

The checked-in atlases are sufficient to package or preview; Python's standard
library handles the normal packaging/export steps:

```bash
python3 tools/package.py                 # build/PopAttack-unsigned.apk
python3 tools/standalone.py              # build/browser/PopAttack.html and ZIP
python3 tools/preview_game.py --host 0.0.0.0 --port 3004
```

The package tool verifies v1's hash and copies its non-asset Android shell with
`android/menu-audio.dex`, adding the editable `web/` resources. The browser
exporter writes under `build/` by default and refuses the repository root.
Both tools guard v1 output paths, including linked aliases. `build/` is
disposable; neither command changes the delivered pair. Energy textures and
crate icons are embedded for restricted offline `file://` origins. To change
the native shell itself, `tools/menu_audio_dex.py` uses `android/base-shell.dex`
and `tools/native_shell.py`; it additionally needs Java and apktool 2.4.1.
Routine builds do not need the removed original APK or the Android SDK.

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

To make a *new* signed APK, install OpenSSL, use a private key outside Git
and a distinct output name. The checked-in `android/version1-cert.der` is public
verification data, not a signing key:

```bash
python tools/sign_apkv2.py build/PopAttack-unsigned.apk build/PopAttack-new-test.apk \
  --key /secure/path/key.pem --cert /secure/path/cert.pem
python tools/sign_apkv2.py build/PopAttack-new-test.apk --verify --cert /secure/path/cert.pem
python tools/sign_apkv2.py PopAttackV1.apk --verify \
  --cert android/version1-cert.der
```

V1's certificate fingerprint is
`78fb04883e76e13daae37b06641e9ee7d586d9b700af7d8fa71ea7b70f853cbc`. Its
private test key is not committed and may not survive a temporary sandbox; keep
it securely outside the repository if in-place updates are required. Without
the same private key, Android requires uninstalling the existing same-ID app
before installation, **clearing its data and high score**. A separate disposable
key is enough for smoke testing, not for updating v1. See `tools/sign_apkv2.py`
for a local test-key example. Never commit keys.

## Game mechanics

A ten-stage, Super Pang–style harbor arcade game.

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
quarter base movement speed, a single beam and no new non-life boosts.

Stage brickwork uses authored layouts. Stages 1–2 have no ladders; later stages
add climbable and stacked towers. A climbable tower rolls a left rail (45%),
right rail (45%) or both (10%). Its top deck carries the ladder ends, and lower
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
pine green, and each beam's light spill tints the character accordingly. Each beam advances at 321.4 units/second along
its chosen vertical or diagonal path.

A clock halves ball speed for **three seconds**. Green grants **four active-play
seconds** of invincibility; combining it with a blue shield forms a four-second
gold aura. The shield absorbs one ball hit and grants one second of protection.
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
