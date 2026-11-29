# POP ATTACK — AndroidPang

Branch: `arena/ae4936c0-androidpang`.

## Current state — read this first

The shipped player is the arena.ai **`Marcos-walk-breathe-2K.glb`** held-gun
model, rendered by `walking-model.js`/`walking-player.js`. Its 41-joint rig,
four influences, two 2048px maps and four clips (`Idle`, `Walk`, `Walk_Left`,
`Walk_Right`) are retained; the triangle-split mesh is welded and
quadric-decimated to ~155k triangles. Idle faces the player; moving left/right
plays the authored walk. A fire tap makes a 0.15 s back turn that raises the
rifle vertically, then resumes the prior movement; only that window locks
movement. Low/recovery graphics, lost/software WebGL, slow rendering and model
errors use idle/walk/shoot frames baked from this same model. Gameplay,
collisions, pickups and boosts are unchanged. Vera and the title dogs remain;
Kika is disabled in play.

### Current separate builds

| File | Size | SHA-256 |
| --- | ---: | --- |
| `PopAttack-arena-player.apk` | 43,658,055 B | `f89b53239dbc93284aa42531064f20077676a8c1e315d1c612cf7f71af364a6a` |
| `build/browser/PopAttack-browser.zip` | 44,019,985 B | `81a0e98280637325324786707c7213154634f2fc1df4645d668d11b6941a2594` |
| `PopAttack-marcos-animated.apk` | 61,380,991 B | `697dfc56250872882792eb44c20933d3e49e2f54266530f646d4dabc8cdedd3f` |
| `PopAttack-marcos-animated-browser.zip` | 61,899,707 B | `b1830477d686330a97799c910856113a33d890a182bc381f2e5e8b11470820e6` |

The arena APK is v2 test-signed with a fresh temporary certificate (SHA-256
fingerprint `3b70248db10462a8a59a850562b03402a4939cb8306a7f384d9b9d91bb3521b8`).
The ZIP contains one offline `PopAttack.html`. Neither requires a model download
at runtime.
The original 8K/4K signing key is unavailable: a differently signed installed
app must be uninstalled first, **clearing its saved data and high score**. No
physical Android installation, memory or performance measurement has been made.

### Preserved backups

| Backup | SHA-256 |
| --- | --- |
| `PopAttack-test.apk` (8K) | `266acd96b86671a938922a3b8f8ce06f19bf22963044722f4b63b84fa9db991c` |
| `popattack4k.apk` | `937fedbf634487e9574a22e260f44100580daf92cb8d22f55db68ee74b95cab5` |
| `PopAttack-browser.zip` (recovered copy, not the missing user-modified ZIP) | `6ab12222a3eb25fab747dc66f5655fcde052f0ea1fcf5d81057102526aba0de8` |
| `PopAttack-no-player.apk` | `7f85b2849eec00501d52cec62256a19b8ccbb0f426e2f01cc8fc5fa5b8ff1791` |
| `PopAttack-no-player-browser.zip` | `92db302311a9a5bd4faeefb6ae2a6dcc9c889c95252824e2555ddc93380e4000` |
| `PopAttack-walking-model.apk` | `33b68d5b2d51f5f7eaa0e0940c8d29b81d4543eda7c4dd8b62eee74d31101e18` |
| `PopAttack-walking-model-browser.zip` | `6f24538feab216bd1cc05ca6ff72603ef76694c4b178e5f5e574573acfc996c8` |
| `PopAttack-marcos-static.apk` | `55980b7f32ac0fef750f9994b0c948edc90a18a142a309f54f812dcfb3367f33` |
| `PopAttack-marcos-static-browser.zip` | `f57b0d2a5b90943bc55186ea03679176fa92dd0425689d7b75f3c6cdf67be2c3` |

Do not overwrite these files or the original `Pop-Panic.apk` Android shell.
Older history, backups and historical notes have not been purged.

### Build and run

The checked-in compressed runtime GLB and fallback frames are sufficient for
normal builds. Building uses Python's standard library; signing and signature
verification require `cryptography`. Work under `build/` so the backups are
never overwritten:

```bash
python3 tools/package.py              # build/PopAttack-unsigned.apk
python3 tools/standalone.py           # build/browser/PopAttack.html and ZIP

# Generate a fresh test key outside the repository (do not commit it):
python3 -c "from cryptography import x509; from cryptography.hazmat.primitives import hashes,serialization; from cryptography.hazmat.primitives.asymmetric import rsa; from cryptography.x509.oid import NameOID; import datetime; k=rsa.generate_private_key(public_exponent=65537,key_size=2048); n=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'PopAttack local test')]); c=x509.CertificateBuilder().subject_name(n).issuer_name(n).public_key(k.public_key()).serial_number(x509.random_serial_number()).not_valid_before(datetime.datetime.now(datetime.timezone.utc)).not_valid_after(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=3650)).sign(k,hashes.SHA256()); open('key.pem','wb').write(k.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.TraditionalOpenSSL,serialization.NoEncryption())); open('cert.pem','wb').write(c.public_bytes(serialization.Encoding.PEM))"
python3 tools/sign_apkv2.py build/PopAttack-unsigned.apk build/PopAttack-arena-player.apk \
  --key key.pem --cert cert.pem
python3 tools/sign_apkv2.py --verify --cert cert.pem build/PopAttack-arena-player.apk
APK_UNDER_TEST=build/PopAttack-arena-player.apk python3 tests/test_packaged_assets.py
```

`tools/standalone.py --output-dir DIR` accepts another directory, but refuses
the repository root because its ZIP is a protected backup. Open the generated
HTML directly, or serve the source with `python3 -m http.server 8000 --bind
0.0.0.0` from the repository root and visit `/web/`. A direct `file://` source
checkout may fall back to sprites because local model fetch is restricted; the
APK and standalone embed the same runtime GLB losslessly for offline access.

To rebuild the welded/decimated runtime model and its same-model fallback
frames (requires NumPy and `fast-simplification`, plus playwright-core and a
WebGL Chromium for the offline baker):

```bash
python3 tools/build_player_model.py /path/to/Marcos-walk-breathe-2K.glb --triangles 40000
CHROME_BIN=/path/to/chromium node tools/bake_walking_atlas.mjs
```

The source GLB is never modified. The APK and standalone HTML embed the same
runtime asset losslessly for offline use. The preserved static and
`marcos-animated` assets remain available in Git and backups.

Known pre-existing issues: the 144 Hz frame scheduler can draw 72 FPS despite
its 60 FPS target; the conservative ladder reachability probe reports some
unresolved routes in stages 5, 8 and 10, and a reported two-column ladder latch
issue has not been confirmed fixed. See [HANDOVER.md](HANDOVER.md) for current
checks and historical context.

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
flies to the center and breaks apart. The boots change speed without changing the walking animation timing.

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
rungs and the deck; firing is disabled during that transfer. Glass can obstruct ladders and
arrows; short glass bricks award 50 points and may drop a box, while reinforced
beams are indestructible. Only balls count toward stage clear.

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

The title keeps Vera's animated medallion and the two dogs. The yellow, red and
blue **POP ATTACK** wordmark rocks in perspective; reduced motion shows still
art. Rebuild the wordmark with `python3 tools/attack_title.py`.

## Art and preview

Run `python3 -m http.server 8000` at the repository root and open `/web/`.
For offline `file://` play, use the generated standalone HTML.

### Rebuilding the shipped art

The generated WebP art is committed, so no bake is needed to play or build. The one tool per asset family:

| Output in `web/assets/` | Tool | Needs |
| --- | --- | --- |
| `marcos-animated.glb.gz`, `marcos-animated-{idle,left,right}.webp` | `gzip`, `tools/bake_marcos_animated.mjs` | Chromium + playwright-core |
| `ball-materials.webp`, `ball-preview.webp` | `tools/bake_materials.mjs` | Chromium + playwright-core |
| `kika-motions.webp`, `dog-sit.webp` | `tools/kika_atlas.py` | Pillow, NumPy |
| `neon-*.webp`, `pop-attack.webp`, `world-clear.webp` | `tools/neon_title.py`, `tools/circuit_hud.py` | Pillow, NumPy |
| `gull-*.webp` | `tools/gull_atlas.py`, `tools/gull_items.py` | Pillow, NumPy |
| `dolphin-*.webp` | `tools/dolphin_coat.py`, `tools/dolphin_spray.py` | Pillow, NumPy |
| `harbor-01…10.webp` | `tools/harbor_clock.py` (+ `harbor_village.py`, `harbor_water.py`) | Pillow, NumPy |
| `water-reflections.webp` | `tools/harbor_reflection.py` | NumPy |
| `gold-aura.webp`, `aura.webp` | `tools/lightning_aura.py` | Pillow, NumPy |
| `samples` in `sample-bank.js` | `tools/build_foley.py` | miniaudio, NumPy, SciPy |

**Animated player and hitbox.** `web/marcos-model.js` renders the selected model
and `web/marcos-player.js` composites it over the game, with the same-model
fallback when needed. `web/game.js` keeps the collision rectangle:
`heroHeight=57.2`, half-width `11.88`, head inset `5.5` and foot inset `2.2`.
The same height anchors pickups and projectiles; aura and damage feedback remain.

`ball-preview.webp` is the half-size title/menu sheet; the full material atlas
is loaded during the countdown. Tap the right half of the screen or press Space
for a single arrow; a fresh press is required after its arrow and rope disappear.
Twin arrows add a second independent slot. Each arrow travels straight up at
321.4 units/second.

A clock halves ball speed for **three seconds**. Green grants **four active-play
seconds** of invincibility; combining it with a blue shield forms a four-second
gold aura. The shield absorbs one ball hit and grants one second of protection.
Boosts expire after five seconds on the ground and reset between stages. See the
drop table below for roll rates and duplicate rules.

Drag on the left to move with the fixed eight-way stick; an eight-pixel drag
starts full-speed movement. A right-side press fires once. The two fingers do
not steal each other's roles. Options can reverse the controls and save graphics,
audio, picture and framerate preferences. Low graphics disables background
motion and world shadows; gameplay remains the same. Show framerate is on by default and displays rendered FPS. Both graphics
modes target 60 FPS, with the high-refresh caveat above. Canvas resolution follows
the viewport and device pixel ratio. Android stays immersive; browsers request
fullscreen on Start where supported.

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

`tests/marcos-player.mjs` checks breathing, walking left/right, movement and
firing in live 3D and Low fallback. Run it against a source HTTP URL, extracted
APK `assets/index.html` or standalone HTML; it requires `playwright-core` and a
Chromium executable. `tests/fullhd.mjs` exercises wider gameplay and a
conservative stage-reachability probe. The probe prints unresolved routes as
warnings; set `STRICT_STAGE_REACHABILITY=1` to fail on them. For comparable
desktop paint measurements, run `tests/frame-pacing.mjs` against extracted APK
assets or a standalone HTML with the same browser, machine and launch flags.
Desktop numbers are not a physical-phone performance measurement.

### Android launch troubleshooting

`bash tests/android-launch.sh [apk]` installs and cold-launches the named APK on
a USB-connected Android device. A differently signed installed build must be
uninstalled first, clearing its app data. A desktop browser test is not an
Android installation or performance test.
