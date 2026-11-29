# Pop Attack — movement and arcade reference study

**Status:** the user authorized integrating the reviewed motion study into the
browser game. Physics, controls and previous builds are preserved. The five
games below are references, not copied assets or approval to add their mechanics.

## The five requested games

| Game | Evidence and useful design lesson | Application / boundary |
| --- | --- | --- |
| Super Pang | Harpoon fire attacks bouncing bubbles; a larger bubble splits into smaller ones and the smallest vanish [1](https://www.miniplay.com/game/super-pang). | Preserve the existing immediate upward shot, bubble splitting and collision rules. Do not change speeds or split physics during an animation preview. |
| The Bug Butcher | Its publisher describes an upward-shooting, Pang-inspired action game with handcrafted 2D art and plentiful explosion animation [1](https://www.nintendolife.com/news/2018/08/the_bug_butcher_brings_action-packed_2d_side-scrolling_to_switch_this_summer); the developer lists varied weapons and pickup-driven play [5](https://store.steampowered.com/app/350740?beta=0). | Study legible poses and fast weapon feedback while maintaining the existing shot timing. This is not permission to copy its character, effects, sounds, or assets. |
| Juanito Arcade Mayhem | The developer describes more than 80 levels across eight arcade-inspired worlds, each with a distinctive mechanic and bosses [1](https://store.steampowered.com/app/617440/Arcade_Mayhem_Juanito/). A player review describes a mixture of wave-triggered and timed spawns [2](https://steamcommunity.com/app/617440/reviews/?browsefilter=toprated), which is a qualitative player observation, not a measured specification. | Consider enemy readability and variety in future design discussions; don't insert enemy logic or alter levels in this preview. |
| Tumble Pop | The Nintendo description says enemies are vacuumed up and blasted back at others [1](https://www.nintendo.com/en-gb/Games/Virtual-Console-Nintendo-3DS-/Tumble-Pop-275968.html); the arcade description notes that captured enemies can break out [1](https://www.mobygames.com/game/142094/tumble-pop/). | A separate capture/release risk–reward loop, not the existing Pang-style shooting. It is a future design reference only; do not introduce a vacuum mechanic without approval. |
| Snow Bros. | The modern release identifies the original's 50 levels [2](https://www.nintendo.com/en-gb/Games/Nintendo-Switch-games/Snow-Bros-Nick-Tom-Special-2213320.html); a retrospective describes fixed-screen layouts with varied platforms and enemies and a boss every ten floors [1](https://www.retrogamesnow.co.uk/snow-bros-nick-tom-arcade-review/). | Study clear spatial routes, changing platform/enemy combinations and progression. Existing stage layouts and progression remain unchanged. |

These sources are descriptions and screenshots; they are **not** a frame-by-frame
analysis of gameplay footage. No external game artwork has been used.

## Human movement and animation references

- Adobe's walkthrough describes contact, down/recoil, passing and high/up poses,
  with timing, spacing and weight transfer as core ingredients [3](https://www.adobe.com/in/creativecloud/roc/blog/video/animation-walk-cycle.html).
- The Sprite Kitchen article distinguishes foot position relative to the
  character from planted foot position in the world. During support, those
  movements should cancel, and the cycle must be tested at actual game speed
  [2](https://spritekitchen.com/blog/how-to-animate-pixel-art-walk-cycle/).
- The CMU Graphics Lab recorded real human motion. The selected `07_01.bvh` and
  `35_01.bvh` are walk takes from the CMU database, converted to BVH by Bruce
  Hahne; the index labels both as walks [2](https://github.com/una-dinosauria/cmu-mocap/blob/master/cmu-mocap-index-text.txt).
  `mocap/READMEFIRST.txt` preserves the converter's notes and the original
  grant: the data is free for research and commercial projects worldwide. The
  added first frame is a synthetic T-pose and must not be treated as motion.
  CMU asks for the following acknowledgment:

  > The data used in this project was obtained from mocap.cs.cmu.edu. The
  > database was created with funding from NSF EIA-0196217.

  Download source: https://github.com/una-dinosauria/cmu-mocap (data/007 and
  data/035). Mocap is a reference for limb timing, not a source of character
  art; proportions and any required arm/gun pose must be adapted.

## Preview goals

- A recognizable version of the user's original character, with no extra limbs,
  and exactly one correctly gripped rifle; reconstruct obscured pixels as needed.
- Contact/down/passing/up on each side, convincing knee and ankle behavior,
  weight shift, and feet that stay planted in world space during support.
- Examine real recorded lower-body timing; retarget and adapt to the character's
  stylized proportions instead of blindly copying adult measurements.
- Keep the rifle upright during shooting, with hands attached; a separate walk
  cycle must work while shooting. Ladder hands, feet and back strap must remain
  readable. Reactions and pose changes should not snap or show duplicate rifles.
- Preview normal and slowed movement at game scale and with a visible ground
  reference. The user subsequently authorized the browser integration.

## Separate review viewer

`PopAttack-motion-preview.html` is a single offline HTML preview, separate from
the game. See [README.md](README.md) for controls, generation and tests. It
adapts `07_01` frames 55–186 using a two-bone leg mesh and a planted-shoe
support window. The full stride spans approximately 49.776 game units, giving a
0.404-second cycle at the unchanged 123.2-unit/s base speed; animation phase is
based on actual distance, including the 154-unit/s boost. A sub-frame shift
reduces the atlas-sampling jitter while each shoe is flat and planted. The hip
anticipates the longer steps to reduce abrupt vertical drops without moving the
planted ankle. The transition into/out of the full stride is approximate, not
fully foot-locked.

The preview includes idle/breathing, mirrored movement, visual shooting recoil,
ascending/descending ladder motion, a short fall and a hit/landing reaction.
It offers game-proportion and enlarged views, ¼× playback, pause and stepping.
Its rifle remains in the same raised two-handed pose between shots: a separate
low-to-high raise/lower has **not** been animated. The ladder's feet follow the
10-unit rung pitch and 98-unit/s game climb speed; its hand reaches and the
side-to-rear pivot are **provisional**, not exact gripping/reholstering. The
character is still a textured 2D mesh cutout, and no physical-device visual
or performance evaluation is claimed.

## Constraints

The user approved integration into the browser version. A separately named
offline browser ZIP was built; no APK was requested or built for this update.
Do not overwrite earlier builds. The viewer remains an isolated illustration,
while game-side fall/landing and ladder timing use actual gameplay movement.
