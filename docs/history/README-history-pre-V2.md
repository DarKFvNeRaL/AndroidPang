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

